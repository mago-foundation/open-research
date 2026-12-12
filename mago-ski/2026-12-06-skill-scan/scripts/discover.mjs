import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORK_DIR = path.join(os.homedir(), 'mago-skill-scan-2026-12');
const CANDIDATES_PATH = path.join(WORK_DIR, 'candidates.jsonl');
const EXPAND = process.argv.includes('--expand');
const MAX_REPO_SIZE_KB = 500_000;

const CURATED_REPOS = [
  'anthropics/skills',
  'openai/skills',
  'vercel-labs/agent-skills',
  'huggingface/skills',
  'expo/skills',
  'supabase/agent-skills',
  'cloudflare/skills',
  'stripe/ai',
  'microsoft/skills',
  'google-gemini/gemini-skills',
  'ComposioHQ/awesome-claude-skills',
  'obra/superpowers',
  'VoltAgent/awesome-agent-skills',
  'K-Dense-AI/claude-scientific-skills',
  'alirezarezvani/claude-skills',
  'trailofbits/skills',
  'getsentry/skills',
  'hashicorp/agent-skills',
  'dbt-labs/dbt-agent-skills',
  'remotion-dev/skills',
  'callstackincubator/agent-skills',
  'better-auth/skills',
  'prisma/skills',
  'planetscale/skills',
  'neon-database/skills',
  'turso-tech/skills',
  'upstash/skills',
  'resend/skills',
  'sanity-io/skills',
  'github/awesome-copilot',
  'awslabs/agent-skills',
  'langchain-ai/skills',
  'anthropics/claude-code',
  'anthropics/claude-plugins-official',
  'google-labs-code/stitch-skills',
];

const REPO_SEARCH_QUERIES = [
  { q: 'topic:agent-skills fork:false', pages: 2 },
  { q: 'topic:claude-skills fork:false', pages: 2 },
  { q: 'topic:claude-code-skills fork:false', pages: 2 },
  { q: 'topic:codex-skills fork:false', pages: 1 },
  { q: '"SKILL.md" in:readme fork:false', pages: 2 },
  { q: '"agent-skills" in:name fork:false', pages: 1 },
  { q: '"claude-skills" in:name fork:false', pages: 1 },
];

const CODE_SEARCH_QUERIES = [
  { q: 'filename:SKILL.md', pages: 2 },
  { q: 'filename:SKILL.md path:skills/', pages: 2 },
  { q: 'filename:SKILL.md path:.claude/skills/', pages: 2 },
  { q: 'filename:SKILL.md path:.agents/skills/', pages: 1 },
  { q: 'filename:SKILL.md path:.codex/skills/', pages: 1 },
  { q: 'filename:SKILL.md path:.cursor/skills/', pages: 1 },
  { q: 'filename:SKILL.md size:500..2500', pages: 1 },
  { q: 'filename:SKILL.md size:2501..10000', pages: 1 },
  { q: 'filename:SKILL.md size:>10000', pages: 1 },
];

const EXPAND_CODE_QUERIES = [
  { q: 'filename:SKILL.md size:100..499', pages: 2 },
  { q: 'filename:SKILL.md path:plugins/', pages: 2 },
  { q: 'filename:SKILL.md path:.opencode/skills/', pages: 2 },
  { q: 'filename:SKILL.md path:.github/skills/', pages: 2 },
  { q: 'filename:SKILL.md path:agent-skills/', pages: 2 },
  { q: 'filename:SKILL.md "description:"', pages: 2 },
];

const token = execFileSync('gh', ['auth', 'token'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  timeout: 15_000,
}).trim();

