# Mago SKI — State of Public Agent Skills (2026-12, Cleaned)

## Methodology & Environment

- **Scanner**: `@mago-foundation/mago-ski@0.5.1` (`mago-ski 0.5.1`)
- **Runtime**: Node `v26.13.0`, `git version 2.43.0`, `linux 5.15.167.4-microsoft-standard-WSL2 (x64)`
- **Scan Window (UTC)**: `2026-12-06T13:42:54.711Z` to `2026-12-06T14:51:55.613Z`
- **Discovery**: USF-neutral combination of curated public Skill repositories, GitHub repository search (`topic:*`, `SKILL.md` in README/name), and spaced GitHub code search (`filename:SKILL.md` across path and file-size slices). Forks, private repositories, and repositories exceeding 500 MB metadata size were excluded.
- **Clone & Isolation**: Shallow blobless clones (`git -c core.hooksPath=/dev/null -c submodule.recurse=false -c core.symlinks=false clone --depth 1 --filter=blob:none`); no repository scripts, binaries, hooks, or package installs were executed; symlinks were skipped during Skill directory discovery.
- **Monorepo Cap & Deduplication**: Any single repository with >30 `SKILL.md` directories was deterministically capped at 30 Skills (hashed by `sha256(repo_id:skill_path)`). Primary metrics below are reported for **1330 unique-digest Skills** alongside raw totals across all **1368 scanned Skills**.
- **Sample & Cleaning Notes**: All 100 scanned repositories are among GitHub's most-starred Skill repos (`20,853`–`491,013` stars; median `39,772`). All 10 `declared === true` Skills are in `anonymized/repo-1` using a non-USF `permissions:` shape (`0.00%` valid USF adoption). This cleaned report preserves raw `results.jsonl`, `summary.json`, and `summary.md` untouched and upgrades the Top Binaries table (from `0.5.1` `draft.text` `requires.binaries`) and Live External Hosts split via `results_cleaner.jsonl`.

## 1. Corpus Overview

| Metric | Value |
| --- | ---: |
| Distinct public repositories scanned | 100 |
| Total Skills scanned (after 30/repo cap) | 1368 |
| Skills with valid `sha256` tree digest | 1368 |
| Unique Skill tree digests | 1330 |
| Duplicate Skill trees | 38 (2.78%) |
| Repositories hitting 30-Skill cap | 28 (28.00%) |
| Skills per repo (min / median / mean / p90 / max) | 1 / 9 / 13.68 / 30 / 30 |
| Repo GitHub stars (min / median / p90 / max) | 20853 / 39772 / 123302 / 491013 |

## 2. Headline Metrics (Unique-Digest Skills vs. All Scanned Skills)

| Metric | Unique-Digest (`n=1330`) | All Scanned (`n=1368`) |
| --- | ---: | ---: |
| USF `permissions` declared (`declared === true`) | 10 (0.75%) | 10 (0.73%) |
| Declared & passing (`ok === true`, exit 0) | 0 (0.00% of declared) | 0 (0.00% of declared) |
| Declared & failing (`ok === false`, exit 1) | 10 (100.00% of declared) | 10 (100.00% of declared) |
| Undeclared draft paste-ready (`draft.blockers.length === 0`) | 1285 (97.35% of undeclared) | 1323 (97.42% of undeclared) |
| Contains scripts or shell code (`profile.scripts.length > 0`) | 660 (49.62%) | 670 (48.98%) |
| References external HTTP(S) hosts (`profile.web_hosts.length > 0`) | 781 (58.72%) | 796 (58.19%) |
| Has any `not_searched` files (media / unreadable / ignored) | 60 (4.51%) | 61 (4.46%) |
| Has gap-causing `not_searched` files (unreadable / ignored) | 20 (1.50%) | 20 (1.46%) |
| Drafted `shell: true` (among undeclared) | 771 (58.41%) | 784 (57.73%) |
| Drafted `requires.binaries` > 0 (among undeclared) | 527 (39.92%) | 535 (39.40%) |
| References live external HTTP(S) hosts | 681 (51.20%) | 693 (50.66%) |
| Scanner error (`exit_code === 2`) | 0 (0.00%) | 0 (0.00%) |

## 3. USF Declaration Adoption & Check Outcomes (Unique-Digest)

- **Checked Skills**: 1330 (exit 0: 1320, exit 1: 10, exit 2: 0)
- **Declared (`declared === true`)**: 10 / 1330 (0.75%)
  - **Passing (`ok === true`)**: 0 / 10 (0.00%)
  - **Failing (`ok === false`)**: 10 / 10 (100.00%)

### Top Problems Among Failing Declared Skills

| Problem | Count | % of Failing Declared |
| --- | ---: | ---: |
| the USF declaration in SKILL.md cannot be read reliably: permissions must be a block of keys | 10 | 100.00% |

### Top `manifestError` Values Among Failing Declared Skills

| manifestError | Count | % of Failing Declared |
| --- | ---: | ---: |
| permissions must be a block of keys | 10 | 100.00% |

## 4. Undeclared Skills: 0.5.1 Draft Paste-Readiness & Top Blocker Reasons (Unique-Digest)

- **Undeclared Skills (`declared === false`)**: 1320 / 1330 (99.25%)
- **Paste-ready (`draft.blockers.length === 0`)**: 1285 / 1320 (97.35%)
- **Blocked (`draft.blockers.length > 0`)**: 35 / 1320 (2.65%)
- **Missing draft (`draft === null`)**: 0

