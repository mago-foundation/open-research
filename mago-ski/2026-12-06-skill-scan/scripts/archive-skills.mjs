import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORK_DIR = path.join(os.homedir(), 'mago-skill-scan-2026-12');
const SYNC_DIR = process.env.SYNC_DIR || path.join(WORK_DIR, 'synced');
const ARCHIVE_ROOT = path.join(WORK_DIR, 'skills-archive');
const CLONE_ROOT = path.join(WORK_DIR, 'tmp-archive-clones');
const MAGO_SKI = path.join(os.homedir(), 'mago-scan-bin/node_modules/.bin/mago-ski');

const CORPUS_PATH = path.join(WORK_DIR, 'corpus.jsonl');
const RESULTS_PATH = path.join(WORK_DIR, 'results.jsonl');
const MANIFEST_PATH = path.join(WORK_DIR, 'skills-archive-manifest.jsonl');

const childEnv = {
  ...process.env,
  PATH: `${process.env.PATH ?? ''}`,
  GIT_TERMINAL_PROMPT: '0',
};

function readJsonl(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function pad4(n) {
  return String(n).padStart(4, '0');
}

function copyDirPreservingMode(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.git') continue;
    if (entry.isSymbolicLink()) continue;
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyDirPreservingMode(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
      const st = fs.lstatSync(srcPath);
      fs.chmodSync(dstPath, st.mode & 0o777);
    }
  }
  const dirStat = fs.lstatSync(srcDir);
  fs.chmodSync(dstDir, dirStat.mode & 0o777);
}

function runGit(args, timeoutMs = 120_000) {
  return spawnSync(
    'git',
    ['-c', 'core.hooksPath=/dev/null', '-c', 'submodule.recurse=false', '-c', 'core.symlinks=false', ...args],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      env: childEnv,
      encoding: 'utf8',
    }
  );
}

