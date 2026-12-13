import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORK_DIR = path.join(os.homedir(), 'mago-skill-scan-2026-12');
const SYNC_DIR = process.env.SYNC_DIR || path.join(WORK_DIR, 'synced');
const CLONE_ROOT = path.join(WORK_DIR, 'tmp-clones');
const MAGO_SKI = path.join(os.homedir(), 'mago-scan-bin/node_modules/.bin/mago-ski');

const CANDIDATES_PATH = path.join(WORK_DIR, 'candidates.jsonl');
const CORPUS_PATH = path.join(WORK_DIR, 'corpus.jsonl');
const RESULTS_PATH = path.join(WORK_DIR, 'results.jsonl');
const SKIPPED_PATH = path.join(WORK_DIR, 'skipped-repos.jsonl');
const ENV_PATH = path.join(WORK_DIR, 'env.json');

const TARGET_UNIQUE_DIGESTS = 1000;
const TARGET_REPOS = 100;
const MAX_SKILLS_PER_REPO = 30;

const childEnv = {
  ...process.env,
  PATH: `${process.env.PATH ?? ''}`,
  GIT_TERMINAL_PROMPT: '0',
};

function readJsonl(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, 'utf8').split('\n').filter(Boolean);
  const out = [];
  for (const line of lines) {
    try {
      out.push(JSON.parse(line));
    } catch {
      // skip malformed partial line if any
    }
  }
  return out;
}

function appendJsonl(filePath, records) {
  if (records.length === 0) return;
  const data = records.map((r) => JSON.stringify(r)).join('\n') + '\n';
  fs.appendFileSync(filePath, data, 'utf8');
}

function syncCheckpoints() {
  fs.mkdirSync(SYNC_DIR, { recursive: true });
  for (const name of ['env.json', 'corpus.jsonl', 'results.jsonl', 'skipped-repos.jsonl']) {
    const src = path.join(WORK_DIR, name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(SYNC_DIR, name));
    }
  }
}

function findSkillDirs(rootDir) {
  const found = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    let hasSkillMd = false;
    const subdirs = [];
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      if (entry.isFile() && entry.name === 'SKILL.md') {
        hasSkillMd = true;
      } else if (entry.isDirectory()) {
        if (entry.name === '.git' || entry.name === 'node_modules') continue;
        subdirs.push(path.join(dir, entry.name));
      }
    }
    if (hasSkillMd) {
      const rel = path.relative(rootDir, dir);
      const posixRel = rel === '' ? '.' : rel.split(path.sep).join('/');
      found.push(posixRel);
    }
    for (const sub of subdirs) {
      stack.push(sub);
    }
  }
  return found;
}

function selectSkillDirs(repoId, allDirs) {
  if (allDirs.length <= MAX_SKILLS_PER_REPO) {
    return [...allDirs].sort();
  }
  const hashed = allDirs.map((relPath) => ({
    relPath,
    hash: createHash('sha256').update(`${repoId}:${relPath}`).digest('hex'),
  }));
  hashed.sort((a, b) => (a.hash < b.hash ? -1 : a.hash > b.hash ? 1 : 0));
  return hashed.slice(0, MAX_SKILLS_PER_REPO).map((x) => x.relPath).sort();
}