### Top Draft Blocker Reasons (Normalized, by Distinct Skill)

| Blocker Reason | Skills | % of Undeclared |
| --- | ---: | ---: |
| the check cannot search <path>; a declaration fails until it can | 20 | 1.52% |
| the check cannot search <path> (it is never searched; a Skill folder has no .git of its own unless it is a repository); a declaration fails until it can | 14 | 1.06% |
| the check cannot search <path> (more than 128 different origins, counting scheme, site and port; more than 100,000 addresses; or an address too long to be a site); a declaration fails until it can | 4 | 0.30% |
| fix the SKILL.md frontmatter first: the USF reader refuses it (the frontmatter is not valid YAML 1.2: Nested mappings are not allowed in compact mappings) | 2 | 0.15% |
| the existing requires: in the SKILL.md frontmatter is not in USF form (binaries must be a list of text values and min_runtime_version a quoted text value); fix it before adding the draft | 2 | 0.15% |

## 5. Scripts, Shell Code & Top 20 Shell Programs (Unique-Digest)

- **Skills with `profile.scripts.length > 0`**: 660 / 1330 (49.62%)

### Script Evidence Reasons (Distinct Skills)

| Evidence Reason | Skills | % of Profiled |
| --- | ---: | ---: |
| `1 shell code block` | 269 | 20.23% |
| `starts with #!` | 159 | 11.95% |
| `2 shell code blocks` | 142 | 10.68% |
| `3 shell code blocks` | 107 | 8.05% |
| `executable file` | 107 | 8.05% |
| `4 shell code blocks` | 104 | 7.82% |
| `.py file` | 80 | 6.02% |
| `5 shell code blocks` | 68 | 5.11% |
| `6 shell code blocks` | 53 | 3.98% |
| `8 shell code blocks` | 38 | 2.86% |
| `.ts file` | 37 | 2.78% |
| `7 shell code blocks` | 37 | 2.78% |
| `.js file` | 25 | 1.88% |
| `.ps1 file` | 24 | 1.80% |
| `10 shell code blocks` | 20 | 1.50% |
| `9 shell code blocks` | 19 | 1.43% |
| `12 shell code blocks` | 18 | 1.35% |
| `11 shell code blocks` | 16 | 1.20% |
| `.mjs file` | 14 | 1.05% |
| `14 shell code blocks` | 13 | 0.98% |

### Top 20 Binaries from 0.5.1 Drafts (`requires.binaries`, Undeclared `n=1320`)

Using `0.5.1`'s filtered `requires.binaries` output from `draft.text` (removing shell syntax keywords and flags): **771 (58.41%)** draft `shell: true`, **527 (39.92%)** draft at least one known binary, and **87 (6.59%)** draft wildcard `network.allow: "*"` for templated/dynamic URLs.

| Rank | Binary | Skills | % of Undeclared |
| ---: | --- | ---: | ---: |
| 1 | `python3` | 182 | 13.79% |
| 2 | `git` | 111 | 8.41% |
| 3 | `curl` | 106 | 8.03% |
| 4 | `python` | 95 | 7.20% |
| 5 | `pip` | 85 | 6.44% |
| 6 | `npm` | 82 | 6.21% |
| 7 | `bash` | 80 | 6.06% |
| 8 | `node` | 72 | 5.45% |
| 9 | `npx` | 66 | 5.00% |
| 10 | `jq` | 61 | 4.62% |
| 11 | `gh` | 41 | 3.11% |
| 12 | `pnpm` | 41 | 3.11% |
| 13 | `bun` | 33 | 2.50% |
| 14 | `sh` | 31 | 2.35% |
| 15 | `uv` | 24 | 1.82% |
| 16 | `docker` | 23 | 1.74% |
| 17 | `sudo` | 21 | 1.59% |
| 18 | `brew` | 20 | 1.52% |
| 19 | `launchctl` | 18 | 1.36% |
| 20 | `claude` | 16 | 1.21% |

## 6. External HTTP(S) Hosts (`profile.web_hosts`, Unique-Digest, Cleaned)

- **Skills with any `profile.web_hosts`**: 781 / 1330 (58.72%)
- **Skills with at least one live external domain**: **681 / 1330 (51.20%)**
- **Skills with only local / placeholder / boilerplate hosts**: 100 / 1330 (7.52%)

### Top 20 Live External Hosts

| Rank | Host | Skills | % of Profiled |
| ---: | --- | ---: | ---: |
| 1 | `github.com` | 323 | 24.29% |
| 2 | `raw.githubusercontent.com` | 45 | 3.38% |
| 3 | `code.claude.com` | 31 | 2.33% |
| 4 | `x.com` | 31 | 2.33% |
| 5 | `frontendchecklist.io` | 30 | 2.26% |
| 6 | `rube.app` | 30 | 2.26% |
| 7 | `composio.dev` | 29 | 2.18% |
| 8 | `fonts.googleapis.com` | 24 | 1.80% |
| 9 | `www.productcompass.pm` | 23 | 1.73% |
| 10 | `arxiv.org` | 22 | 1.65% |
| 11 | `img.shields.io` | 22 | 1.65% |
| 12 | `en.wikipedia.org` | 20 | 1.50% |
| 13 | `cdn.jsdelivr.net` | 18 | 1.35% |
| 14 | `doi.org` | 16 | 1.20% |
| 15 | `www.youtube.com` | 16 | 1.20% |
| 16 | `claude.ai` | 15 | 1.13% |
| 17 | `nodejs.org` | 15 | 1.13% |
| 18 | `www.npmjs.com` | 15 | 1.13% |
| 19 | `api.openai.com` | 14 | 1.05% |
| 20 | `medium.com` | 14 | 1.05% |