if (!token) {
  throw new Error('Empty GitHub token from gh auth token');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let lastCodeSearchAt = 0;
let lastRepoSearchAt = 0;

async function ghGet(apiPath, kind = 'core') {
  const url = apiPath.startsWith('https://') ? apiPath : `https://api.github.com${apiPath}`;
  for (let attempt = 1; attempt <= 5; attempt++) {
    if (kind === 'code_search') {
      const waitMs = Math.max(0, 7600 - (Date.now() - lastCodeSearchAt));
      if (waitMs > 0) await sleep(waitMs);
      lastCodeSearchAt = Date.now();
    } else if (kind === 'repo_search') {
      const waitMs = Math.max(0, 2600 - (Date.now() - lastRepoSearchAt));
      if (waitMs > 0) await sleep(waitMs);
      lastRepoSearchAt = Date.now();
    }

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'mago-skill-scan-2026-12',
      },
      signal: AbortSignal.timeout(30_000),
    });

    const remaining = Number(res.headers.get('x-ratelimit-remaining') ?? '999');
    const resetEpoch = Number(res.headers.get('x-ratelimit-reset') ?? '0');
    const retryAfter = Number(res.headers.get('retry-after') ?? '0');

    if (res.status === 404) {
      return { status: 404, data: null };
    }
    if (res.status === 422) {
      const txt = await res.text();
      console.error(`[WARN] 422 on ${apiPath}: ${txt.slice(0, 200)}`);
      return { status: 422, data: null };
    }
    if (res.status === 403 || res.status === 429) {
      let waitSec = retryAfter > 0 ? retryAfter : 0;
      if (waitSec === 0 && resetEpoch > 0) {
        waitSec = Math.max(5, resetEpoch - Math.floor(Date.now() / 1000) + 2);
      }
      if (waitSec === 0) waitSec = 30 * attempt;
      waitSec = Math.min(waitSec, 180);
      console.error(`[RATE LIMIT ${res.status}] ${kind} sleeping ${waitSec}s (attempt ${attempt}) on ${apiPath}`);
      await sleep(waitSec * 1000);
      continue;
    }
    if (!res.ok) {
      const txt = await res.text();
      if (attempt < 4 && res.status >= 500) {
        await sleep(3000 * attempt);
        continue;
      }
      throw new Error(`GitHub API ${res.status} on ${apiPath}: ${txt.slice(0, 300)}`);
    }

    const data = await res.json();
    if (remaining <= 1 && resetEpoch > 0) {
      const waitSec = Math.min(120, Math.max(1, resetEpoch - Math.floor(Date.now() / 1000) + 2));
      console.error(`[RATE BUDGET LOW] ${kind} remaining=${remaining}, sleeping ${waitSec}s`);
      await sleep(waitSec * 1000);
    }
    return { status: res.status, data };
  }
  throw new Error(`Exceeded retry attempts for ${apiPath}`);
}

const candidatesById = new Map();
if (fs.existsSync(CANDIDATES_PATH)) {
  const lines = fs.readFileSync(CANDIDATES_PATH, 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      if (obj && typeof obj.repo_id === 'number') {
        candidatesById.set(obj.repo_id, obj);
      }
    } catch {
      // ignore malformed line
    }
  }
}

const repoMetaCache = new Map();
for (const c of candidatesById.values()) {
  repoMetaCache.set(c.repo.toLowerCase(), c);
}

function writeCandidates() {
  const sorted = [...candidatesById.values()].sort((a, b) => {
    if ((b.stars ?? 0) !== (a.stars ?? 0)) return (b.stars ?? 0) - (a.stars ?? 0);
    return a.repo_id - b.repo_id;
  });
  fs.mkdirSync(WORK_DIR, { recursive: true });
  const outText = sorted.map((c) => JSON.stringify(c)).join('\n') + (sorted.length ? '\n' : '');
  fs.writeFileSync(CANDIDATES_PATH, outText, 'utf8');
  return sorted;
}

function addCandidate(repoObj, source, confirmedSkillMd) {
  if (!repoObj || repoObj.private || repoObj.fork) return false;
  if (typeof repoObj.size === 'number' && repoObj.size > MAX_REPO_SIZE_KB) return false;
  const existing = candidatesById.get(repoObj.id);
  const sources = new Set(existing?.sources ?? []);
  sources.add(source);
  const rec = {
    repo: repoObj.full_name,
    repo_id: repoObj.id,
    stars: repoObj.stargazers_count ?? 0,
    size_kb: repoObj.size ?? null,
    default_branch: repoObj.default_branch ?? 'main',
    clone_url: repoObj.clone_url,
    archived: Boolean(repoObj.archived),
    confirmed_skill_md: Boolean(existing?.confirmed_skill_md || confirmedSkillMd),
    sources: [...sources].sort(),
  };
  candidatesById.set(repoObj.id, rec);
  return true;
}

async function fetchRepoMeta(fullName) {
  const key = fullName.toLowerCase();
  if (repoMetaCache.has(key)) return repoMetaCache.get(key);
  const res = await ghGet(`/repos/${fullName}`, 'core');
  if (res.status !== 200 || !res.data) {
    repoMetaCache.set(key, null);
    return null;
  }
  repoMetaCache.set(key, res.data);
  return res.data;
}

async function verifyHasSkillMdTree(repoObj) {
  const branch = repoObj.default_branch || 'main';
  const res = await ghGet(`/repos/${repoObj.full_name}/git/trees/${encodeURIComponent(branch)}?recursive=1`, 'core');
  if (res.status !== 200 || !res.data || !Array.isArray(res.data.tree)) {
    return false;
  }
  const hasSkill = res.data.tree.some(
    (entry) => entry.type === 'blob' && (entry.path === 'SKILL.md' || entry.path.endsWith('/SKILL.md'))
  );
  if (hasSkill) return true;
  if (res.data.truncated) {
    const nm = repoObj.full_name.toLowerCase();
    return nm.includes('skill') || nm.includes('superpowers');
  }
  return false;
}

async function mapConcurrent(items, concurrency, fn) {
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i], i);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
}