function main() {
  fs.rmSync(CLONE_ROOT, { recursive: true, force: true });
  fs.mkdirSync(CLONE_ROOT, { recursive: true });

  const candidates = readJsonl(CANDIDATES_PATH);
  if (candidates.length === 0) {
    throw new Error(`No candidates found in ${CANDIDATES_PATH}`);
  }

  const corpusRows = readJsonl(CORPUS_PATH);
  const skippedRows = readJsonl(SKIPPED_PATH);
  const existingResults = readJsonl(RESULTS_PATH);

  const processedRepoIds = new Set();
  for (const r of corpusRows) processedRepoIds.add(r.repo_id);
  for (const s of skippedRows) processedRepoIds.add(s.repo_id);

  const uniqueDigests = new Set();
  for (const res of existingResults) {
    if (typeof res.digest === 'string' && res.digest.startsWith('sha256:')) {
      uniqueDigests.add(res.digest);
    }
  }

  let scannedRepos = corpusRows.length;
  let totalSkills = existingResults.length;
  let newlyScannedSinceSync = 0;

  console.error(
    `[SCAN] Resume state: repos=${scannedRepos}, skills=${totalSkills}, uniqueDigests=${uniqueDigests.size}, candidates=${candidates.length}`
  );

  try {
    for (const cand of candidates) {
      if (uniqueDigests.size >= TARGET_UNIQUE_DIGESTS && scannedRepos >= TARGET_REPOS) {
        break;
      }
      if (processedRepoIds.has(cand.repo_id)) continue;
      processedRepoIds.add(cand.repo_id);

      const cloneDir = path.join(CLONE_ROOT, String(cand.repo_id));
      fs.rmSync(cloneDir, { recursive: true, force: true });

      try {
        const cloneRes = spawnSync(
          'git',
          [
            '-c', 'core.hooksPath=/dev/null',
            '-c', 'submodule.recurse=false',
            '-c', 'core.symlinks=false',
            'clone', '--depth', '1', '--filter=blob:none',
            '--', cand.clone_url, cloneDir,
          ],
          {
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: 120_000,
            maxBuffer: 16 * 1024 * 1024,
            env: childEnv,
            encoding: 'utf8',
          }
        );

        if (cloneRes.error || cloneRes.status !== 0) {
          const errMsg = cloneRes.error
            ? String(cloneRes.error.message || cloneRes.error)
            : String(cloneRes.stderr || '').slice(0, 400);
          appendJsonl(SKIPPED_PATH, [{
            repo: cand.repo,
            repo_id: cand.repo_id,
            reason: 'clone_failed',
            error: errMsg,
            at_utc: new Date().toISOString(),
          }]);
          console.error(`[SKIP] ${cand.repo} clone_failed: ${errMsg.replace(/\s+/g, ' ').slice(0, 120)}`);
          continue;
        }

        const shaRes = spawnSync(
          'git',
          ['-c', 'core.hooksPath=/dev/null', '-C', cloneDir, 'rev-parse', 'HEAD'],
          {
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: 15_000,
            env: childEnv,
            encoding: 'utf8',
          }
        );
        const commitSha = shaRes.status === 0 ? String(shaRes.stdout || '').trim() : null;

        const allDirs = findSkillDirs(cloneDir);
        if (allDirs.length === 0) {
          appendJsonl(SKIPPED_PATH, [{
            repo: cand.repo,
            repo_id: cand.repo_id,
            reason: 'no_skill_md',
            at_utc: new Date().toISOString(),
          }]);
          continue;
        }

        const selectedDirs = selectSkillDirs(cand.repo_id, allDirs);
        const repoResults = [];

        for (const relPath of selectedDirs) {
          const absDir = relPath === '.' ? cloneDir : path.join(cloneDir, ...relPath.split('/'));

          const digestRes = spawnSync(MAGO_SKI, ['digest', absDir], {
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: 30_000,
            maxBuffer: 16 * 1024 * 1024,
            env: childEnv,
            encoding: 'utf8',
          });
          const digestExitCode = digestRes.status ?? (digestRes.error ? -1 : 2);
          const digestOut = digestExitCode === 0 ? String(digestRes.stdout || '').trim() : null;

          const checkRes = spawnSync(MAGO_SKI, ['check', absDir], {
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: 30_000,
            maxBuffer: 32 * 1024 * 1024,
            env: childEnv,
            encoding: 'utf8',
          });
          const checkExitCode = checkRes.status ?? (checkRes.error ? -1 : 2);
          const checkStdout = String(checkRes.stdout || '');
          const checkStderr = String(checkRes.stderr || '');

          let checkJson = null;
          let parseError = null;
          if (checkStdout.trim().length > 0) {
            try {
              checkJson = JSON.parse(checkStdout);
            } catch (err) {
              parseError = String(err.message || err);
            }
          } else if (checkExitCode !== 2) {
            parseError = 'Empty stdout from mago-ski check';
          }

          const profileDigest = checkJson?.profile?.digest ?? null;
          const digest = (digestOut && digestOut.startsWith('sha256:'))
            ? digestOut
            : (typeof profileDigest === 'string' && profileDigest.startsWith('sha256:') ? profileDigest : null);
          const digestMismatch = Boolean(
            digestOut && profileDigest && digestOut !== profileDigest
          );

          const combinedStderr = [
            digestRes.error ? `digest_err:${digestRes.error.message}` : '',
            digestExitCode !== 0 ? String(digestRes.stderr || '').trim() : '',
            checkRes.error ? `check_err:${checkRes.error.message}` : '',
            checkStderr.trim(),
          ].filter(Boolean).join(' | ').slice(0, 1000) || null;

          repoResults.push({
            repo: cand.repo,
            repo_id: cand.repo_id,
            commit_sha: commitSha,
            stars: cand.stars,
            skill_path: relPath,
            digest,
            digest_exit_code: digestExitCode,
            digest_mismatch: digestMismatch,
            exit_code: checkExitCode,
            check: checkJson,
            parse_error: parseError,
            stderr: combinedStderr,
          });
        }

        appendJsonl(RESULTS_PATH, repoResults);
        appendJsonl(CORPUS_PATH, [{
          repo: cand.repo,
          repo_id: cand.repo_id,
          commit_sha: commitSha,
          stars: cand.stars,
          skill_count: repoResults.length,
          total_skills_in_repo: allDirs.length,
          capped: allDirs.length > MAX_SKILLS_PER_REPO,
          scanned_at_utc: new Date().toISOString(),
        }]);

        scannedRepos += 1;
        totalSkills += repoResults.length;
        for (const r of repoResults) {
          if (typeof r.digest === 'string' && r.digest.startsWith('sha256:')) {
            uniqueDigests.add(r.digest);
          }
        }
        newlyScannedSinceSync += 1;

        console.error(
          `[OK] #${scannedRepos} ${cand.repo} (${cand.stars}★): +${repoResults.length}/${allDirs.length} skills | total=${totalSkills}, unique=${uniqueDigests.size}`
        );

        if (newlyScannedSinceSync >= 10) {
          syncCheckpoints();
          newlyScannedSinceSync = 0;
        }
      } finally {
        fs.rmSync(cloneDir, { recursive: true, force: true });
      }
    }
  } finally {
    fs.rmSync(CLONE_ROOT, { recursive: true, force: true });
    syncCheckpoints();
  }

  const goalMet = uniqueDigests.size >= TARGET_UNIQUE_DIGESTS && scannedRepos >= TARGET_REPOS;
  console.log(JSON.stringify({
    scanned_repos: scannedRepos,
    total_skills: totalSkills,
    unique_digests: uniqueDigests.size,
    goal_met: goalMet,
  }, null, 2));
}

main();
