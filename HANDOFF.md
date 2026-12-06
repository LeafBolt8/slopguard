# Wonder Guard — Handoff

Read `ARCHITECTHANDOFF.md` first. It holds the locked 26-pass roadmap, invariants, token contract,
contracts and route map. `THREAT_MODEL.md` states what the product does and does not defend against.
This file holds the operating rules for whoever picks up the terminal next, plus the active pass window.

Roles: Xavi (Lead Software Architect) issues 4-section specs. Iniesta / Freebuff (Windows 11 Terminal
Executor) runs commands, gates, UI audits where required, and document updates.

Passes 0–6.3 are archived verbatim in `PASS_ARCHIVE.md`. The active window keeps Pass 6.4, Pass 6.5 and
Pass 7 only; when Pass 8a completes, Pass 6.4 moves to the archive.

---

## 1. Environment and Local Storage Rules

| Item | Value |
| --- | --- |
| Repository root | `C:\Projects\wonderguard` — work only inside this path |
| Shell | Git Bash on Windows 11 (POSIX syntax: `ls`, `mv`, `rm`, `cp`; forward-slash paths) |
| Package manager | `npm` only. Do not create `pnpm-lock.yaml`, `yarn.lock` or `bun.lockb` |
| Node.js | `v24.22.0` |
| npm | `11.19.1` |
| Git | `2.56.0.windows.2` |
| PowerShell | `5.1.26100.9818`, invoked as `powershell.exe -NoProfile -Command` |
| C# compiler | `csc.exe` v4.0.30319, `-langversion:5` (C# 5 only) |
| Telemetry | `$env:DISABLE_TELEMETRY = "1"` on every `npx skills` invocation |
| Machine-wide state | `%LOCALAPPDATA%\WonderGuard\` — `findings.jsonl`, `runtime-state.json`, `install-manifest.json`, `baselines\` |
| Per-repo `slop` state | `<repo>\.wonderguard\` (legacy `<repo>\.slopguard\audit.json` read once and migrated copy-verify) |
| Benchmark report | `.slopguard/benchmark-report.json` (Module 1, unchanged) |
| Skills | `.agents/skills/` is canonical (79 folders); `.claude/skills/` is the installer's mirror |
| Line endings | LF enforced by `.gitattributes`; `core.autocrlf=false`, `core.eol=lf` |

Local storage rules:
1. Runtime state is never committed. `.gitignore` covers `node_modules/`, `.next/`, `.slopguard/`,
   `.wonderguard/`, `.env*` (allowlisting `.env.example`/`.sample`/`.template`), `.tmp-*`,
   `playwright-report/`, `test-results/`.
2. Exactly one writer per store. Findings append to JSONL with `O_APPEND`; snapshots are replaced by
   atomic rename. Never rewrite a store in place.
3. Writes retry on Windows `EPERM`/`EBUSY` with a bounded linear backoff, then re-throw rather than
   swallow.
4. A partial trailing line in `findings.jsonl` means an interrupted append; discard it on load.
5. Record caps are named exported constants, never inline literals.
6. No cloud database, no hosted auth, no account, no telemetry from the product itself.

## 2. Windows Hygiene Rules

1. Bind every dev server and dashboard to `127.0.0.1`. Never `0.0.0.0` — it prompts Windows Defender
   Firewall and exposes the local dashboard to the LAN.
2. Every path under `/public/**` is strictly lowercase and referenced with exact case.
3. Do not depend on symlinks. Install skills and packages with `--copy` / normal npm install.
4. All `git` subprocess calls use argument arrays: `execFileSync("git", [...], { shell: false })`.
5. Path checks resolve with `node:path` and reject anything outside the resolved root plus a separator;
   block `..`, absolute escapes, UNC paths and reserved device names.
6. Any regex scanning untrusted content respects `MAX_SCAN_LINE_LENGTH = 4096`.
7. Do not drive the user's real mouse, keyboard or screen. UI audits use the automated browser.
8. Clean up: no stray `.tmp-*` files, no orphaned dev servers. Report `http=000` after confirmed
   teardown, never as a success signal.
9. C# sources are C# 5: no `async`/`await`, no string interpolation, no `?.`, no expression-bodied
   members, no `nameof`, no NuGet dependency.

## 3. Verified Skill Usage Matrix

Source of truth: `ls -1 .agents/skills` executed on 2026-12-06 after the Pass 7 delta install. **79
folders.** This table is identical to `ARCHITECTHANDOFF.md` Section A.4.

| Skill folder | Applies to |
| --- | --- |
| agent-security-audit | 8a, 22 |
| ask-matt | 7 |
| audit-ai-design-slop | 9, 12, 15, 18, 21 |
| brainstorming | 7, 9 |
| chief-of-staff | 7–23 |
| claude-handoff | 7 |
| code-review | 8a–23 |
| code-review-security | 8a, 8c, 12, 15, 18, 21 |
| codebase-design | 8a |
| diagnosing-bugs | 8a–23 |
| diagnosing-superpowers | 7, 23 |
| differential-review | 8a–23 |
| dispatching-parallel-agents | 8a–23 |
| domain-modeling | 8a |
| executing-plans | 8a–23 |
| finishing-a-development-branch | 23 |
| fp-check | 8a, 12, 15, 18, 21 |
| frontend-design | 9–21 |
| git-guardrails-claude-code | 8b, 8c |
| grill-me | 7 |
| grill-with-docs | 7, 8a |
| grilling | 7 |
| handoff | 7–23 |
| humanizer | 23 |
| implement | 8a–23 |
| implement-spec | 8a–23 |
| improve-codebase-architecture | 8a, 9 |
| loop-me | 7 |
| migrate-to-shoehorn | 8b |
| no-ai-design-slop | 9–21 |
| nodejs-cli-best-practices | 8a, 8b, 10–21 |
| playwright-best-practices | 9–23 |
| playwright-cli | 9–23 |
| pr | 23 |
| property-based-testing | 8a, 10–21, 23 |
| prototype | 8a, 9 |
| receiving-code-review | 8a–23 |
| requesting-code-review | 8a–23 |
| research | 7–9 |
| retro | 23 |
| scaffold-exercises | not scheduled |
| secrets-detection-patterns | 8a, 8b, 10–12 |
| security-best-practices | 7–23 |
| security-review | 8a–23 |
| security-threat-model | 7, 8a, 22 |
| setup-matt-pocock-skills | 7 |
| setup-pre-commit | 8b |
| setup-ts-deep-modules | 8a |
| sharp-edges | 8a, 8c, 12, 15, 18 |
| skill-scanner | 7, 8b, 22 |
| software-factory | 7 |
| stride-analysis-patterns | 7, 8a, 22 |
| subagent-driven-development | 8a–23 |
| supply-chain-risk-auditor | 8b, 23 |
| systematic-debugging | 8a–23 |
| tdd | 8a–23 |
| teach | 23 |
| test-driven-development | 8a–23 |
| to-questionnaire | 7 |
| to-spec | 7, 8a |
| to-tickets | 7, 8a |
| triage | 7 |
| using-git-worktrees | 8a |
| using-superpowers | 7–23 |
| variant-analysis | 8a, 8c, 22 |
| vercel-composition-patterns | 9 |
| vercel-react-best-practices | 9–21 |
| verification-before-completion | 7–23 |
| wait-what | 7–23 |
| wayfinder | 7 |
| web-design-guidelines | 9–21 |
| webapp-testing | 9–23 |
| wizard | 7, 8b |
| writing-beats | 23 |
| writing-for-agents | 7, 8b, 22, 23 |
| writing-fragments | 23 |
| writing-plans | 7, 8a |
| writing-shape | 23 |
| writing-skills | 8b, 22 |

Rules: the first line of every executor prompt is `Load skills: <folders>` using only names above;
never invent a folder name; a name absent from this table does not exist in this repo.
`scaffold-exercises` is retained and deliberately unscheduled.

## 4. Sequential Dev Port Table

One port per pass, never concurrently. Each is opened only if the pass has an HTTP surface, and every
pass ends with a teardown check. `http=000` means the port is closed and teardown is confirmed.

| Pass | URL | Purpose |
| --- | --- | --- |
| 0–5 | `3001`–`3005` | Module 1 scaffold, scanner, gatekeeper, dashboard, benchmark |
| 6, 6.1, 6.2, 6.3 | `3006`–`3009` | 1-click onboarding, plain-English steps, cap fixes, auto-guard |
| 6.4 | `3010` | Project Status tab and plain-English revamp |
| 6.5 | `3011` | `/status` shell-guard state sync |
| 7 | `3012` | Re-baseline delta (docs and skills only; no server started) |
| 7.5 | `3013` | Read-only Windows 11 environment spike |
| 8a | `3014` | Core contracts and security kernels |
| 8b | `3015` | Unified `wonderguard` CLI, migration, `doctor`, manifest |
| 8c | `3016` | `WonderGuard.exe` launcher and `wg-helper.exe` |
| 9 | `3017` | Zero-jargon command centre |
| 10, 11, 12 | `3018`, `3019`, `3020` | `clip` — Copy & Paste: engine, UI, E2E |
| 13, 14, 15 | `3021`, `3022`, `3023` | `host` — PC & Startup: engine, UI, E2E |
| 16, 17, 18 | `3024`, `3025`, `3026` | `drop` — Downloads & Files: engine, UI, E2E |
| 19, 20, 21 | `3027`, `3028`, `3029` | `mail` — Email Checker: engine, UI, E2E |
| 22 | `3030` | Correlation, agent-config auditor, hygiene tile, `demo` |
| 23 | `3031` | CI, module-boundary gate, fuzzing, SBOM, README |

## 5. 2-Strike Rule

If any command or verification gate fails twice in a row, halt immediately. Report:
1. The exact command, unwrapped and unmodified.
2. The exit code.
3. Raw `stderr` and `stdout` verbatim.
4. Every file touched on disk during the attempt.

Then wait for Xavi. No third attempt and no improvised workaround. Changing flags or retrying with a
different approach is a new attempt, and the halt still stands until Xavi rules on it.

## 6. Historical Passes 0–6.3

The full execution logs, deliverables, dates, commit SHAs and verbatim gate output for Passes 0 through
6.3 now live in `PASS_ARCHIVE.md`, moved there in Pass 7 without editing a line. Read it when you need
to know why a Module 1 contract exists, which hardening fix came from which failure, or what a gate
printed on the day.

## 7. Pass 6.4 Execution Log — Project Status Tab & Plain-English Telemetry

Objective: one place that answers "do I need to run Protect My Project again?", in everyday words, plus a
sweep of the four existing tabs so jargon no longer leads.

Delivered:
- `src/lib/project/project-status.ts`: `getProjectsProtectionStatus({ baseParentDir, centralRoot, homeDir,
  psProfilePaths })`, returning `hookStatus`, `hasAgentGuard`, `lastScanAt`, `lastScanSummary`,
  `packageJsonChangedSinceScan`, `protectionLevel`, `statusHeadline` and `rerunAdvice`.
- `src/lib/dashboard/plain-english.ts`: client-safe `formatProjectScanTime` (UTC) and `describeProjectScan`.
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

## 8. Pass 6.5 Execution Log — `/status` Shell-Guard State Sync

Objective: stop the terminal card contradicting itself after its own button was pressed (`GIT BASH` and
`POWERSHELL` reading `Off` beside "terminal protection is on" and a **Refresh Terminal Auto-Guard**
button, until a manual reload).

Root cause, two defects at one boundary:
1. `installShellNpmGuard` returns `bashInstalled` / `powershellProfiles`; the API forwarded that body
   unchanged, while the panel reads `gitBashConfigured` / `powerShellConfigured` → `undefined` → `Off`.
2. `ProjectStatusView` seeded `useState(status.shellGuard)` once, so `router.refresh()` never updated it.

Delivered:
- `toSystemTerminalGuardStatus` in `project-status.ts` — the single canonical mapper, shared by the
  status read and the API.
- `handleProjectShellGuard` maps both branches; `writtenPaths` and `bashInstalled` no longer reach the UI.
- `sameGuardStatus` + render-phase adoption of refreshed props in `ProjectStatusView`.
- `DEFAULT_UI_PORT` `3011`.
- Red-first `tests/unit/project-status-guard-sync.test.ts` (3 cases) and `tests/e2e/status-guard.spec.ts`
  (mocked route, real click, asserts both labels stay `On` and the page did not reload).

Gate evidence:

```text
npx vitest run       → 208 passed (15 files)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0 (ƒ /api/project/shell-guard, ƒ /api/project/status, ƒ /status)
npx playwright test  → 42 passed (18.2s) on http://127.0.0.1:3011
  ok 21 [desktop] › refreshing the terminal auto-guard keeps Git Bash and PowerShell On
  ok 42 [mobile]  › refreshing the terminal auto-guard keeps Git Bash and PowerShell On
ZERO_INLINE_HEX_CONFIRMED · PUBLIC_LOWERCASE_CONFIRMED
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3011            → http=000
```

Not verified: the click was exercised only against a mocked `/api/project/shell-guard`, so no real
`~/.bashrc` or PowerShell profile was written by the test.

## 9. Pass 7 Execution Log — Re-Baseline Delta

Objective: make the documentation describe the product that now exists (five modules, one honest UI,
native launchers), state the threat model's limits without flinching, rotate the historical logs out of
the active window, and put the skills tree under a reproducible hash manifest. Application code, tests,
`package.json`, `next.config.*`, `playwright.config.ts` and `benchmarks/baseline.json` were not touched.

Pre-flight: `pwd` = `/c/Projects/wonderguard`; `main` at `7cb30cf`; `git status --short` empty;
`core.autocrlf=false`; `core.eol=lf`; `3001`–`3012` all `http=000`; no `.tmp-*`.

Delivered:
- `PRD.md` v2.0 — Wonder Guard definition, five modules and their plain names, the mandatory
  zero-jargon standard with the six primary screens and five truthful status words, split storage,
  `doctor` / `install-manifest.json` / `uninstall --dry-run`, C# 5 launchers, `<nav>` + left rail.
- `ARCHITECTHANDOFF.md` — new root and product name, the 26-pass roadmap in A.2, 79-folder SHA-256
  manifest and audit in A.3, matrix in A.4, contracts (`GuardModuleId`, `ModuleOperationalState`,
  `Finding`, `Incident`, `InstallManifest`, `RuntimeStateFile`), split-store rules, CLI exit codes
  `0/1/2/3`, route map, `src/proxy.ts` session-cookie + `Host`/`Origin` guard, C# 5 rules.
- `THREAT_MODEL.md` v1.0 — seven trust boundaries, per-module in-scope threats, explicit out-of-scope
  disclosure (same-privilege malware, kernel rootkits, external MITM, device-code phishing with no URL
  artefact), self-protection controls, residual risk register.
- `PASS_ARCHIVE.md` — Passes 0–6.3 logs and gate output moved verbatim.
- `STATUS.md` — active window reduced to Passes 6.4, 6.5 and 7, roadmap through Pass 23, port table
  through `3031`, Pass 7 gate evidence.
- `HANDOFF.md` — this file: updated environment, single-writer and C# 5 rules, 79-skill matrix, port
  table to `3031`, archive pointer, active logs.

Skills: `npx --yes skills add trailofbits/skills -y --copy -s fp-check static-analysis
supply-chain-risk-auditor variant-analysis` installed `fp-check`, `supply-chain-risk-auditor` and
`variant-analysis` into both trees (79 folders each, identical hashes). `static-analysis` is not a skill
folder upstream; stdout recorded `Selected 3 skills: variant-analysis, supply-chain-risk-auditor,
fp-check`.

Audit result: 515 files per tree, 0 symlinks, mirror identical, 27 executable scripts in
`.agents/skills`, **0** hidden/bidi/tag characters in executable code, and **8** hits (4 unique sites) in
reference Markdown — the family emoji in `sharp-edges/references/lang-swift.md:96` and the documented
zero-width-space example in `skill-scanner/references/prompt-injection-patterns.md:72`. Both are
documentation, recorded rather than "cleaned", because rewriting a security reference to satisfy a
scanner would be the wrong fix.

Gate evidence:

```text
ls -1 .agents/skills | sort   → 79 folders, sorted (see STATUS.md §4)
ls -1 .agents/skills | wc -l  → 79
.claude mirror                → 79 / 79, MIRROR_IDENTICAL=YES
skill unicode audit           → 0 in executable scripts; 8 hits / 4 unique in reference docs
grep -nE "^## Section [A-Z]" ARCHITECTHANDOFF.md
                              → Section A–G present
unfinished-work marker sweep  → ZERO_PLACEHOLDERS_CONFIRMED
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3012                     → http=000
npx vitest run                → 208 passed (15 files)
```

Final Git state: Pass 7 committed on `main` on top of `7cb30cf`; `git status --short` empty. The Pass 7
SHA is read from `git log` rather than written here, because an amend rewrites its own hash.

Observations worth carrying into Pass 7.5 and 8a:
1. A documentation pass still needs its own pre-flight. The working tree was clean, but `skills-lock.json`
   changed on the delta install, which is expected and belongs in the Pass 7 commit.
2. A skills install can silently select fewer names than requested. Read the installer's "Selected N
   skills" line and verify the folders on disk; never assume the flag was honoured.
3. A hidden-character audit must separate executable code from a security reference that quotes an
   attack. Report both, and keep the raw per-skill hashes so the exception cannot silently grow.
4. `ARCHITECTHANDOFF.md` is now the only place the roadmap is defined; `STATUS.md` and `HANDOFF.md`
   mirror it. If a later pass changes a port, all three change in the same commit.
