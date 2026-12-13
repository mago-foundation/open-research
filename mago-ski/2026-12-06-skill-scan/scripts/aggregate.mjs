import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORK_DIR = path.join(os.homedir(), 'mago-skill-scan-2026-12');
const SYNC_DIR = process.env.SYNC_DIR || path.join(WORK_DIR, 'synced');

const ENV_PATH = path.join(WORK_DIR, 'env.json');
const CORPUS_PATH = path.join(WORK_DIR, 'corpus.jsonl');
const RESULTS_PATH = path.join(WORK_DIR, 'results.jsonl');
const SKIPPED_PATH = path.join(WORK_DIR, 'skipped-repos.jsonl');
const SUMMARY_JSON_PATH = path.join(WORK_DIR, 'summary.json');
const SUMMARY_MD_PATH = path.join(WORK_DIR, 'summary.md');
const QA_SAMPLE_PATH = path.join(WORK_DIR, 'qa-sample.json');
const REPOS_JSON_PATH = path.join(WORK_DIR, 'repositories.json');
const REPOS_CSV_PATH = path.join(WORK_DIR, 'repositories.csv');

function readJsonl(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function pct(num, den) {
  if (!den) return 0;
  return Number(((num / den) * 100).toFixed(2));
}

function inc(map, key, amount = 1) {
  map.set(key, (map.get(key) ?? 0) + amount);
}

function topEntries(map, den, limit = 20) {
  return [...map.entries()]
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .slice(0, limit)
    .map(([key, count]) => ({
      key,
      count,
      pct: pct(count, den),
    }));
}

function quantile(sorted, q) {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * q;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return Number((sorted[lo] * (hi - idx) + sorted[hi] * (idx - lo)).toFixed(2));
}

function normalizeBlocker(msg) {
  if (typeof msg !== 'string') return 'unknown';
  if (msg.startsWith('the check cannot search ')) {
    const m = msg.match(/^the check cannot search .+?\(([^)]+)\); a declaration fails until it can$/);
    if (m) {
      return `the check cannot search <path> (${m[1]}); a declaration fails until it can`;
    }
    return 'the check cannot search <path>; a declaration fails until it can';
  }
  if (msg.startsWith('pasted as it is, the declaration cannot be read:')) {
    const rest = msg.slice('pasted as it is, the declaration cannot be read:'.length).trim();
    return `pasted as it is, the declaration cannot be read: ${rest}`;
  }
  return msg;
}

