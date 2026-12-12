import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORK_DIR = path.join(os.homedir(), 'mago-skill-scan-2026-12');
const MANIFEST_PATH = path.join(WORK_DIR, 'skills-archive-manifest.jsonl');

function parseArgs(argv) {
  let bin = path.join(os.homedir(), 'mago-scan-bin/node_modules/.bin/mago-ski');
  let out = path.join(WORK_DIR, 'rescan-results.jsonl');
  let uniqueOnly = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--bin' && argv[i + 1]) {
      bin = path.resolve(argv[++i]);
    } else if (argv[i] === '--out' && argv[i + 1]) {
      out = path.resolve(argv[++i]);
    } else if (argv[i] === '--unique-only') {
      uniqueOnly = true;
    }
  }
  return { bin, out, uniqueOnly };
}

function main() {
  const { bin, out, uniqueOnly } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Manifest not found: ${MANIFEST_PATH}`);
  }

  const manifest = fs
    .readFileSync(MANIFEST_PATH, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  const targets = uniqueOnly ? manifest.filter((m) => m.is_unique_representative) : manifest;
  const childEnv = {
    ...process.env,
    PATH: `${process.env.PATH ?? ''}`,
  };

  fs.writeFileSync(out, '', 'utf8');
  let exit0 = 0;
  let exit1 = 0;
  let exit2 = 0;
  let digestMismatches = 0;

  for (let i = 0; i < targets.length; i++) {
    const m = targets[i];
    const absDir = path.join(WORK_DIR, m.archive_rel_path);

    const digestRes = spawnSync(bin, ['digest', absDir], {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30_000,
      maxBuffer: 16 * 1024 * 1024,
      env: childEnv,
      encoding: 'utf8',
    });
    const digestExitCode = digestRes.status ?? (digestRes.error ? -1 : 2);
    const digestOut = digestExitCode === 0 ? String(digestRes.stdout || '').trim() : null;

    const checkRes = spawnSync(bin, ['check', absDir], {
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
      (digestOut && profileDigest && digestOut !== profileDigest) ||
      (m.expected_digest && digest && digest !== m.expected_digest)
    );
    if (digestMismatch) digestMismatches++;

    if (checkExitCode === 0) exit0++;
    else if (checkExitCode === 1) exit1++;
    else exit2++;

    const combinedStderr = [
      digestRes.error ? `digest_err:${digestRes.error.message}` : '',
      digestExitCode !== 0 ? String(digestRes.stderr || '').trim() : '',
      checkRes.error ? `check_err:${checkRes.error.message}` : '',
      checkStderr.trim(),
    ].filter(Boolean).join(' | ').slice(0, 1000) || null;

    const record = {
      repo: m.repo,
      repo_id: m.repo_id,
      commit_sha: m.commit_sha,
      stars: m.stars,
      skill_path: m.skill_path,
      archive_rel_path: m.archive_rel_path,
      digest,
      digest_exit_code: digestExitCode,
      digest_mismatch: digestMismatch,
      exit_code: checkExitCode,
      check: checkJson,
      parse_error: parseError,
      stderr: combinedStderr,
    };
    fs.appendFileSync(out, JSON.stringify(record) + '\n', 'utf8');

    if ((i + 1) % 100 === 0 || i + 1 === targets.length) {
      console.error(`[RESCAN] ${i + 1}/${targets.length} (exit0=${exit0}, exit1=${exit1}, exit2=${exit2}, mismatches=${digestMismatches})`);
    }
  }

  console.log(JSON.stringify({
    rescanned: targets.length,
    exit_0: exit0,
    exit_1: exit1,
    exit_2: exit2,
    digest_mismatches: digestMismatches,
    output: out,
  }, null, 2));
}

main();
