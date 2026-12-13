# 2026-12-06 — Public Agent Skills scan (mago-ski 0.5.1)

## Question

How do public Agent Skills look to `mago-ski check`? Specifically: how many declare USF `permissions`, do those declarations pass, can the drafts mago-ski generates for undeclared Skills be pasted as is, and how often do Skills contain scripts or reference external hosts?

## Setup

- **Scanner:** `@mago-foundation/mago-ski@0.5.1`
- **Host:** Linux 5.15.167.4-microsoft-standard-WSL2 (x64), Node v26.13.0, git 2.43.0 (see `env.json`; the hostname is redacted)
- **Scan window (UTC):** 2026-12-06T13:42:54Z to 2026-12-06T14:51:55Z, one run
- **Corpus:** 100 public, non-fork repositories found through curated lists, GitHub repository search and GitHub code search for `SKILL.md`. Stars range from 20,853 to 491,013 (median 39,772).
- **Cloning:** shallow blobless clones with hooks, submodules and symlinks disabled. No repository code was run.
- **Cap:** at most 30 Skills per repository, chosen deterministically by `sha256(repo_id:skill_path)`. 28 repositories hit the cap.
- **Size:** 1,368 Skills scanned, 1,330 unique tree digests. Headline figures use the unique digests.

## Result (unique digests, n = 1,330)

- **USF declared:** 10 (0.75%). All 10 fail with `permissions must be a block of keys`, and all come from one repository (shown as `anonymized/repo-1`), which uses a non-USF `permissions:` shape. Valid USF adoption in this sample is 0.
- **Undeclared drafts:** of 1,320 undeclared Skills, 1,285 (97.35%) have a paste-ready draft (no blockers) and 35 are blocked. 14 of the blocked ones are repository-root Skills whose `.git/` sits at the Skill root.
- **Scripts or shell code:** 660 (49.62%)
- **External HTTP(S) hosts:** 781 (58.72%)
- **Scanner errors (exit 2):** 0. No parse errors, digest errors or digest mismatches.

Full tables are in `summary_cleaner.md` (preferred) and `summary.md` (raw).

## Files

| File | Contents |
| --- | --- |
| `summary.md`, `summary.json` | Raw aggregate report |
| `summary_cleaner.md`, `summary_cleaner.json` | Cleaned report: notes the repo-1 shape, improves the binaries table and the live-hosts split. The raw files are left unchanged. |
| `results.jsonl`, `results_cleaner.jsonl` | One `mago-ski check` result per scanned Skill (1,368 lines), raw and cleaned |
| `repositories.json`, `repositories.csv` | The 100 scanned repositories with pinned commits |
| `candidates.jsonl`, `corpus.jsonl`, `skipped-repos.jsonl` | Discovery candidates, the selected corpus, and skipped repositories |
| `qa-sample.json` | 30 randomly sampled unique-digest Skills (seed `mago-skill-scan-2026-12`) for manual review |
| `skills-archive-manifest.jsonl` | Index of the archived Skill trees (repo, commit, path, expected and archived digest) |
| `env.json` | Tool versions, host, scan window and config |
| `scripts/` | `init-env`, `discover`, `scan`, `aggregate`, `archive-skills`, `rescan-archive` (Node `.mjs`) |

Paths in the results and scripts are relative to the scan's working folder; machine-specific prefixes were removed before publication.

## Anonymization

One scanned repository is shown as `anonymized/repo-1`. Its name, GitHub repository id, pinned commit (shown as zeros) and the paths of its 30 Skills (shown as `skill-01` to `skill-30`) were replaced in every file. Its star count is rounded to the nearest thousand and its repository size is left out. Its Skill counts and tree digests are unchanged, so totals and digests still add up.

Three repositories that were discovery candidates but were not scanned are shown in `candidates.jsonl` as `anonymized/candidate-1` to `anonymized/candidate-3`, with their ids and clone URLs removed. No other repository was changed.

## Archive (not published)

`skills-archive.tar.gz` (494 MB) holds the archived Skill trees listed in `skills-archive-manifest.jsonl`. It contains third-party files and is not published. Its checksum is given so the manifest can be tied to it.

- sha256: `fbd481296d755587582ea6ae1280ddf6cda7aef5795b2a2ffe69ae5968a124cf`

## Limits

- These figures are structural observations from `mago-ski check` 0.5.1. They do not judge whether any Skill is safe or malicious.
- Repositories are named as they were on the public commits pinned in `repositories.json`. Being listed here, or having scripts, external hosts or a blocked draft, is not a finding against a repository. Host lists include test and example addresses (such as `evil.example`) taken from the Skills' own files, and Skills on security topics are listed by their own names.
- If you maintain a listed repository and want it shown anonymized, open an issue in this repository.
- The sample favors popular repositories: GitHub search ranks higher-starred and recently indexed repositories first, and the per-repository cap under-represents large monorepos.
- This was a single run on one host, on the commits pinned in `repositories.json`.
