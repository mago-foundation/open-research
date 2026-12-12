import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORK_DIR = path.join(os.homedir(), 'mago-skill-scan-2026-12');
const ENV_PATH = path.join(WORK_DIR, 'env.json');
const MAGO_SKI_BIN = path.join(os.homedir(), 'mago-scan-bin/node_modules/.bin/mago-ski');

const childEnv = {
  ...process.env,
  PATH: `${process.env.PATH ?? ''}`,
};

const magoSkiVersion = execFileSync(MAGO_SKI_BIN, ['--version'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  env: childEnv,
  timeout: 15_000,
}).trim();

const gitVersion = execFileSync('git', ['--version'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  timeout: 15_000,
}).trim();

const uname = execFileSync('uname', ['-a'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  timeout: 15_000,
}).trim();

if (!magoSkiVersion.includes('0.5.1')) {
  throw new Error(`Expected mago-ski 0.5.1, got: ${magoSkiVersion}`);
}
if (process.version !== 'v26.13.0') {
  throw new Error(`Expected Node v26.13.0, got: ${process.version}`);
}

let existingStartedAt = null;
if (fs.existsSync(ENV_PATH)) {
  try {
    const prev = JSON.parse(fs.readFileSync(ENV_PATH, 'utf8'));
    if (prev && typeof prev.scan_started_at_utc === 'string' && prev.scan_started_at_utc.length > 0) {
      existingStartedAt = prev.scan_started_at_utc;
    }
  } catch {
    // ignore corrupt previous env.json
  }
}

const envData = {
  mago_ski_package: '@mago-foundation/mago-ski@0.5.1',
  mago_ski_version: magoSkiVersion,
  mago_ski_bin: MAGO_SKI_BIN,
  node_version: process.version,
  git_version: gitVersion,
  os: {
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    uname,
  },
  scan_started_at_utc: existingStartedAt ?? new Date().toISOString(),
  scan_ended_at_utc: null,
  config: {
    target_unique_digests: 1000,
    target_distinct_repos: 100,
    max_skills_per_repo: 30,
    qa_sample_size: 30,
    qa_sample_seed: 'mago-skill-scan-2026-12',
    clone_flags: [
      '-c', 'core.hooksPath=/dev/null',
      '-c', 'submodule.recurse=false',
      '-c', 'core.symlinks=false',
      'clone', '--depth', '1', '--filter=blob:none',
    ],
  },
};

fs.mkdirSync(WORK_DIR, { recursive: true });
fs.writeFileSync(ENV_PATH, JSON.stringify(envData, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(envData, null, 2));