function main() {
  fs.rmSync(CLONE_ROOT, { recursive: true, force: true });
  fs.mkdirSync(CLONE_ROOT, { recursive: true });
  fs.mkdirSync(ARCHIVE_ROOT, { recursive: true });

  const corpusRows = readJsonl(CORPUS_PATH);
  const resultRows = readJsonl(RESULTS_PATH);

  // Assign global 1-based index and unique representative flag
  const seenDigests = new Set();
  const resultsByRepoId = new Map();
  for (let i = 0; i < resultRows.length; i++) {
    const r = resultRows[i];
    const isUniqueRep = typeof r.digest === 'string' && !seenDigests.has(r.digest);
    if (typeof r.digest === 'string') seenDigests.add(r.digest);
    const item = { ...r, global_index: i + 1, is_unique_representative: isUniqueRep };
    if (!resultsByRepoId.has(r.repo_id)) resultsByRepoId.set(r.repo_id, []);
    resultsByRepoId.get(r.repo_id).push(item);
  }

  // Load existing manifest for resumability
  const existingManifest = readJsonl(MANIFEST_PATH);
  const manifestByRepoId = new Map();
  for (const m of existingManifest) {
    if (!manifestByRepoId.has(m.repo_id)) manifestByRepoId.set(m.repo_id, []);
    manifestByRepoId.get(m.repo_id).push(m);
  }

  const completedRepoIds = new Set();
  for (const c of corpusRows) {
    const expected = resultsByRepoId.get(c.repo_id) ?? [];
    const existing = manifestByRepoId.get(c.repo_id) ?? [];
    if (
      expected.length > 0 &&
      existing.length === expected.length &&
      existing.every((e) => e.digest_verified === true && fs.existsSync(path.join(WORK_DIR, e.archive_rel_path)))
    ) {
      completedRepoIds.add(c.repo_id);
    }
  }

  // Keep only completed entries in manifest so partial/failed repos get cleanly re-archived
  if (existingManifest.length > 0) {
    const cleanExisting = existingManifest.filter((m) => completedRepoIds.has(m.repo_id));
    if (cleanExisting.length !== existingManifest.length) {
      const txt = cleanExisting.map((m) => JSON.stringify(m)).join('\n') + (cleanExisting.length ? '\n' : '');
      fs.writeFileSync(MANIFEST_PATH, txt, 'utf8');
    }
  }

  console.error(
    `[ARCHIVE] Resume state: completedRepos=${completedRepoIds.size}/${corpusRows.length}, totalSkills=${resultRows.length}`
  );

  let archivedRepos = completedRepoIds.size;
  let archivedSkills = 0;
  let digestVerifiedCount = 0;
  let digestMismatchCount = 0;
  const failedRepos = [];

  for (const c of corpusRows) {
    if (completedRepoIds.has(c.repo_id)) {
      const existing = manifestByRepoId.get(c.repo_id) ?? [];
      archivedSkills += existing.length;
      digestVerifiedCount += existing.filter((e) => e.digest_verified).length;
      continue;
    }

    const expectedSkills = resultsByRepoId.get(c.repo_id) ?? [];
    const cloneDir = path.join(CLONE_ROOT, String(c.repo_id));
    const repoFolderName = `${c.repo_id}__${c.repo.replace('/', '__')}`;
    const repoArchiveDir = path.join(ARCHIVE_ROOT, repoFolderName);

    fs.rmSync(cloneDir, { recursive: true, force: true });
    fs.rmSync(repoArchiveDir, { recursive: true, force: true });

    try {
      const cloneUrl = `https://github.com/${c.repo}.git`;
      const cloneRes = runGit(['clone', '--depth', '1', '--filter=blob:none', '--', cloneUrl, cloneDir], 120_000);
      if (cloneRes.error || cloneRes.status !== 0) {
        const msg = cloneRes.error ? cloneRes.error.message : String(cloneRes.stderr || '').slice(0, 300);
        failedRepos.push({ repo: c.repo, repo_id: c.repo_id, reason: 'clone_failed', error: msg });
        console.error(`[FAIL] ${c.repo} clone_failed: ${msg}`);
        continue;
      }

      const headRes = runGit(['-C', cloneDir, 'rev-parse', 'HEAD'], 15_000);
      const currentHead = headRes.status === 0 ? String(headRes.stdout || '').trim() : null;

      if (c.commit_sha && currentHead !== c.commit_sha) {
        const fetchRes = runGit(['-C', cloneDir, 'fetch', '--depth', '1', 'origin', c.commit_sha], 120_000);
        if (fetchRes.error || fetchRes.status !== 0) {
          const msg = fetchRes.error ? fetchRes.error.message : String(fetchRes.stderr || '').slice(0, 300);
          failedRepos.push({ repo: c.repo, repo_id: c.repo_id, reason: 'fetch_sha_failed', error: msg });
          console.error(`[FAIL] ${c.repo} fetch_sha_failed: ${msg}`);
          continue;
        }
        const coRes = runGit(['-C', cloneDir, 'checkout', '--detach', c.commit_sha], 60_000);
        if (coRes.error || coRes.status !== 0) {
          const msg = coRes.error ? coRes.error.message : String(coRes.stderr || '').slice(0, 300);
          failedRepos.push({ repo: c.repo, repo_id: c.repo_id, reason: 'checkout_sha_failed', error: msg });
          console.error(`[FAIL] ${c.repo} checkout_sha_failed: ${msg}`);
          continue;
        }
      }

      const repoManifestLines = [];
      for (const sk of expectedSkills) {
        const srcSkillDir =
          sk.skill_path === '.' ? cloneDir : path.join(cloneDir, ...sk.skill_path.split('/'));
        const archiveRelPath = `skills-archive/${repoFolderName}/skill-${pad4(sk.global_index)}`;
        const dstSkillDir = path.join(WORK_DIR, archiveRelPath);

        if (!fs.existsSync(srcSkillDir)) {
          repoManifestLines.push({
            index: sk.global_index,
            repo: sk.repo,
            repo_id: sk.repo_id,
            commit_sha: sk.commit_sha,
            stars: sk.stars,
            skill_path: sk.skill_path,
            archive_rel_path: archiveRelPath,
            expected_digest: sk.digest,
            archived_digest: null,
            digest_verified: false,
            is_unique_representative: sk.is_unique_representative,
            error: 'source_skill_dir_missing',
          });
          digestMismatchCount++;
          continue;
        }

        copyDirPreservingMode(srcSkillDir, dstSkillDir);

        const digRes = spawnSync(MAGO_SKI, ['digest', dstSkillDir], {
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 30_000,
          maxBuffer: 16 * 1024 * 1024,
          env: childEnv,
          encoding: 'utf8',
        });
        const archivedDigest = digRes.status === 0 ? String(digRes.stdout || '').trim() : null;
        const verified = Boolean(archivedDigest && archivedDigest === sk.digest);
        if (verified) digestVerifiedCount++;
        else digestMismatchCount++;

        repoManifestLines.push({
          index: sk.global_index,
          repo: sk.repo,
          repo_id: sk.repo_id,
          commit_sha: sk.commit_sha,
          stars: sk.stars,
          skill_path: sk.skill_path,
          archive_rel_path: archiveRelPath,
          expected_digest: sk.digest,
          archived_digest: archivedDigest,
          digest_verified: verified,
          is_unique_representative: sk.is_unique_representative,
        });
      }

      const data = repoManifestLines.map((m) => JSON.stringify(m)).join('\n') + '\n';
      fs.appendFileSync(MANIFEST_PATH, data, 'utf8');
      archivedRepos++;
      archivedSkills += repoManifestLines.length;

      const repoVerified = repoManifestLines.filter((m) => m.digest_verified).length;
      console.error(
        `[ARCHIVED] #${archivedRepos}/${corpusRows.length} ${c.repo}: ${repoVerified}/${repoManifestLines.length} verified | totalSkills=${archivedSkills}, verified=${digestVerifiedCount}, mismatches=${digestMismatchCount}`
      );
    } finally {
      fs.rmSync(cloneDir, { recursive: true, force: true });
    }
  }

  fs.rmSync(CLONE_ROOT, { recursive: true, force: true });
  if (fs.existsSync(MANIFEST_PATH)) {
    fs.mkdirSync(SYNC_DIR, { recursive: true });
    fs.copyFileSync(MANIFEST_PATH, path.join(SYNC_DIR, 'skills-archive-manifest.jsonl'));
  }

  console.log(
    JSON.stringify(
      {
        archived_repos: archivedRepos,
        total_corpus_repos: corpusRows.length,
        archived_skills: archivedSkills,
        digest_verified_count: digestVerifiedCount,
        digest_mismatch_count: digestMismatchCount,
        failed_repos: failedRepos,
      },
      null,
      2
    )
  );
}

main();