function normalizeScannerError(stderr) {
  if (!stderr) return 'unknown_error';
  let s = String(stderr).replace(/\/home\/jun\/mago-skill-scan-2026-12\/tmp-clones\/\d+\/?/g, '<clone>/');
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length > 220) s = s.slice(0, 220) + '...';
  return s;
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function csvCell(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function computeSubsetMetrics(rows) {
  const total = rows.length;
  const exitCodes = { exit_0: 0, exit_1: 0, exit_2: 0, other_or_timeout: 0 };
  let parseErrors = 0;
  let digestErrors = 0;
  let digestMismatches = 0;

  const checkedRows = [];
  const profileRows = [];

  for (const r of rows) {
    if (r.exit_code === 0) exitCodes.exit_0++;
    else if (r.exit_code === 1) exitCodes.exit_1++;
    else if (r.exit_code === 2) exitCodes.exit_2++;
    else exitCodes.other_or_timeout++;

    if (r.parse_error) parseErrors++;
    if (r.digest_exit_code !== 0) digestErrors++;
    if (r.digest_mismatch) digestMismatches++;

    if (r.check && typeof r.check === 'object') {
      checkedRows.push(r);
      if (r.check.profile && typeof r.check.profile === 'object') {
        profileRows.push(r);
      }
    }
  }

  const checkedTotal = checkedRows.length;
  const profileTotal = profileRows.length;

  const declaredRows = checkedRows.filter((r) => r.check.declared === true);
  const undeclaredRows = checkedRows.filter((r) => r.check.declared === false);
  const declaredPassing = declaredRows.filter((r) => r.check.ok === true && r.exit_code === 0);
  const declaredFailing = declaredRows.filter((r) => !(r.check.ok === true && r.exit_code === 0));

  const declaredProblemCounts = new Map();
  const manifestErrorCounts = new Map();
  for (const r of declaredFailing) {
    if (r.check.manifestError) inc(manifestErrorCounts, r.check.manifestError);
    for (const p of r.check.problems ?? []) {
      inc(declaredProblemCounts, p);
    }
  }

  const undeclaredDraftZeroBlockers = undeclaredRows.filter(
    (r) => r.check.draft && Array.isArray(r.check.draft.blockers) && r.check.draft.blockers.length === 0
  );
  const undeclaredDraftWithBlockers = undeclaredRows.filter(
    (r) => r.check.draft && Array.isArray(r.check.draft.blockers) && r.check.draft.blockers.length > 0
  );
  const undeclaredDraftNull = undeclaredRows.filter((r) => !r.check.draft);

  const blockerReasonCounts = new Map();
  const blockerSkillReasonCounts = new Map();
  for (const r of undeclaredDraftWithBlockers) {
    const seenForSkill = new Set();
    for (const b of r.check.draft.blockers) {
      const norm = normalizeBlocker(b);
      inc(blockerReasonCounts, norm);
      if (!seenForSkill.has(norm)) {
        seenForSkill.add(norm);
        inc(blockerSkillReasonCounts, norm);
      }
    }
  }

  let skillsWithScripts = 0;
  const scriptReasonSkillCounts = new Map();
  const programSkillCounts = new Map();

  let skillsWithWebHosts = 0;
  const hostSkillCounts = new Map();

  let skillsWithAnyNotSearched = 0;
  let skillsWithGapNotSearched = 0;
  let skillsWithMedia = 0;
  let skillsWithUnreadable = 0;
  let skillsWithIgnored = 0;
  let skillsIncomplete = 0;

  for (const r of profileRows) {
    const prof = r.check.profile;
    const scripts = Array.isArray(prof.scripts) ? prof.scripts : [];
    if (scripts.length > 0) {
      skillsWithScripts++;
      const seenReasons = new Set();
      for (const s of scripts) {
        if (s && typeof s.reason === 'string' && !seenReasons.has(s.reason)) {
          seenReasons.add(s.reason);
          inc(scriptReasonSkillCounts, s.reason);
        }
      }
    }

    const programs = Array.isArray(prof.programs) ? prof.programs : [];
    const seenProgs = new Set(programs.filter((x) => typeof x === 'string'));
    for (const p of seenProgs) inc(programSkillCounts, p);

    const hosts = Array.isArray(prof.web_hosts) ? prof.web_hosts : [];
    if (hosts.length > 0) {
      skillsWithWebHosts++;
      const seenHosts = new Set(hosts.filter((x) => typeof x === 'string'));
      for (const h of seenHosts) inc(hostSkillCounts, h);
    }

    const ns = prof.not_searched ?? { media: [], unreadable: [], ignored: [] };
    const media = Array.isArray(ns.media) ? ns.media : [];
    const unreadable = Array.isArray(ns.unreadable) ? ns.unreadable : [];
    const ignored = Array.isArray(ns.ignored) ? ns.ignored : [];

    if (media.length > 0) skillsWithMedia++;
    if (unreadable.length > 0) skillsWithUnreadable++;
    if (ignored.length > 0) skillsWithIgnored++;
    if (media.length > 0 || unreadable.length > 0 || ignored.length > 0) skillsWithAnyNotSearched++;
    if (unreadable.length > 0 || ignored.length > 0) skillsWithGapNotSearched++;
    if (prof.complete === false) skillsIncomplete++;
  }

  const scannerErrors = rows.filter((r) => r.exit_code === 2);
  const scannerErrorCounts = new Map();
  for (const r of scannerErrors) {
    inc(scannerErrorCounts, normalizeScannerError(r.stderr));
  }

  return {
    total_skills: total,
    checked_skills: checkedTotal,
    profile_skills: profileTotal,
    exit_codes: exitCodes,
    anomalies: {
      parse_errors: parseErrors,
      digest_errors: digestErrors,
      digest_mismatches: digestMismatches,
      undeclared_draft_null: undeclaredDraftNull.length,
    },
    usf: {
      declared_count: declaredRows.length,
      declared_pct: pct(declaredRows.length, checkedTotal),
      undeclared_count: undeclaredRows.length,
      undeclared_pct: pct(undeclaredRows.length, checkedTotal),
      declared_passing_count: declaredPassing.length,
      declared_passing_pct_of_declared: pct(declaredPassing.length, declaredRows.length),
      declared_failing_count: declaredFailing.length,
      declared_failing_pct_of_declared: pct(declaredFailing.length, declaredRows.length),
      top_declared_problems: topEntries(declaredProblemCounts, declaredFailing.length, 20),
      top_manifest_errors: topEntries(manifestErrorCounts, declaredFailing.length, 20),
    },
    draft: {
      undeclared_total: undeclaredRows.length,
      paste_ready_count: undeclaredDraftZeroBlockers.length,
      paste_ready_pct: pct(undeclaredDraftZeroBlockers.length, undeclaredRows.length),
      blocked_count: undeclaredDraftWithBlockers.length,
      blocked_pct: pct(undeclaredDraftWithBlockers.length, undeclaredRows.length),
      null_draft_count: undeclaredDraftNull.length,
      top_blocker_reasons_by_skill: topEntries(blockerSkillReasonCounts, undeclaredRows.length, 20),
      top_blocker_reasons_by_occurrence: topEntries(blockerReasonCounts, undeclaredRows.length, 20),
    },
    scripts: {
      skills_with_scripts: skillsWithScripts,
      skills_with_scripts_pct: pct(skillsWithScripts, profileTotal),
      script_reasons_by_skill: topEntries(scriptReasonSkillCounts, profileTotal, 20),
      top_20_programs: topEntries(programSkillCounts, profileTotal, 20),
    },
    web_hosts: {
      skills_with_web_hosts: skillsWithWebHosts,
      skills_with_web_hosts_pct: pct(skillsWithWebHosts, profileTotal),
      top_20_hosts: topEntries(hostSkillCounts, profileTotal, 20),
    },
    not_searched: {
      any_not_searched_count: skillsWithAnyNotSearched,
      any_not_searched_pct: pct(skillsWithAnyNotSearched, profileTotal),
      gap_not_searched_count: skillsWithGapNotSearched,
      gap_not_searched_pct: pct(skillsWithGapNotSearched, profileTotal),
      media_count: skillsWithMedia,
      media_pct: pct(skillsWithMedia, profileTotal),
      unreadable_count: skillsWithUnreadable,
      unreadable_pct: pct(skillsWithUnreadable, profileTotal),
      ignored_count: skillsWithIgnored,
      ignored_pct: pct(skillsWithIgnored, profileTotal),
      incomplete_profile_count: skillsIncomplete,
      incomplete_profile_pct: pct(skillsIncomplete, profileTotal),
    },
    scanner_errors: {
      exit_2_count: scannerErrors.length,
      exit_2_pct: pct(scannerErrors.length, total),
      top_reasons: topEntries(scannerErrorCounts, scannerErrors.length || 1, 20),
    },
  };
}

function main() {
  const envData = JSON.parse(fs.readFileSync(ENV_PATH, 'utf8'));
  if (!envData.scan_ended_at_utc) {
    envData.scan_ended_at_utc = new Date().toISOString();
    fs.writeFileSync(ENV_PATH, JSON.stringify(envData, null, 2) + '\n', 'utf8');
  }

  const corpusRows = readJsonl(CORPUS_PATH);
  const resultRows = readJsonl(RESULTS_PATH);
  const skippedRows = readJsonl(SKIPPED_PATH);

  const repositories = corpusRows.map((c, idx) => ({
    rank: idx + 1,
    repo: c.repo,
    repo_url: `https://github.com/${c.repo}`,
    repo_id: c.repo_id,
    commit_sha: c.commit_sha,
    commit_url: `https://github.com/${c.repo}/tree/${c.commit_sha}`,
    stars: c.stars,
    skill_count: c.skill_count,
    total_skills_in_repo: c.total_skills_in_repo,
    capped: Boolean(c.capped),
    scanned_at_utc: c.scanned_at_utc,
  }));

  fs.writeFileSync(REPOS_JSON_PATH, JSON.stringify(repositories, null, 2) + '\n', 'utf8');

  const csvHeader = [
    'rank',
    'repo',
    'repo_url',
    'repo_id',
    'commit_sha',
    'commit_url',
    'stars',
    'skill_count',
    'total_skills_in_repo',
    'capped',
    'scanned_at_utc',
  ].join(',');
  const csvLines = [csvHeader];
  for (const r of repositories) {
    csvLines.push([
      r.rank,
      r.repo,
      r.repo_url,
      r.repo_id,
      r.commit_sha,
      r.commit_url,
      r.stars,
      r.skill_count,
      r.total_skills_in_repo,
      r.capped,
      r.scanned_at_utc,
    ].map(csvCell).join(','));
  }
  fs.writeFileSync(REPOS_CSV_PATH, csvLines.join('\n') + '\n', 'utf8');

  const seenDigests = new Set();
  const uniqueRows = [];
  let skillsWithDigest = 0;
  for (const r of resultRows) {
    if (typeof r.digest === 'string' && r.digest.startsWith('sha256:')) {
      skillsWithDigest++;
      if (!seenDigests.has(r.digest)) {
        seenDigests.add(r.digest);
        uniqueRows.push(r);
      }
    }
  }

  const duplicateSkills = skillsWithDigest - uniqueRows.length;
  const skillCounts = corpusRows.map((c) => c.skill_count).sort((a, b) => a - b);
  const starCounts = corpusRows.map((c) => c.stars ?? 0).sort((a, b) => a - b);
  const cappedRepos = corpusRows.filter((c) => c.capped === true).length;

  const skippedByReason = new Map();
  for (const s of skippedRows) inc(skippedByReason, s.reason ?? 'unknown');

  const corpusSummary = {
    total_repos: corpusRows.length,
    total_skills: resultRows.length,
    skills_with_digest: skillsWithDigest,
    unique_digests: uniqueRows.length,
    duplicate_skills: duplicateSkills,
    dedup_rate_pct: pct(duplicateSkills, skillsWithDigest),
    capped_repos_count: cappedRepos,
    capped_repos_pct: pct(cappedRepos, corpusRows.length),
    repo_skill_count_stats: {
      min: skillCounts[0] ?? 0,
      median: quantile(skillCounts, 0.5),
      mean: Number((skillCounts.reduce((a, b) => a + b, 0) / (skillCounts.length || 1)).toFixed(2)),
      p90: quantile(skillCounts, 0.9),
      max: skillCounts[skillCounts.length - 1] ?? 0,
    },
    repo_stars_stats: {
      min: starCounts[0] ?? 0,
      median: quantile(starCounts, 0.5),
      p90: quantile(starCounts, 0.9),
      max: starCounts[starCounts.length - 1] ?? 0,
    },
    skipped_repos_count: skippedRows.length,
    skipped_repos_by_reason: Object.fromEntries(skippedByReason.entries()),
  };

  const allMetrics = computeSubsetMetrics(resultRows);
  const uniqueMetrics = computeSubsetMetrics(uniqueRows);

  const summary = {
    generated_at_utc: envData.scan_ended_at_utc,
    env: envData,
    corpus: corpusSummary,
    unique_skills: uniqueMetrics,
    all_skills: allMetrics,
    repositories,
  };

  fs.writeFileSync(SUMMARY_JSON_PATH, JSON.stringify(summary, null, 2) + '\n', 'utf8');

  const qaSeedStr = envData.config?.qa_sample_seed ?? 'mago-skill-scan-2026-12';
  const eligibleQa = uniqueRows.filter((r) => r.check !== null);
  const indices = eligibleQa.map((_, i) => i);
  const rng = mulberry32(fnv1a32(qaSeedStr));
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const qaSampleSize = Math.min(30, indices.length);
  const qaSamples = indices.slice(0, qaSampleSize).map((idx) => {
    const r = eligibleQa[idx];
    return {
      repo: r.repo,
      repo_id: r.repo_id,
      commit_sha: r.commit_sha,
      stars: r.stars,
      skill_path: r.skill_path,
      digest: r.digest,
      exit_code: r.exit_code,
      check: r.check,
    };
  });

  const qaObj = {
    seed: qaSeedStr,
    total_eligible_unique_skills: eligibleQa.length,
    sample_size: qaSamples.length,
    generated_at_utc: envData.scan_ended_at_utc,
    samples: qaSamples,
  };
  fs.writeFileSync(QA_SAMPLE_PATH, JSON.stringify(qaObj, null, 2) + '\n', 'utf8');

  const u = uniqueMetrics;
  const a = allMetrics;

  const lines = [];
  lines.push('# Mago SKI — State of Public Agent Skills (2026-12)');
  lines.push('');
  lines.push('## Methodology & Environment');
  lines.push('');
  lines.push(`- **Scanner**: \`${envData.mago_ski_package}\` (\`${envData.mago_ski_version}\`)`);
  lines.push(`- **Runtime**: Node \`${envData.node_version}\`, \`${envData.git_version}\`, \`${envData.os.platform} ${envData.os.release} (${envData.os.arch})\``);
  lines.push(`- **Scan Window (UTC)**: \`${envData.scan_started_at_utc}\` to \`${envData.scan_ended_at_utc}\``);
  lines.push('- **Discovery**: USF-neutral combination of curated public Skill repositories, GitHub repository search (`topic:*`, `SKILL.md` in README/name), and spaced GitHub code search (`filename:SKILL.md` across path and file-size slices). Forks, private repositories, and repositories exceeding 500 MB metadata size were excluded.');
  lines.push('- **Clone & Isolation**: Shallow blobless clones (`git -c core.hooksPath=/dev/null -c submodule.recurse=false -c core.symlinks=false clone --depth 1 --filter=blob:none`); no repository scripts, binaries, hooks, or package installs were executed; symlinks were skipped during Skill directory discovery.');
  lines.push(`- **Monorepo Cap & Deduplication**: Any single repository with >30 \`SKILL.md\` directories was deterministically capped at 30 Skills (hashed by \`sha256(repo_id:skill_path)\`). Primary metrics below are reported for **${corpusSummary.unique_digests} unique-digest Skills** alongside raw totals across all **${corpusSummary.total_skills} scanned Skills**.`);
  lines.push('');
  lines.push('## 1. Corpus Overview');
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('| --- | ---: |');
  lines.push(`| Distinct public repositories scanned | ${corpusSummary.total_repos} |`);
  lines.push(`| Total Skills scanned (after 30/repo cap) | ${corpusSummary.total_skills} |`);
  lines.push(`| Skills with valid \`sha256\` tree digest | ${corpusSummary.skills_with_digest} |`);
  lines.push(`| Unique Skill tree digests | ${corpusSummary.unique_digests} |`);
  lines.push(`| Duplicate Skill trees | ${corpusSummary.duplicate_skills} (${corpusSummary.dedup_rate_pct.toFixed(2)}%) |`);
  lines.push(`| Repositories hitting 30-Skill cap | ${corpusSummary.capped_repos_count} (${corpusSummary.capped_repos_pct.toFixed(2)}%) |`);
  lines.push(`| Skills per repo (min / median / mean / p90 / max) | ${corpusSummary.repo_skill_count_stats.min} / ${corpusSummary.repo_skill_count_stats.median} / ${corpusSummary.repo_skill_count_stats.mean} / ${corpusSummary.repo_skill_count_stats.p90} / ${corpusSummary.repo_skill_count_stats.max} |`);
  lines.push(`| Repo GitHub stars (min / median / p90 / max) | ${corpusSummary.repo_stars_stats.min} / ${corpusSummary.repo_stars_stats.median} / ${corpusSummary.repo_stars_stats.p90} / ${corpusSummary.repo_stars_stats.max} |`);
  lines.push('');
  lines.push('## 2. Headline Metrics (Unique-Digest Skills vs. All Scanned Skills)');
  lines.push('');
  lines.push('| Metric | Unique-Digest (`n=' + u.profile_skills + '`) | All Scanned (`n=' + a.profile_skills + '`) |');
  lines.push('| --- | ---: | ---: |');
  lines.push(`| USF \`permissions\` declared (\`declared === true\`) | ${u.usf.declared_count} (${u.usf.declared_pct.toFixed(2)}%) | ${a.usf.declared_count} (${a.usf.declared_pct.toFixed(2)}%) |`);
  lines.push(`| Declared & passing (\`ok === true\`, exit 0) | ${u.usf.declared_passing_count} (${u.usf.declared_passing_pct_of_declared.toFixed(2)}% of declared) | ${a.usf.declared_passing_count} (${a.usf.declared_passing_pct_of_declared.toFixed(2)}% of declared) |`);
  lines.push(`| Declared & failing (\`ok === false\`, exit 1) | ${u.usf.declared_failing_count} (${u.usf.declared_failing_pct_of_declared.toFixed(2)}% of declared) | ${a.usf.declared_failing_count} (${a.usf.declared_failing_pct_of_declared.toFixed(2)}% of declared) |`);
  lines.push(`| Undeclared draft paste-ready (\`draft.blockers.length === 0\`) | ${u.draft.paste_ready_count} (${u.draft.paste_ready_pct.toFixed(2)}% of undeclared) | ${a.draft.paste_ready_count} (${a.draft.paste_ready_pct.toFixed(2)}% of undeclared) |`);
  lines.push(`| Contains scripts or shell code (\`profile.scripts.length > 0\`) | ${u.scripts.skills_with_scripts} (${u.scripts.skills_with_scripts_pct.toFixed(2)}%) | ${a.scripts.skills_with_scripts} (${a.scripts.skills_with_scripts_pct.toFixed(2)}%) |`);
  lines.push(`| References external HTTP(S) hosts (\`profile.web_hosts.length > 0\`) | ${u.web_hosts.skills_with_web_hosts} (${u.web_hosts.skills_with_web_hosts_pct.toFixed(2)}%) | ${a.web_hosts.skills_with_web_hosts} (${a.web_hosts.skills_with_web_hosts_pct.toFixed(2)}%) |`);
  lines.push(`| Has any \`not_searched\` files (media / unreadable / ignored) | ${u.not_searched.any_not_searched_count} (${u.not_searched.any_not_searched_pct.toFixed(2)}%) | ${a.not_searched.any_not_searched_count} (${a.not_searched.any_not_searched_pct.toFixed(2)}%) |`);
  lines.push(`| Has gap-causing \`not_searched\` files (unreadable / ignored) | ${u.not_searched.gap_not_searched_count} (${u.not_searched.gap_not_searched_pct.toFixed(2)}%) | ${a.not_searched.gap_not_searched_count} (${a.not_searched.gap_not_searched_pct.toFixed(2)}%) |`);
  lines.push(`| Scanner error (\`exit_code === 2\`) | ${u.scanner_errors.exit_2_count} (${u.scanner_errors.exit_2_pct.toFixed(2)}%) | ${a.scanner_errors.exit_2_count} (${a.scanner_errors.exit_2_pct.toFixed(2)}%) |`);
  lines.push('');

  lines.push('## 3. USF Declaration Adoption & Check Outcomes (Unique-Digest)');
  lines.push('');
  lines.push(`- **Checked Skills**: ${u.checked_skills} (exit 0: ${u.exit_codes.exit_0}, exit 1: ${u.exit_codes.exit_1}, exit 2: ${u.exit_codes.exit_2})`);
  lines.push(`- **Declared (\`declared === true\`)**: ${u.usf.declared_count} / ${u.checked_skills} (${u.usf.declared_pct.toFixed(2)}%)`);
  lines.push(`  - **Passing (\`ok === true\`)**: ${u.usf.declared_passing_count} / ${u.usf.declared_count} (${u.usf.declared_passing_pct_of_declared.toFixed(2)}%)`);
  lines.push(`  - **Failing (\`ok === false\`)**: ${u.usf.declared_failing_count} / ${u.usf.declared_count} (${u.usf.declared_failing_pct_of_declared.toFixed(2)}%)`);
  if (u.usf.top_declared_problems.length > 0) {
    lines.push('');
    lines.push('### Top Problems Among Failing Declared Skills');
    lines.push('');
    lines.push('| Problem | Count | % of Failing Declared |');
    lines.push('| --- | ---: | ---: |');
    for (const item of u.usf.top_declared_problems) {
      lines.push(`| ${item.key.replace(/\|/g, '\\|')} | ${item.count} | ${item.pct.toFixed(2)}% |`);
    }
  }
  if (u.usf.top_manifest_errors.length > 0) {
    lines.push('');
    lines.push('### Top `manifestError` Values Among Failing Declared Skills');
    lines.push('');
    lines.push('| manifestError | Count | % of Failing Declared |');
    lines.push('| --- | ---: | ---: |');
    for (const item of u.usf.top_manifest_errors) {
      lines.push(`| ${item.key.replace(/\|/g, '\\|')} | ${item.count} | ${item.pct.toFixed(2)}% |`);
    }
  }
  lines.push('');

  lines.push('## 4. Undeclared Skills: 0.5.1 Draft Paste-Readiness & Top Blocker Reasons (Unique-Digest)');
  lines.push('');
  lines.push(`- **Undeclared Skills (\`declared === false\`)**: ${u.draft.undeclared_total} / ${u.checked_skills} (${u.usf.undeclared_pct.toFixed(2)}%)`);
  lines.push(`- **Paste-ready (\`draft.blockers.length === 0\`)**: ${u.draft.paste_ready_count} / ${u.draft.undeclared_total} (${u.draft.paste_ready_pct.toFixed(2)}%)`);
  lines.push(`- **Blocked (\`draft.blockers.length > 0\`)**: ${u.draft.blocked_count} / ${u.draft.undeclared_total} (${u.draft.blocked_pct.toFixed(2)}%)`);
  lines.push(`- **Missing draft (\`draft === null\`)**: ${u.draft.null_draft_count}`);
  lines.push('');
  if (u.draft.top_blocker_reasons_by_skill.length > 0) {
    lines.push('### Top Draft Blocker Reasons (Normalized, by Distinct Skill)');
    lines.push('');
    lines.push('| Blocker Reason | Skills | % of Undeclared |');
    lines.push('| --- | ---: | ---: |');
    for (const item of u.draft.top_blocker_reasons_by_skill) {
      lines.push(`| ${item.key.replace(/\|/g, '\\|')} | ${item.count} | ${item.pct.toFixed(2)}% |`);
    }
    lines.push('');
  }

  lines.push('## 5. Scripts, Shell Code & Top 20 Shell Programs (Unique-Digest)');
  lines.push('');
  lines.push(`- **Skills with \`profile.scripts.length > 0\`**: ${u.scripts.skills_with_scripts} / ${u.profile_skills} (${u.scripts.skills_with_scripts_pct.toFixed(2)}%)`);
  lines.push('');
  lines.push('### Script Evidence Reasons (Distinct Skills)');
  lines.push('');
  lines.push('| Evidence Reason | Skills | % of Profiled |');
  lines.push('| --- | ---: | ---: |');
  for (const item of u.scripts.script_reasons_by_skill) {
    lines.push(`| \`${item.key}\` | ${item.count} | ${item.pct.toFixed(2)}% |`);
  }
  lines.push('');
  lines.push('### Top 20 Shell Programs (`profile.programs`)');
  lines.push('');
  lines.push('| Rank | Program | Skills | % of Profiled |');
  lines.push('| ---: | --- | ---: | ---: |');
  u.scripts.top_20_programs.forEach((item, idx) => {
    lines.push(`| ${idx + 1} | \`${item.key}\` | ${item.count} | ${item.pct.toFixed(2)}% |`);
  });
  lines.push('');

  lines.push('## 6. External HTTP(S) Hosts (`profile.web_hosts`, Unique-Digest)');
  lines.push('');
  lines.push(`- **Skills with \`profile.web_hosts.length > 0\`**: ${u.web_hosts.skills_with_web_hosts} / ${u.profile_skills} (${u.web_hosts.skills_with_web_hosts_pct.toFixed(2)}%)`);
  lines.push('');
  lines.push('### Top 20 External Hosts');
  lines.push('');
  lines.push('| Rank | Host | Skills | % of Profiled |');
  lines.push('| ---: | --- | ---: | ---: |');
  u.web_hosts.top_20_hosts.forEach((item, idx) => {
    lines.push(`| ${idx + 1} | \`${item.key}\` | ${item.count} | ${item.pct.toFixed(2)}% |`);
  });
  lines.push('');

  lines.push('## 7. Unsearchable, Binary & Ignored Files (`profile.not_searched`, Unique-Digest)');
  lines.push('');
  lines.push('| Category | Skills | % of Profiled |');
  lines.push('| --- | ---: | ---: |');
  lines.push(`| Any \`not_searched\` entry | ${u.not_searched.any_not_searched_count} | ${u.not_searched.any_not_searched_pct.toFixed(2)}% |`);
  lines.push(`| Media files (images, fonts, audio, video — not a gap) | ${u.not_searched.media_count} | ${u.not_searched.media_pct.toFixed(2)}% |`);
  lines.push(`| Unreadable files (binary, non-UTF-8, or >2 MiB — gap) | ${u.not_searched.unreadable_count} | ${u.not_searched.unreadable_pct.toFixed(2)}% |`);
  lines.push(`| Ignored files (\`.skilldigestignore\` — gap) | ${u.not_searched.ignored_count} | ${u.not_searched.ignored_pct.toFixed(2)}% |`);
  lines.push(`| Incomplete profile (\`profile.complete === false\`) | ${u.not_searched.incomplete_profile_count} | ${u.not_searched.incomplete_profile_pct.toFixed(2)}% |`);
  lines.push('');

  lines.push('## 8. Scanner Errors (`exit_code === 2`) & Engineering Feedback');
  lines.push('');
  lines.push(`- **Unique-digest \`exit_code === 2\`**: ${u.scanner_errors.exit_2_count} / ${u.total_skills} (${u.scanner_errors.exit_2_pct.toFixed(2)}%)`);
  lines.push(`- **All-scanned \`exit_code === 2\`**: ${a.scanner_errors.exit_2_count} / ${a.total_skills} (${a.scanner_errors.exit_2_pct.toFixed(2)}%)`);
  lines.push(`- **Anomalies (all scanned)**: parse errors=${a.anomalies.parse_errors}, digest errors=${a.anomalies.digest_errors}, digest mismatches=${a.anomalies.digest_mismatches}, undeclared null draft=${a.anomalies.undeclared_draft_null}`);
  lines.push('- **Draft blocker note (`.git`)**: All 14 Skills blocked by `.git` in `draft.blockers` are repository-root Skills (`skill_path === "."`) where `.git/` sits at the Skill root.');
  lines.push('');
  if (a.scanner_errors.top_reasons.length > 0) {
    lines.push('### Top Scanner Errors Across All Scanned Skills');
    lines.push('');
    lines.push('| Normalized Error | Count | % of Errors |');
    lines.push('| --- | ---: | ---: |');
    for (const item of a.scanner_errors.top_reasons) {
      lines.push(`| \`${item.key.replace(/\|/g, '\\|').replace(/`/g, "'")}\` | ${item.count} | ${item.pct.toFixed(2)}% |`);
    }
    lines.push('');
  }

  lines.push('## 9. Limitations & Notes');
  lines.push('');
  lines.push('- These counts describe observed file properties and OWASP Universal Skill Format (USF) manifest checks reported by `mago-ski check` (`0.5.1`). They record structural observations only.');
  lines.push('- Discovery combines curated public repositories, GitHub repository search, and spaced GitHub code search; while USF-neutral, GitHub search rankings favor higher-starred or recently indexed repositories.');
  lines.push('- QA review sample (`qa-sample.json`) contains 30 randomly selected unique-digest Skills (seed `mago-skill-scan-2026-12`) for human inspection.');
  lines.push('');

  lines.push(`## 10. Complete List of Scanned Public Repositories (n = ${repositories.length})`);
  lines.push('');
  lines.push('| Rank | Repository | Repo ID | Stars | Skills Scanned | Total in Repo | Capped | Pinned Commit |');
  lines.push('| ---: | --- | ---: | ---: | ---: | ---: | :---: | --- |');
  for (const r of repositories) {
    const shortSha = r.commit_sha ? r.commit_sha.slice(0, 12) : 'unknown';
    const commitCol = r.commit_sha ? `[\`${shortSha}\`](${r.commit_url})` : 'unknown';
    lines.push(
      `| ${r.rank} | [${r.repo}](${r.repo_url}) | ${r.repo_id} | ${r.stars} | ${r.skill_count} | ${r.total_skills_in_repo} | ${r.capped ? 'yes' : 'no'} | ${commitCol} |`
    );
  }
  lines.push('');

  const mdContent = lines.join('\n');
  fs.writeFileSync(SUMMARY_MD_PATH, mdContent, 'utf8');

  fs.mkdirSync(path.join(SYNC_DIR, 'scripts'), { recursive: true });
  for (const name of [
    'env.json',
    'corpus.jsonl',
    'results.jsonl',
    'summary.json',
    'summary.md',
    'repositories.json',
    'repositories.csv',
    'qa-sample.json',
    'skipped-repos.jsonl',
    'candidates.jsonl',
    'skills-archive-manifest.jsonl',
  ]) {
    const src = path.join(WORK_DIR, name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(SYNC_DIR, name));
    }
  }
  for (const scriptName of fs.readdirSync(path.join(WORK_DIR, 'scripts'))) {
    fs.copyFileSync(
      path.join(WORK_DIR, 'scripts', scriptName),
      path.join(SYNC_DIR, 'scripts', scriptName)
    );
  }

  console.log(JSON.stringify({
    repositories_count: repositories.length,
    corpus: corpusSummary,
    qa_sample_size: qaSamples.length,
    synced_to: SYNC_DIR,
  }, null, 2));
}

main();