async function main() {
  console.error(`[DISCOVER] Starting (expand=${EXPAND}). Existing candidates: ${candidatesById.size}`);

  if (!EXPAND) {
    // Source A: Curated repos
    console.error(`[DISCOVER] Source A: checking ${CURATED_REPOS.length} curated repos`);
    await mapConcurrent(CURATED_REPOS, 3, async (fullName) => {
      const meta = await fetchRepoMeta(fullName);
      if (!meta || meta.private || meta.fork || meta.size > MAX_REPO_SIZE_KB) return;
      if (candidatesById.has(meta.id)) {
        addCandidate(meta, 'curated', true);
        return;
      }
      const hasSkill = await verifyHasSkillMdTree(meta);
      if (hasSkill) addCandidate(meta, 'curated', true);
    });
    writeCandidates();
    console.error(`[DISCOVER] After Source A: ${candidatesById.size} candidates`);

    // Source B: Repo Search
    console.error(`[DISCOVER] Source B: running ${REPO_SEARCH_QUERIES.length} repo search queries`);
    const pendingVerify = [];
    for (const item of REPO_SEARCH_QUERIES) {
      for (let page = 1; page <= item.pages; page++) {
        const qs = new URLSearchParams({
          q: item.q,
          sort: 'stars',
          order: 'desc',
          per_page: '100',
          page: String(page),
        });
        const res = await ghGet(`/search/repositories?${qs.toString()}`, 'repo_search');
        const items = res.data?.items ?? [];
        for (const r of items) {
          if (r.private || r.fork || (typeof r.size === 'number' && r.size > MAX_REPO_SIZE_KB)) continue;
          if (candidatesById.has(r.id)) {
            addCandidate(r, 'repo_search', candidatesById.get(r.id).confirmed_skill_md);
          } else {
            pendingVerify.push(r);
          }
        }
        if (items.length < 100) break;
      }
    }

    const dedupPending = [];
    const seenPending = new Set();
    for (const r of pendingVerify) {
      if (seenPending.has(r.id) || candidatesById.has(r.id)) continue;
      seenPending.add(r.id);
      dedupPending.push(r);
    }

    console.error(`[DISCOVER] Verifying ${dedupPending.length} Source B repos...`);
    await mapConcurrent(dedupPending, 4, async (r) => {
      const hasSkill = await verifyHasSkillMdTree(r);
      if (hasSkill) addCandidate(r, 'repo_search', true);
    });
    writeCandidates();
    console.error(`[DISCOVER] After Source B: ${candidatesById.size} candidates`);
  }

  // Source C: Spaced Code Search
  const codeQueries = EXPAND ? EXPAND_CODE_QUERIES : CODE_SEARCH_QUERIES;
  console.error(`[DISCOVER] Source C: running ${codeQueries.length} code search queries (>=7.6s spacing)`);
  const discoveredFromCode = new Set();

  for (const item of codeQueries) {
    for (let page = 1; page <= item.pages; page++) {
      const qs = new URLSearchParams({
        q: item.q,
        per_page: '100',
        page: String(page),
      });
      const res = await ghGet(`/search/code?${qs.toString()}`, 'code_search');
      const items = res.data?.items ?? [];
      for (const hit of items) {
        const fullName = hit?.repository?.full_name;
        const isPriv = hit?.repository?.private;
        const isFork = hit?.repository?.fork;
        if (fullName && !isPriv && !isFork) {
          discoveredFromCode.add(fullName);
        }
      }
      if (items.length < 100) break;
    }
  }

  const codeList = [...discoveredFromCode];
  console.error(`[DISCOVER] Enriching ${codeList.length} unique repos from code search...`);
  let doneCount = 0;
  await mapConcurrent(codeList, 4, async (fullName) => {
    const key = fullName.toLowerCase();
    if (repoMetaCache.has(key)) {
      const existing = repoMetaCache.get(key);
      if (existing && existing.repo_id) {
        existing.sources = [...new Set([...(existing.sources ?? []), 'code_search'])].sort();
        existing.confirmed_skill_md = true;
        candidatesById.set(existing.repo_id, existing);
      } else if (existing && existing.id) {
        addCandidate(existing, 'code_search', true);
      }
    } else {
      const meta = await fetchRepoMeta(fullName);
      if (meta && !meta.private && !meta.fork) {
        addCandidate(meta, 'code_search', true);
      }
    }
    doneCount++;
    if (doneCount % 100 === 0) {
      writeCandidates();
      console.error(`[DISCOVER] Enriched ${doneCount}/${codeList.length} -> ${candidatesById.size} total candidates`);
    }
  });

  const sorted = writeCandidates();

  const bySource = {};
  for (const c of sorted) {
    for (const s of c.sources) {
      bySource[s] = (bySource[s] ?? 0) + 1;
    }
  }
  const starsGe100 = sorted.filter((c) => c.stars >= 100).length;
  const starsGe10 = sorted.filter((c) => c.stars >= 10).length;
  console.log(JSON.stringify({
    total_candidates: sorted.length,
    by_source: bySource,
    stars_ge_100: starsGe100,
    stars_ge_10: starsGe10,
    candidates_path: CANDIDATES_PATH,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