### Top 10 Separated Local / Placeholder / Boilerplate Hosts

| Rank | Host | Skills | % of Profiled |
| ---: | --- | ---: | ---: |
| 1 | `example.com` | 90 | 6.77% |
| 2 | `localhost` | 89 | 6.69% |
| 3 | `www.apache.org` | 89 | 6.69% |
| 4 | `www.w3.org` | 72 | 5.41% |
| 5 | `127.0.0.1` | 40 | 3.01% |
| 6 | `api.example.com` | 24 | 1.80% |
| 7 | `schemas.openxmlformats.org` | 16 | 1.20% |
| 8 | `169.254.169.254` | 13 | 0.98% |
| 9 | `$` | 11 | 0.83% |
| 10 | `schemas.microsoft.com` | 11 | 0.83% |

## 7. Unsearchable, Binary & Ignored Files (`profile.not_searched`, Unique-Digest)

| Category | Skills | % of Profiled |
| --- | ---: | ---: |
| Any `not_searched` entry | 60 | 4.51% |
| Media files (images, fonts, audio, video — not a gap) | 51 | 3.83% |
| Unreadable files (binary, non-UTF-8, or >2 MiB — gap) | 20 | 1.50% |
| Ignored files (`.skilldigestignore` — gap) | 0 | 0.00% |
| Incomplete profile (`profile.complete === false`) | 24 | 1.80% |

## 8. Scanner Errors (`exit_code === 2`) & Engineering Feedback

- **Unique-digest `exit_code === 2`**: 0 / 1330 (0.00%)
- **All-scanned `exit_code === 2`**: 0 / 1368 (0.00%)
- **Anomalies (all scanned)**: parse errors=0, digest errors=0, digest mismatches=0, undeclared null draft=0
- **Draft blocker note (`.git`)**: All 14 Skills blocked by `.git` in `draft.blockers` are repository-root Skills (`skill_path === "."`) where `.git/` sits at the Skill root.

## 9. Limitations & Notes

- These counts describe observed file properties and OWASP Universal Skill Format (USF) manifest checks reported by `mago-ski check` (`0.5.1`). They record structural observations only.
- Discovery combines curated public repositories, GitHub repository search, and spaced GitHub code search; while USF-neutral, GitHub search rankings favor higher-starred or recently indexed repositories.
- QA review sample (`qa-sample.json`) contains 30 randomly selected unique-digest Skills (seed `mago-skill-scan-2026-12`) for human inspection.

## 10. Complete List of Scanned Public Repositories (n = 100)

| Rank | Repository | Repo ID | Stars | Skills Scanned | Total in Repo | Capped | Pinned Commit |
| ---: | --- | ---: | ---: | ---: | ---: | :---: | --- |
| 1 | [morluto/rea](https://github.com/morluto/rea) | 1209966933 | 491013 | 8 | 8 | no | [`3e1bdb1ff1a2`](https://github.com/morluto/rea/tree/3e1bdb1ff1a25e7a3f33473b61a6927cf8a0094f) |
| 2 | [obra/superpowers](https://github.com/obra/superpowers) | 1073224795 | 333642 | 15 | 15 | no | [`22f0b463e7a5`](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7) |
| 3 | [affaan-m/ECC](https://github.com/affaan-m/ECC) | 1136590548 | 317427 | 30 | 1089 | yes | [`4adeee6732a1`](https://github.com/affaan-m/ECC/tree/4adeee6732a12d1540f49a4d50a38ce8c97f9a53) |
| 4 | [firecrawl/firecrawl](https://github.com/firecrawl/firecrawl) | 787076358 | 217442 | 5 | 5 | no | [`60e708c9588c`](https://github.com/firecrawl/firecrawl/tree/60e708c9588cdd027f24cd1b6de29abc0c6c3cb0) |
| 5 | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | 1266797999 | 205714 | 12 | 12 | no | [`ebd8654c2c62`](https://github.com/DietrichGebert/ponytail/tree/ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10) |
| 6 | [anthropics/skills](https://github.com/anthropics/skills) | 1061953414 | 204987 | 20 | 20 | no | [`c82f95bc9d46`](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0) |
| 7 | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 1106996539 | 159713 | 13 | 13 | no | [`10c940056cce`](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/10c940056cce709c05df020b40e7113d62b3a30e) |
| 8 | [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) | 1200597263 | 157629 | 1 | 1 | no | [`da1245e36793`](https://github.com/Graphify-Labs/graphify/tree/da1245e367935c31d41d6ec99d9d9b6f6f213134) |
| 9 | [garrytan/gstack](https://github.com/garrytan/gstack) | 1179264259 | 142668 | 30 | 74 | yes | [`bb0482d76676`](https://github.com/garrytan/gstack/tree/bb0482d76676074cce9c96cd003a6f3049580c7d) |
| 10 | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 1162099055 | 126245 | 1 | 1 | no | [`952435f63ace`](https://github.com/Leonxlnx/taste-skill/tree/952435f63acece7d2fcb4b4d3c1786c1c43603e0) |
| 11 | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | 1158722119 | 122975 | 26 | 26 | no | [`57d90c8b288b`](https://github.com/addyosmani/agent-skills/tree/57d90c8b288b6d87787e6451f24af6e095ef4488) |
| 12 | [Egonex-AI/Understand-Anything](https://github.com/Egonex-AI/Understand-Anything) | 1182081931 | 95603 | 9 | 9 | no | [`b232f3564462`](https://github.com/Egonex-AI/Understand-Anything/tree/b232f356446295e4eaa05b9b285e08ce5cd5e8a0) |
| 13 | [career-ops-hq/career-ops](https://github.com/career-ops-hq/career-ops) | 1201476594 | 86696 | 11 | 11 | no | [`007ffda9bdd6`](https://github.com/career-ops-hq/career-ops/tree/007ffda9bdd65ce58df827a906256bd8115ec4a4) |
| 14 | [opendatalab/MinerU](https://github.com/opendatalab/MinerU) | 765083837 | 84787 | 1 | 1 | no | [`a42ef86cf9a9`](https://github.com/opendatalab/MinerU/tree/a42ef86cf9a92406685607ace87eb953891b1d16) |
| 15 | [hugohe3/ppt-master](https://github.com/hugohe3/ppt-master) | 1113573066 | 82723 | 1 | 1 | no | [`5f2ce775eec4`](https://github.com/hugohe3/ppt-master/tree/5f2ce775eec40082777c20f5d519ea2b6907fd38) |
| 16 | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | 1273427276 | 82669 | 1 | 1 | no | [`c1c8a8c14710`](https://github.com/cloudflare/security-audit-skill/tree/c1c8a8c1471069fb0e188eeaff69b8e8db6564a8) |
| 17 | [rohitg00/ai-engineering-from-scratch](https://github.com/rohitg00/ai-engineering-from-scratch) | 1185590488 | 81790 | 30 | 49 | yes | [`b523e421b00f`](https://github.com/rohitg00/ai-engineering-from-scratch/tree/b523e421b00f631d56f28ddf1cb7e5bf32b3538a) |
| 18 | [mvanhorn/last30days-skill](https://github.com/mvanhorn/last30days-skill) | 1140843380 | 81282 | 1 | 1 | no | [`f9dadcaf1797`](https://github.com/mvanhorn/last30days-skill/tree/f9dadcaf1797cf5ed38f2c1eb50841f37c2d46c7) |
| 19 | [ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills) | 1078079172 | 81112 | 30 | 864 | yes | [`be2a406907db`](https://github.com/ComposioHQ/awesome-claude-skills/tree/be2a406907dbc61b73e6827ded415c96139d13a2) |
| 20 | [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design) | 1212769188 | 79765 | 1 | 1 | no | [`d493a68c7658`](https://github.com/cathrynlavery/diagram-design/tree/d493a68c765801dc4dd656f023d30534df41f51a) |
| 21 | [usestrix/strix](https://github.com/usestrix/strix) | 1032808806 | 79328 | 9 | 9 | no | [`8215c77901eb`](https://github.com/usestrix/strix/tree/8215c77901eb6db6aa31aa719483460b0b9cf8a4) |
| 22 | [blader/humanizer](https://github.com/blader/humanizer) | 1136666433 | 77571 | 1 | 1 | no | [`a32f24407364`](https://github.com/blader/humanizer/tree/a32f24407364c74c812b43c15926d638bee1e072) |
| 23 | [ZhuLinsen/daily_stock_analysis](https://github.com/ZhuLinsen/daily_stock_analysis) | 1131513930 | 76308 | 9 | 9 | no | [`c30140c757ac`](https://github.com/ZhuLinsen/daily_stock_analysis/tree/c30140c757ac975f99731bda6e4058e14579bdca) |
| 24 | [thedaviddias/Front-End-Checklist](https://github.com/thedaviddias/Front-End-Checklist) | 107111421 | 74943 | 30 | 393 | yes | [`4bab469fa872`](https://github.com/thedaviddias/Front-End-Checklist/tree/4bab469fa87246679a299596e619e730a174e1f9) |
| 25 | [ai-job-search-dev/ai-job-search](https://github.com/ai-job-search-dev/ai-job-search) | 1185389803 | 74730 | 3 | 3 | no | [`3de60409b24e`](https://github.com/ai-job-search-dev/ai-job-search/tree/3de60409b24e11a2153086a5a626030ca96ceb2e) |
| 26 | [HKUDS/CLI-Anything](https://github.com/HKUDS/CLI-Anything) | 1176011916 | 71400 | 30 | 151 | yes | [`34f519533bc1`](https://github.com/HKUDS/CLI-Anything/tree/34f519533bc175d2fe287ab8316b0dd99bb9cc43) |
| 27 | [shanraisshan/claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice) | 1087192965 | 69694 | 9 | 9 | no | [`5c1040076267`](https://github.com/shanraisshan/claude-code-best-practice/tree/5c1040076267dd27aaf9dd50b075139de4d15092) |
| 28 | [HKUDS/DeepTutor](https://github.com/HKUDS/DeepTutor) | 1124219907 | 65891 | 12 | 12 | no | [`a3bbcc70b34b`](https://github.com/HKUDS/DeepTutor/tree/a3bbcc70b34bd19d603fd1c702cc40c5936105a7) |
| 29 | [ayghri/i-have-adhd](https://github.com/ayghri/i-have-adhd) | 1238120057 | 64827 | 2 | 2 | no | [`cac5dd3efd9e`](https://github.com/ayghri/i-have-adhd/tree/cac5dd3efd9edbc241056c5059e0d7cf6da89311) |
| 30 | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | 1135212071 | 64682 | 30 | 53 | yes | [`7f27586ad939`](https://github.com/coreyhaines31/marketingskills/tree/7f27586ad939437a79600c5643278073cdbc089d) |
| 31 | [emilkowalski/skills](https://github.com/emilkowalski/skills) | 1183325896 | 63151 | 21 | 21 | no | [`f2a50de0df80`](https://github.com/emilkowalski/skills/tree/f2a50de0df80919bea4a498af1c7d2b38bce5ebf) |
| 32 | [1c7/chinese-independent-developer](https://github.com/1c7/chinese-independent-developer) | 104337773 | 62558 | 1 | 1 | no | [`9d5119d03a0a`](https://github.com/1c7/chinese-independent-developer/tree/9d5119d03a0a86d167cddc80c68f4f277b455af8) |
| 33 | [Imbad0202/academic-research-skills](https://github.com/Imbad0202/academic-research-skills) | 1167300963 | 59801 | 5 | 5 | no | [`97ae9e7961b6`](https://github.com/Imbad0202/academic-research-skills/tree/97ae9e7961b6efd1faf6b3b9161c8460fa3dccd0) |
| 34 | [alibaba/open-code-review](https://github.com/alibaba/open-code-review) | 1241960226 | 58428 | 4 | 4 | no | [`22cfc246eec3`](https://github.com/alibaba/open-code-review/tree/22cfc246eec3436e19716c3f2af8a3d7a4bbbf38) |
| 35 | [obsidianmd/obsidian-skills](https://github.com/obsidianmd/obsidian-skills) | 1126947080 | 56633 | 7 | 7 | no | [`9c9560a870fd`](https://github.com/obsidianmd/obsidian-skills/tree/9c9560a870fd490b0e1a847f2c8401a50e2d931d) |
| 36 | [Yuan1z0825/nature-skills](https://github.com/Yuan1z0825/nature-skills) | 1219596233 | 56298 | 25 | 25 | no | [`91f6da071e3b`](https://github.com/Yuan1z0825/nature-skills/tree/91f6da071e3b45b633cc75aaac52e19d3660d468) |
| 37 | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | 1100776768 | 49277 | 30 | 62 | yes | [`669039194fe2`](https://github.com/anthropics/claude-plugins-official/tree/669039194fe272fe458c3c112cb6441b6dcc25a2) |
| 38 | [LibreChat-AI/LibreChat](https://github.com/LibreChat-AI/LibreChat) | 600596928 | 47881 | 4 | 4 | no | [`7b580c48848b`](https://github.com/LibreChat-AI/LibreChat/tree/7b580c48848bfefd26d5777eb8cd1ca87f8ac9d9) |
| 39 | [luongnv89/claude-howto](https://github.com/luongnv89/claude-howto) | 1092047360 | 47858 | 30 | 43 | yes | [`5609e68a6ce8`](https://github.com/luongnv89/claude-howto/tree/5609e68a6ce838579e15fd31ceb6025be08841df) |
| 40 | [prisma/orm](https://github.com/prisma/orm) | 192925833 | 47823 | 22 | 22 | no | [`a189b069ca35`](https://github.com/prisma/orm/tree/a189b069ca35c9e0454a25f314692dda43a066b3) |
| 41 | [THU-MAIC/OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) | 1178737655 | 45854 | 30 | 40 | yes | [`05c9815a04ee`](https://github.com/THU-MAIC/OpenMAIC/tree/05c9815a04ee07f05b20ed03060db6d18a215025) |
| 42 | [zhaoxuya520/reverse-skill](https://github.com/zhaoxuya520/reverse-skill) | 1237819660 | 45834 | 30 | 89 | yes | [`b972ad0e90f2`](https://github.com/zhaoxuya520/reverse-skill/tree/b972ad0e90f26d8f044828f004da22a4a585da12) |
| 43 | [agno-agi/agno](https://github.com/agno-agi/agno) | 488641606 | 43408 | 7 | 7 | no | [`1999ff790dae`](https://github.com/agno-agi/agno/tree/1999ff790dae5748c7c1674a96d8fba2a2abcf5b) |
| 44 | [wshobson/agents](https://github.com/wshobson/agents) | 1025856648 | 43268 | 30 | 185 | yes | [`e66c24f24d47`](https://github.com/wshobson/agents/tree/e66c24f24d475dff3d34cc3042038b4003ced44e) |
| 45 | [vercel-labs/skills](https://github.com/vercel-labs/skills) | 1134543109 | 42540 | 5 | 5 | no | [`71e158fd4abf`](https://github.com/vercel-labs/skills/tree/71e158fd4abf3aa2f1c9d51d06e83d74a1cfa862) |
| 46 | [github/awesome-copilot](https://github.com/github/awesome-copilot) | 1000362065 | 41876 | 30 | 488 | yes | [`43a11657b19a`](https://github.com/github/awesome-copilot/tree/43a11657b19afaa96568f4736a14f80583b8f583) |
| 47 | [Yeachan-Heo/oh-my-claudecode](https://github.com/Yeachan-Heo/oh-my-claudecode) | 1130809465 | 41230 | 30 | 85 | yes | [`a1ae209c2868`](https://github.com/Yeachan-Heo/oh-my-claudecode/tree/a1ae209c28689111e35f71886a04f4ebf61d3188) |
| 48 | [datalab-to/marker](https://github.com/datalab-to/marker) | 712111618 | 41193 | 2 | 2 | no | [`c4423cee5e8c`](https://github.com/datalab-to/marker/tree/c4423cee5e8c94f804845dff6669d90dc302de36) |
| 49 | [alchaincyf/nuwa-skill](https://github.com/alchaincyf/nuwa-skill) | 1201730379 | 39863 | 16 | 16 | no | [`03081bf8e090`](https://github.com/alchaincyf/nuwa-skill/tree/03081bf8e090319ab871d8289ef09cc12a42a119) |
| 50 | [virgiliojr94/book-to-skill](https://github.com/virgiliojr94/book-to-skill) | 1226123343 | 39806 | 1 | 1 | no | [`7675fe1c59cd`](https://github.com/virgiliojr94/book-to-skill/tree/7675fe1c59cd0999953a0935c5617185370724e9) |
| 51 | [HKUDS/Vibe-Trading](https://github.com/HKUDS/Vibe-Trading) | 1198306812 | 39738 | 30 | 92 | yes | [`bd7b97d2cfba`](https://github.com/HKUDS/Vibe-Trading/tree/bd7b97d2cfba43e4675c153cef7ecc3479b5a79e) |
| 52 | [langfuse/langfuse](https://github.com/langfuse/langfuse) | 642497346 | 38271 | 30 | 37 | yes | [`3f5a1bec99be`](https://github.com/langfuse/langfuse/tree/3f5a1bec99be5aadb5b46d95e91bd380faf77052) |
| 53 | [mukul975/Anthropic-Cybersecurity-Skills](https://github.com/mukul975/Anthropic-Cybersecurity-Skills) | 1166506614 | 37214 | 30 | 818 | yes | [`54a798831d22`](https://github.com/mukul975/Anthropic-Cybersecurity-Skills/tree/54a798831d2266a3ca61ce68a7acb80b81160d57) |
| 54 | [solidjs/solid](https://github.com/solidjs/solid) | 130884470 | 37107 | 4 | 4 | no | [`c6b68980dfd1`](https://github.com/solidjs/solid/tree/c6b68980dfd19825eb7e5a072a4fd91ce436ace1) |
| 55 | [google-research/timesfm](https://github.com/google-research/timesfm) | 793784055 | 36040 | 1 | 1 | no | [`918df02c9d36`](https://github.com/google-research/timesfm/tree/918df02c9d366b2145bc5876135fa2131d3ed2a6) |
| 56 | [elementalsouls/Claude-BugHunter](https://github.com/elementalsouls/Claude-BugHunter) | 1229774092 | 35737 | 30 | 85 | yes | [`3174adf992df`](https://github.com/elementalsouls/Claude-BugHunter/tree/3174adf992df1b790f3551b8a530888e38609a7b) |
| 57 | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | 1112540808 | 35514 | 9 | 9 | no | [`5a37a6329fba`](https://github.com/vercel-labs/agent-skills/tree/5a37a6329fbad3666c3207392a6a7c0110e92efb) |
| 58 | [mksglu/context-mode](https://github.com/mksglu/context-mode) | 1164477708 | 34892 | 13 | 13 | no | [`e2220d17aadc`](https://github.com/mksglu/context-mode/tree/e2220d17aadc0d456b5f7d168256bde83047d9dc) |
| 59 | [davila7/claude-code-templates](https://github.com/davila7/claude-code-templates) | 1013480284 | 34843 | 30 | 933 | yes | [`28ca40e4858b`](https://github.com/davila7/claude-code-templates/tree/28ca40e4858b33fd711d7765e0ea174e3d1e6f7c) |
| 60 | [zarazhangrui/frontend-slides](https://github.com/zarazhangrui/frontend-slides) | 1143767804 | 33895 | 2 | 2 | no | [`9906a34d640d`](https://github.com/zarazhangrui/frontend-slides/tree/9906a34d640d2111f724544cbc50f7f130569ae1) |
| 61 | [topoteretes/cognee](https://github.com/topoteretes/cognee) | 679343504 | 33862 | 26 | 26 | no | [`351fc3274bd7`](https://github.com/topoteretes/cognee/tree/351fc3274bd7697307e5caec3cd487fdcac62329) |
| 62 | [iOfficeAI/OfficeCLI](https://github.com/iOfficeAI/OfficeCLI) | 1182212878 | 33790 | 12 | 12 | no | [`257d8763d4ef`](https://github.com/iOfficeAI/OfficeCLI/tree/257d8763d4ef5d464d998380c044dcf9866b094a) |
| 63 | [binarywang/WxJava](https://github.com/binarywang/WxJava) | 49122742 | 33228 | 5 | 5 | no | [`d9bd1bc13614`](https://github.com/binarywang/WxJava/tree/d9bd1bc136142641d1bdedb91f1e186c974375a9) |
| 64 | [googleworkspace/cli](https://github.com/googleworkspace/cli) | 1171026502 | 32646 | 30 | 95 | yes | [`8e945eed02a8`](https://github.com/googleworkspace/cli/tree/8e945eed02a8230af122ec6247cc218d28c1f1ce) |
| 65 | [browser-use/video-use](https://github.com/browser-use/video-use) | 1208221543 | 31974 | 2 | 2 | no | [`43cfc5668335`](https://github.com/browser-use/video-use/tree/43cfc566833548093455c9d4a46bd69913b7e552) |
| 66 | [jackwener/OpenCLI](https://github.com/jackwener/OpenCLI) | 1181982220 | 31846 | 5 | 5 | no | [`0c4f3daa5c86`](https://github.com/jackwener/OpenCLI/tree/0c4f3daa5c86a0ebb2b15ba16e69694c021ce61c) |
| 67 | [alchaincyf/huashu-design](https://github.com/alchaincyf/huashu-design) | 1215145625 | 31730 | 1 | 1 | no | [`40db3790f842`](https://github.com/alchaincyf/huashu-design/tree/40db3790f842e0cba5898127e7f5b18c558b31aa) |
| 68 | [nanocoai/nanoclaw](https://github.com/nanocoai/nanoclaw) | 1146738089 | 31217 | 30 | 64 | yes | [`7189cc58ef24`](https://github.com/nanocoai/nanoclaw/tree/7189cc58ef24e10c12734b7a466093ebd0bbd22a) |
| 69 | [alirezarezvani/claude-skills](https://github.com/alirezarezvani/claude-skills) | 1079084637 | 30964 | 30 | 502 | yes | [`40b19f35dbeb`](https://github.com/alirezarezvani/claude-skills/tree/40b19f35dbeb989f87fae219f700cbc7af635a61) |
| 70 | [op7418/guizang-ppt-skill](https://github.com/op7418/guizang-ppt-skill) | 1219042200 | 30946 | 1 | 1 | no | [`93d21bf4a73a`](https://github.com/op7418/guizang-ppt-skill/tree/93d21bf4a73a851907a6eb00acbf30618236667a) |
| 71 | [rohitg00/agentmemory](https://github.com/rohitg00/agentmemory) | 1166408297 | 30784 | 17 | 17 | no | [`6108cfbbdd7d`](https://github.com/rohitg00/agentmemory/tree/6108cfbbdd7d980894ea56a07075da5f3ad32c9c) |
| 72 | [wheresryan22/anatomy](https://github.com/wheresryan22/anatomy) | 1410124849 | 30586 | 1 | 1 | no | [`1482e8469b0a`](https://github.com/wheresryan22/anatomy/tree/1482e8469b0a9e0d8cc18ea2740a01423d29ae80) |
| 73 | [sipeed/picoclaw](https://github.com/sipeed/picoclaw) | 1149707767 | 30186 | 8 | 8 | no | [`bbf6893ca7af`](https://github.com/sipeed/picoclaw/tree/bbf6893ca7afad27f1d00a0f5a45982a549c6ed6) |
| 74 | [guillaumemeyer/watermarks-remover](https://github.com/guillaumemeyer/watermarks-remover) | 1331135699 | 29785 | 2 | 2 | no | [`c88e396a49cc`](https://github.com/guillaumemeyer/watermarks-remover/tree/c88e396a49cc95633d8c88fc94552fbb31237653) |
| 75 | [yamadashy/repomix](https://github.com/yamadashy/repomix) | 828119367 | 29653 | 6 | 6 | no | [`597d8773d6e8`](https://github.com/yamadashy/repomix/tree/597d8773d6e8dd21203df1da02b9f17b957a4dd9) |
| 76 | [openai/skills](https://github.com/openai/skills) | 1103643573 | 29347 | 30 | 44 | yes | [`49f948faa925`](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431) |
| 77 | [yikart/AiToEarn](https://github.com/yikart/AiToEarn) | 937970237 | 29086 | 30 | 144 | yes | [`5c3275874684`](https://github.com/yikart/AiToEarn/tree/5c327587468445ce7dfb9364212a5402a166f50d) |
| 78 | anonymized/repo-1 | 0 | 29000 | 30 | 34 | yes | `000000000000` |
| 79 | [phuryn/pm-skills](https://github.com/phuryn/pm-skills) | 1170266927 | 28560 | 30 | 72 | yes | [`9af7bfd0bc47`](https://github.com/phuryn/pm-skills/tree/9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef) |
| 80 | [OthmanAdi/planning-with-files](https://github.com/OthmanAdi/planning-with-files) | 1127110039 | 28386 | 18 | 18 | no | [`33994b7ba5cb`](https://github.com/OthmanAdi/planning-with-files/tree/33994b7ba5cbf4cd6c8c2dd5ef8d5b6c78846793) |
| 81 | [JimLiu/baoyu-skills](https://github.com/JimLiu/baoyu-skills) | 1133207146 | 28252 | 23 | 23 | no | [`bf1ff076e25f`](https://github.com/JimLiu/baoyu-skills/tree/bf1ff076e25f8da4a339eb1c8cf03361fea5ea4c) |
| 82 | [titanwings/distilly](https://github.com/titanwings/distilly) | 1195828337 | 27035 | 1 | 1 | no | [`0afc45c29c36`](https://github.com/titanwings/distilly/tree/0afc45c29c360ba7bc8260f1bb0bf34e9155f4fa) |
| 83 | [citrolabs/ego-lite](https://github.com/citrolabs/ego-lite) | 1212503250 | 26451 | 4 | 4 | no | [`1d6c2e61c99f`](https://github.com/citrolabs/ego-lite/tree/1d6c2e61c99f445f97c5ab1e91b47ee86f207ff9) |
| 84 | [EveryInc/compound-engineering-plugin](https://github.com/EveryInc/compound-engineering-plugin) | 1073224021 | 26348 | 30 | 47 | yes | [`fc5b828b43fb`](https://github.com/EveryInc/compound-engineering-plugin/tree/fc5b828b43fbed47dc05e07dd9d1967b0b1bce13) |
| 85 | [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | 1389011744 | 26169 | 2 | 2 | no | [`439b98af08b0`](https://github.com/lemomo-ai/lemo-opuscar/tree/439b98af08b04400f8fd8a8dd19cd773c0c96532) |
| 86 | [pascalorg/editor](https://github.com/pascalorg/editor) | 1077819522 | 26027 | 5 | 5 | no | [`470a48576c60`](https://github.com/pascalorg/editor/tree/470a48576c6006fd3f7462cafe589627df9837a7) |
| 87 | [kataras/iris](https://github.com/kataras/iris) | 50709152 | 25545 | 1 | 1 | no | [`08666267f7f2`](https://github.com/kataras/iris/tree/08666267f7f2f0db48046b127e6fdb41a1002c6c) |
| 88 | [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) | 1368596582 | 25419 | 9 | 9 | no | [`d35a61db814c`](https://github.com/google/elephant-goldfish-model/tree/d35a61db814c81aa8714aee0087464867e1b9981) |
| 89 | [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | 1305663861 | 25277 | 1 | 1 | no | [`4f563b92a0fa`](https://github.com/Vincentwei1021/video-shotcraft/tree/4f563b92a0faa6d401ed67249c369609cc304c60) |
| 90 | [op7418/Humanizer-zh](https://github.com/op7418/Humanizer-zh) | 1137212306 | 24449 | 1 | 1 | no | [`f4518a8eab97`](https://github.com/op7418/Humanizer-zh/tree/f4518a8eab97b8bfebc66a89d34320a89bef6930) |
| 91 | [latent-spaces/brag](https://github.com/latent-spaces/brag) | 1271560627 | 23517 | 2 | 2 | no | [`06379432a924`](https://github.com/latent-spaces/brag/tree/06379432a9243c951dfcc051153be18d2d261044) |
| 92 | [HKUDS/AI-Trader](https://github.com/HKUDS/AI-Trader) | 1081891045 | 23492 | 6 | 6 | no | [`d03ff6c056b3`](https://github.com/HKUDS/AI-Trader/tree/d03ff6c056b32ced735adf7c19ed8175adb1c8df) |
| 93 | [2025Emma/vibe-coding-cn](https://github.com/2025Emma/vibe-coding-cn) | 1117874367 | 23248 | 30 | 30 | no | [`9b42dd10ddf3`](https://github.com/2025Emma/vibe-coding-cn/tree/9b42dd10ddf3fff58f8c7a4d347175db107d7bf9) |
| 94 | [bradautomates/claude-video](https://github.com/bradautomates/claude-video) | 1219644159 | 22907 | 1 | 1 | no | [`03ceb42f7fa2`](https://github.com/bradautomates/claude-video/tree/03ceb42f7fa2c4439aca01752118044baabffb8f) |
| 95 | [KKKKhazix/khazix-skills](https://github.com/KKKKhazix/khazix-skills) | 1202599845 | 22822 | 6 | 6 | no | [`76fc0f8e8245`](https://github.com/KKKKhazix/khazix-skills/tree/76fc0f8e8245b40a809d8eed89b27f04cbcf81bb) |
| 96 | [cursor/plugins](https://github.com/cursor/plugins) | 1140229822 | 22029 | 30 | 185 | yes | [`ab87fbc2134c`](https://github.com/cursor/plugins/tree/ab87fbc2134ca71833bfb23e44ac4cb398960053) |
| 97 | [eclipse-theia/theia](https://github.com/eclipse-theia/theia) | 83050680 | 21806 | 2 | 2 | no | [`8a9ee7fc739a`](https://github.com/eclipse-theia/theia/tree/8a9ee7fc739ad8a7e0d7c02d09ff843e1c87ba0b) |
| 98 | [datalab-to/surya](https://github.com/datalab-to/surya) | 741297064 | 21658 | 1 | 1 | no | [`33b04320a814`](https://github.com/datalab-to/surya/tree/33b04320a8148f1846313d72d008ff0aee7cabbe) |
| 99 | [jlcodes99/cockpit-tools](https://github.com/jlcodes99/cockpit-tools) | 1135492298 | 21042 | 1 | 1 | no | [`90423caf1a1a`](https://github.com/jlcodes99/cockpit-tools/tree/90423caf1a1a86ecb11c56689a0eb0c223b5f885) |
| 100 | [voyager-crew/voyager](https://github.com/voyager-crew/voyager) | 1069943001 | 20853 | 8 | 8 | no | [`38cb9ceb477c`](https://github.com/voyager-crew/voyager/tree/38cb9ceb477c408aca7f3c257eeab9a1cc2e14eb) |
