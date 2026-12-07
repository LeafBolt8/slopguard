# Wonder Guard — Handoff

Read `ARCHITECTHANDOFF.md` first. It holds the locked 26-pass roadmap, invariants, token contract,
contracts and route map. `THREAT_MODEL.md` states what the product does and does not defend against.
This file holds the operating rules for whoever picks up the terminal next, plus the active pass window.

Roles: Xavi (Lead Software Architect) issues 4-section specs. Iniesta / Freebuff (Windows 11 Terminal
Executor) runs commands, gates, UI audits where required, and document updates.

Passes 0–6.3 are archived verbatim in `PASS_ARCHIVE.md`, and Pass 6.4 joined them when Pass 8b landed.
The active window keeps Passes 8a, 8b, 8c, 9 and 10. Pass 10 is `COMPLETE` and **Pass 11
(`127.0.0.1:3019` — Module 2 `clip` Copy & Paste zero-jargon UI) is the next `LOCKED` pass**.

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
| PowerShell | `5.1.26100.9818`, invoked as `powershell.exe -NoProfile -Command`; cold start ≈ `1004 ms` median (`-NoProfile`, measured Pass 7.5) |
| C# compiler | `csc.exe` v4.0.30319 (FileVersion `14.8.10001.0`), `-langversion:5` (C# 5 only; the compiler lists `ISO-1, ISO-2, 3, 4, 5 or Default`) |
| .NET SDK | **none.** `dotnet.exe` exists, `dotnet --version` reports no SDKs. Never depend on `dotnet build` |
| `node.exe` | `C:\Program Files\nodejs\node.exe`, `v24.22.0` — spawn by absolute path, never via a shell |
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
10. **Mandatory auto-push after a verified pass commit.** Once every gate for a pass is green and the
    commit exists on `main`, run `git push origin main`, then `git push origin --tags` if unpushed tags
    exist, and paste the verbatim push output plus `git status --short --branch` showing
    `Your branch is up to date with 'origin/main'`. Never push when a gate failed, when a gate result is
    missing, or when a 2-Strike halt is in force. Push `main` and tags only: no force-push, no branch
    deletion, no remote change, and on a non-fast-forward rejection stop and report verbatim. A pass left
    ahead of `origin/main` is not handable.
11. Never write to the user's real `$PROFILE`. Pass 7.5 measured both user profiles inside
    `OneDrive\Documents\WindowsPowerShell`, and neither exists yet; any profile test uses an injected
    `mkdtemp` home.
12. Any test that touches the store sets `WONDERGUARD_HOME` to a fresh `mkdtemp` directory in
    `beforeEach` and removes it in `afterEach`. The real `%LOCALAPPDATA%\WonderGuard\` is never written by
    a test, and `getWonderGuardHomeDir()` honours the override before anything else.
13. **Mandatory `README.md` sync before every commit and push.** Every verified pass from 8b through 23
    updates `README.md` first — the commands that actually work, the shields that actually shipped, and
    the measured pass and test counts — then commits it with the pass and pushes `main`. A README that
    describes an older build is a failed gate, not stale documentation.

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

## 7. Pass 6.5 Execution Log — `/status` Shell-Guard State Sync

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

## 8. Pass 7 Execution Log — Re-Baseline Delta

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

## 9. Pass 7.5 Execution Log — Read-Only Windows 11 Environment Spike

Objective: replace assumptions about the host with measurements, because Pass 8b (`doctor`, profile
checks) and Pass 8c (`csc.exe` build flags, direct `node.exe` spawn) both depend on facts no document
held. Read-only by construction: no `package.json`, `src/`, `tests/`, config, `benchmarks/baseline.json`
or `README.md` edit; no `$PROFILE` write, no registry write, no Git hook, no Defender exclusion, nothing
written to `%LOCALAPPDATA%\WonderGuard\`.

Pre-flight: `pwd` = `/c/Projects/wonderguard`; `main` at `0138ab2`, ahead of `origin/main` by one;
`git status --short` empty; `core.autocrlf=false`; `core.eol=lf`; `3001`–`3013` all `http=000`; no
`.tmp-*`. Host: Microsoft Windows 11 Pro `10.0.26300.0`.

Method: one `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File` script. Every
generated artifact (probe source, `wg_probe.exe`, compiler transcripts, profile dump) was written inside
a GUID-named folder under `[System.IO.Path]::GetTempPath()` and removed in a `finally` block.

Measured, in full in `ARCHITECTHANDOFF.md` Section H:

- `csc.exe` exists at `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`, FileVersion
  `14.8.10001.0`; `/langversion:?` answers `must be ISO-1, ISO-2, 3, 4, 5 or Default`, so C# 5 is the
  in-box ceiling rather than a convention.
- A C# 5 `winexe` compiled with `/nologo /target:winexe /warnaserror /langversion:5` in `1018 ms`,
  exit `0`, no diagnostics, `3584` bytes.
- Smart App Control is **Off**: `VerifiedAndReputablePolicyState=0` (`SAC_PreviousState=1`). Defender is
  fully on: real-time `True`, behaviour monitor `True`, antivirus `True`, engine `1.1.26100.4`,
  signatures `1.463.624.0`. `TamperProtection` is absent on this build; `IsTamperProtected=True`.
- Defender did not touch the compiled binary: SHA-256
  `5C930741080871D18FBDEE5D505AF414EE200100926B163C6E171DF835981D56` before and after, run exit `0`
  inside the 5 s budget, file still present after 1.5 s.
- PowerShell cold start, five samples: `1010, 1004, 1004, 1003, 1003` ms — min `1003`, median `1004`,
  max `1010`.
- `$PROFILE.CurrentUserCurrentHost` and `.CurrentUserAllHosts` both resolve under
  `C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\` and neither file exists. Both `AllUsers`
  profiles are under `C:\Windows\System32\WindowsPowerShell\v1.0\` and also absent. `pwsh` is not
  installed.
- Execution policy: `CurrentUser RemoteSigned`; `LocalMachine`, `MachinePolicy` and `UserPolicy`
  `Undefined`. The `Process Bypass` row in the probe output is the probe's own `-ExecutionPolicy Bypass`
  invocation, not the machine's policy.
- `node.exe` resolves to `C:\Program Files\nodejs\node.exe`, `v24.22.0`. `dotnet.exe` exists but has
  **no SDK** (`dotnet --version` → `No .NET SDKs were found`).

Consequences written into `ARCHITECTHANDOFF.md` H.2: `doctor` must resolve the OneDrive-redirected
profile at runtime and treat a missing profile as creatable and reversible; the npm guard must not spend
a second per shell start on a PowerShell round trip; the launcher spawns `node.exe` by absolute path with
no shell; the C# build uses the in-box compiler with `/langversion:5` and `/warnaserror`; SAC enforcement
is **not** verified and Pass 8c must handle a blocked launch in plain English instead of claiming support.

Gate evidence:

```text
PROBE_TEMP_CLEANED=YES
NO_PROBE_TEMP_DIR_REMAINS
grep -nE "^## Section [A-Z]" ARCHITECTHANDOFF.md → Sections A–H present
unfinished-work marker sweep             → ZERO_PLACEHOLDERS_CONFIRMED
find . -maxdepth 3 -name ".tmp-*"        → no output
3001–3013                                → http=000
git diff --stat 0138ab2 -- package.json src tests playwright.config.ts next.config.ts benchmarks/baseline.json
                                          → no output
npx vitest run                           → 208 passed (15 files), exit 0
```

Final Git state: Pass 7.5 committed on `main` on top of `0138ab2`; `git status --short` empty; `main`
pushed to `origin/main` together with the previously unpushed Pass 7 commit, and
`git status --short --branch` reports `Your branch is up to date with 'origin/main'`.

Observations worth carrying into Pass 8a and 8b:
1. A probe that reports a measurement is not automatically reporting a meaning. `Process Bypass` and an
   empty `TamperProtection` both looked like findings until they were explained; both were re-queried
   before being written down.
2. Read-only is a property of the whole script, not of the commands in it. The compile step wrote five
   files, all of them inside the temp folder, and the cleanup assertion (`PROBE_TEMP_CLEANED=YES` plus a
   `$TEMP` listing) is what makes the claim checkable.
3. A `RemoteSigned` user policy plus `OneDrive`-hosted profile paths is the normal Windows 11 home
   configuration, not an edge case. Pass 8b's `doctor` treats it as the default case.

## 10. Pass 8a Execution Log — Core Contracts & Security Kernels

Objective: one shared foundation under `src/lib/core/` — contracts, SARIF, the single-writer store, and
six security kernels — without changing a page, a route or a Module 1 behaviour.

Guardrails held: no `tests/e2e/**`, `playwright.config.ts`, `next.config.ts`, `benchmarks/baseline.json`
or `README.md` edit; no write to the real `%LOCALAPPDATA%\WonderGuard\`; every storage test sets
`WONDERGUARD_HOME` to a `mkdtemp` directory and removes it in `afterEach`.

TDD: the four test files under `tests/unit/core/` were written first and run before any kernel existed —
`4 failed (4)`, `Tests  no tests`, all on `Cannot find module '@/lib/core/...'`. The kernels were then
implemented, and the first green run carried three real failures, each fixed at the cause:

1. `0x9B 31 6D` came out as `1m`-style residue because the 8-bit CSI form was stripped as a lone byte.
   The sequence form is now stripped whole; the test was corrected to assert that, and a separate case
   covers plain C1 bytes.
2. A truncated `ESC [` case exposed a standard ambiguity (`ESC [ a` is a legal CSI ending in `a`). The
   expectation was wrong, not the sanitizer; the test now asserts the prefix survives and no ESC remains.
3. `isInsideBase` turned a drive-root base (`C:\`) into `c:\\` and refused every path under it. Fixed by
   trimming the trailing separator and comparing against both the root and `root + \\`.

Delivered (details and invariants in `ARCHITECTHANDOFF.md` Section I):

| File | What it does |
| --- | --- |
| `contracts.ts` | module ids, frozen plain-English state labels, module metadata, `Finding`/`Incident`/manifest/runtime types |
| `sarif.ts` | deterministic SARIF 2.1.0, rules deduplicated and sorted, plain summary as the message |
| `store.ts` | `WONDERGUARD_HOME` override, append-only JSONL with 5 MiB rotation and 3 archives, atomic snapshots with 10/25/60/150 ms backoff |
| `terminal-sanitizer.ts` | CSI/OSC/DCS/SOS/PM/APC + C1 + dangerous C0 stripping, `safeWriteStdout`/`safeWriteStderr` |
| `path-canonicalizer.ts` | typed containment failures for traversal, device names, ADS colons, null bytes, symlink escapes |
| `resource-limits.ts` | frozen caps and byte/regex helpers |
| `safe-spawn.ts` | `shell: false`, env scrubbing, 10 s / 2 MiB bounds |
| `worker-runner.ts` | `worker_thread` task with hard termination on timeout |
| `session-guard.ts` | launch-token exchange, `wg_session` cookie, `Sec-Fetch-Site` mutation guard, passthrough when unset |
| `src/proxy.ts` | loopback guard plus the session decision and the `/api/health` nonce route |

Supporting changes: `fast-check@4.11.0` added as a devDependency for the property tests; the
`no-restricted-syntax` rule added to `eslint.config.mjs`; Module 1's 13 direct stream writes routed through
`safeWriteStdout`/`safeWriteStderr` so the rule starts green instead of shipping an exemption list.

Gate evidence:

```text
npx tsc --noEmit   → exit 0
npm run lint       → exit 0
npx vitest run     → 19 files, 304 passed (208 Module 1 + 96 Pass 8a)
npm run build      → exit 0 (ƒ Proxy (Middleware))
npx playwright test→ 42 passed (16.8s)
3014 smoke         → 200 /status 200; token mode 403, 302+cookie, 200 with cookie, 403 wrong token
3001–3014          → http=000
```

Not verified: no Playwright case exercises the token flow, and the archive/email parsers that will consume
`resource-limits` and `worker-runner` do not exist yet — those caps and the timeout runner are proven by
unit and property tests only.

Observations for Pass 8b:
1. A test written before the implementation is worth its cost only if a failure is read, not silenced. All
   three first-run failures here were real information; two were wrong expectations and one was a genuine
   containment bug at the drive root.
2. The `Finding` shape now has plain guidance and technical evidence in separate fields. Pass 8b's CLI
   should print `summary` + `recommendedAction` and put `technicalDetails` behind `--json` or a drawer,
   never inline.
3. `evaluateSessionRequest` is a pure function over a `Request`. Any later middleware change should be
   tested there, not through a browser boot.

## 11. Pass 8b Execution Log — Unified `wonderguard` CLI, Migration, `doctor`, Install Manifest

(Evidence stays verbatim in `STATUS.md` §7.)

Objective: one command for the product, a copy-verify move off the old `.slopguard` folder, a read-only
`doctor`, a reversible install record, and a README that describes the build that actually exists.

TDD: four suites were written first under `tests/unit/core/` and `tests/unit/cli/` and run before any
module existed — `4 failed (4)`, `Tests no tests`, every failure `Cannot find module`. The first green
run carried three real failures, each fixed at the cause:
1. The status test expected the shields in the README order; the contract's canonical order is
   `slop, clip, host, mail, drop`, so the test was corrected to follow the contract rather than the code
   following the test.
2. `parseDefenderStatus` only accepted the probe's uppercase keys, so the raw Pass 7.5 property names
   parsed as unknown. It now matches either spelling and still refuses the nonexistent `TamperProtection`
   field.
3. Two pre-existing CLI tests asserted an empty stderr; the mandated `slopguard` deprecation note now
   occupies the first stderr line, so those assertions were tightened to assert the note exactly.

Delivered:

| File | Responsibility |
| --- | --- |
| `src/lib/core/migration.ts` | `migrateLegacySlopguardDir` — dry-run file list with sizes and SHA-256, copy-verify every byte, remove the legacy folder only on a full match, idempotent `already_migrated`, `.gitignore` entry with LF endings |
| `src/lib/core/install-manifest.ts` | atomic `install-manifest.json` read/write, dedupe by `kind:path`, `removeManifestEntry`, deterministic `buildUninstallPlan` |
| `src/lib/core/doctor.ts` | injectable `DoctorProbeRunner`, real read-only probes, seven plain-English checks, parsers for Defender, Smart App Control, profile and execution policy |
| `src/cli/wonderguard.ts` | `status`, `doctor`, `migrate`, `uninstall --dry-run`, `slop` forwarding, `--json`, `--help`, `--version`, exit `0/1/2/3` |
| `src/cli/index.ts` | `runSlopguardCli` export plus the stderr-only deprecation note and a direct-execution guard |
| `src/cli/entrypoint.ts` | `isDirectExecution`, shared so importing a CLI never runs it |
| `package.json` | `bin.wonderguard` alongside `bin.slopguard` |

Gates:

```text
npx tsc --noEmit   → exit 0
npm run lint       → exit 0
npx vitest run     → 23 files, 359 passed (208 Module 1 + 96 Pass 8a + 55 Pass 8b)
npm run build      → exit 0 (ƒ Proxy (Middleware))
npx playwright test→ 42 passed (16.9s)
```

Smoke, against a `mktemp` store so the real `%LOCALAPPDATA%\WonderGuard` was never created:

```text
wonderguard doctor            → exit 0, seven "Fine" checks, "No problems found."
wonderguard status            → exit 0, Apps & Code Ready to Check, four shields Not Checked Yet
wonderguard uninstall --dry-run → exit 0, "Nothing was removed."
wonderguard migrate --dry-run → exit 0, 1 file (68703 bytes), nothing written
ls %LOCALAPPDATA%\WonderGuard → No such file or directory
3001–3015                     → http=000
```

Decisions and deviations recorded honestly:

1. **The manifest has no id in the contract.** `buildManifestEntryId` derives `kind:path` instead of
   amending the frozen Pass 8a `InstallManifestEntry` shape or adding a hidden persisted field.
2. **`doctor` reads `IsTamperProtected` and never `TamperProtection`.** The parser accepts the probe key
   and the raw PowerShell property name, but deliberately has no alias for the field that does not exist.
3. **`uninstall` is dry-run only in this build.** Without `--dry-run` it prints the same plan, says
   "Nothing was removed", and exits `2`. No code path deletes a file.
4. **Two existing test assertions changed.** The `slopguard` note is a new required behaviour, so the two
   `supply-chain-cli` cases now assert the note by importing the exported constant rather than expecting
   silence.
5. **Pass 6.4 was rotated to `PASS_ARCHIVE.md` verbatim**, as the HANDOFF header promised it would be when
   8b landed.
6. **`--sarif` is accepted but refused with exit `2`.** No 8b command produces findings, and a flag that
   silently does nothing would be a false promise.

Not verified: `uninstall` does not remove anything, so no reversal path was exercised end to end; the
PowerShell profile is read, never written, so the OneDrive write path remains untested; and `doctor` was
run on this one Windows 11 host, not on a Smart App Control Enforcement machine.

---

## 12. Pass 8c Execution Log — Native C# 5 `WonderGuard.exe` Launcher, `wg-helper.exe`, Build Bridge

Delivered `native/WonderGuard.cs`, `native/WgHelper.cs`, `src/lib/native/native-bridge.ts`,
`src/lib/native/build-native.ts`, `npm run build:native`, the `native/bin/*.exe` ignore rule, and ten real
Windows tests in `tests/unit/native/native-binaries.test.ts`. No page, component or route changed.

Gate output, verbatim:

```text
npx tsc --noEmit        → TSC_EXIT=0
npm run lint            → LINT_EXIT=0
npm run build:native    → BUILD_NATIVE_EXIT=0
npm run build           → BUILD_EXIT=0   (ƒ Proxy (Middleware))
npx vitest run          → Test Files 24 passed (24) / Tests 369 passed (369)
npx playwright test     → 42 passed (19.1s)
```

Real binary and lifecycle evidence (`127.0.0.1:3016`, temporary `WONDERGUARD_HOME`, `--no-open`):

```text
streams <file with :Zone.Identifier> → motw present, zoneId 3, hostUrl example.invalid payload
verify-trust notepad.exe             → trusted, exit 0
verify-trust <unsigned copy>         → unsigned, exit 1
sockets                              → non-empty listener list
clipboard-once                       → {"ok":true,"skipped":false,...}, exit 0
health ?nonce=pass8c                 → 200 {"ok":true,"nonce":"pass8c"}
runtime-state.json                   → port 3016, 64-hex sessionTokenHash, no raw token
second instance                      → exit 0 via named Mutex
GET / after second instance          → 403 (token guard), health still 200
taskkill /F /PID <launcher>          → child server gone, http=000
3001–3016                            → http=000
```

Decisions and deviations recorded honestly:

1. **A catalog fallback was added.** `WinVerifyTrust` with `WTD_CHOICE_FILE` reported `notepad.exe` as
   unsigned (`0x800B0100`) because its signature lives in a catalog. The helper now falls back through
   `CryptCATAdminAcquireContext` → `CalcHashFromFileHandle` → `EnumCatalogFromHash` →
   `CatalogInfoFromContext` and verifies with `WTD_CHOICE_CATALOG`.
2. **Alternate streams are read through `CreateFileW`.** `File.Exists` returns false for an ADS path and
   `File.ReadAllLines` rejects the colon, so both were replaced with a direct Win32 open.
3. **One lifecycle assertion was corrected.** `/` answers `403` while a launch token is active; the test
   asserts health `200` and `/` `403`, which proves one live server instead of assuming an open page.
4. **`csc.exe` splits forward-slash source paths**, so the bridge passes native Windows paths in its
   argument array; the manual shell compile needed the same correction.
5. **Two P/Invoke declarations were wrong at first:** `OpenClipboard` returned `IntPtr` instead of `bool`,
   and `ReadRecordedPort` was declared `string` while returning `int`. `ShowHelp` was missing from
   `LauncherOptions`. All three were fixed at source.

Committed as `e307b86` and pushed: `0524f0b..e307b86  main -> main`; `git push origin --tags` reported
`Everything up-to-date`; `git status --short --branch` shows `## main...origin/main`.

Not verified: Smart App Control is Off on this host, so the enforcement failure message is unexercised; no
browser launch is automated (`--no-open` everywhere); and `clipboard-watch` has no automated case because
it needs a second process to change the clipboard.

---

## 13. Pass 9 Execution Log — Zero-Jargon Command Centre, `Ctrl+K`, Axe Gates

Delivered the six-screen command centre (`/`, `/apps`, `/paste`, `/pc`, `/downloads`, `/email`), the
persistent collapsible sub-view rail, the accessible narrow-screen drawer, the `Ctrl+K` palette, native
`Technical details` drawers, `GET /api/status` and `POST /api/check/:module`, the `ModuleStatus`
service, forced-colours rules and `@axe-core/playwright`. `/supply-chain`, `/secrets`, `/benchmark` and
`/status` stay intact; no detection engine was added.

Gate output, verbatim:

```text
npx tsc --noEmit     → 0
npm run lint         → 0   (--max-warnings=0)
npm run build:native → 0
npm run build        → 0
npx vitest run       → 25 files passed, 378 tests passed
npx playwright test  → 82 passed (39.6s), 42 existing + 40 new
```

Axe, both viewports, seven routes plus the open palette and open drawer: 0 critical and 0 serious
violations. Forced-colours measurement: five badge states map to `double`, `dashed`, `solid`, `dotted`
and `dashed` borders, all non-zero, with a visible active-nav outline.

Decisions and deviations recorded honestly:

1. **`TEXT_MUTED` changed from `#6C7689` to `#8A93A6`.** Axe reported 41 serious colour-contrast nodes
   on legacy pages; the old value measured 3.99:1 on `BG_SURFACE`. The new value measures 5.91:1 and
   5.26:1 on the two surfaces. `ARCHITECTHANDOFF.md` C.1 and C.7 were updated with the reason.
2. **The existing tool tabs remain in the nav** as a compact second group, because the 42 existing
   Playwright tests and the shipping one-click flows use `Overview`, `App Packages`, `Passwords &
   Secrets`, `Self-Test` and `Project Status`. The six shields are the primary row.
3. **The home page keeps Quick Protect and Your Safety Summary** below the command centre answer;
   `PostureDashboard` gained `hideHeader` so there is still exactly one `<h1>Overview</h1>`.
4. **The 3017 server is owned by the spec.** `playwright.config.ts` still serves the legacy suite on
   `3011`; `command-centre.spec.ts` spawns its own `next start` on `3017`, waits for `/api/status`, then
   kills the tree in `afterAll` and removes its temporary `WONDERGUARD_HOME`.
5. **A fresh clean `slop` scan is `ready_to_check`**, because no watcher runs. `watching_live` appears
   only when `runtime-state.json` records it.
6. **One native test timed out once for an environmental reason.** A stale `WonderGuard.exe` from an
   earlier session held the single-instance mutex; it was cleared and the native suite passed twice. No
   native source changed in this pass.

Committed as `dde9322` and pushed: `edf1424..dde9322  main -> main`; `git push origin --tags`
reported `Everything up-to-date`; `git status --short --branch` shows `## main...origin/main`.

Not verified: no screen reader was used, so the accessibility evidence is axe plus keyboard and focus
assertions; the four Wave 2 shields correctly show `Not Checked Yet` and their check control changes
nothing until Passes 10–21 ship their engines.

---

## 14. Pass 10 Execution Log — Module 2 `clip` Engine & CLI

Delivered `src/lib/modules/clip/{clip-rules,finding-factory,text-scanner,url-inspector,watch}.ts`,
`redactSecretsInText` in the Module 1 secret rules, additive environment overrides on the store's
`getWonderGuardPaths`/`appendModuleEvent`/`readModuleEvents`, and the `scan-text`, `inspect-url` and
`watch` verbs in `src/cli/wonderguard.ts`. No page, component, route, proxy, E2E spec or native source
changed.

TDD: both suites were written first and run before the modules existed — the engine file failed on
`Cannot find module`, the CLI file on `Unknown option '--module'` and missing commands. The first green
cycle carried one real failure, an over-strict privacy assertion (`JSON.stringify(cache)` must equal
`{}`); the cache correctly serialises `windowMs` and `maxEntries`, and the test was corrected to assert
the actual requirement, that no payload text appears anywhere.

Gate output, verbatim:

```text
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build:native → BUILD_NATIVE_EXIT=0
npm run build        → BUILD_EXIT=0
npx vitest run       → 27 files passed, 422 tests passed (378 prior + 44 new)
npx playwright test  → 82 passed (41.5s), unchanged
```

CLI smoke with a temporary `WONDERGUARD_HOME` and real stdin: `hello world` → exit `0`;
`mshta https://evil.example/x.hta` → exit `1` with `WG-CLIP-005`; `inspect-url
https://github.com/vercel/next.js` → exit `0`; `inspect-url
https://accounts.google.com@evil.example/login` → exit `1` with `WG-CLIP-009`; empty stdin → exit `2`.
The real `%LOCALAPPDATA%\WonderGuard` was not written by the smoke.

Decisions and deviations recorded honestly:

1. **`normalizedText` is redacted before it leaves the scanner.** It is part of the JSON contract, so
   returning it verbatim would print a pasted token. `redactSecretsInText` reuses the existing SG-SEC
   patterns, and the property test asserts a canary secret is absent from the whole result.
2. **The URL brand check needs punycode or mixed script.** An early version flagged any host containing
   a brand word, including `github.com`; the benign-URL test caught it and the trigger was corrected.
3. **Dedupe stores only keyed digests.** A fresh 32-byte key per `ClipboardDedupeCache`, a 30 s window
   and 256 entries; the instance serialises its two public settings and no clipboard content.
4. **`watch` is bounded and injectable.** `--once` for scripts, `--duration-ms` for a manual session
   (default 60 s), a `ClipboardPoller` seam for tests, and `wg-helper.exe clipboard-once` through
   `safeExecFile` in production. A password-manager exclusion records nothing.
5. **One native test timed out for the known environmental reason.** A stale `WonderGuard.exe` (PID
   376) held the single-instance mutex; the tree was cleared and the native suite passed. No native
   source changed.

Committed as `dbf046e` and pushed: `888ceee..dbf046e  main -> main`; `git push origin --tags`
reported `Everything up-to-date`; `git status --short --branch` shows `## main...origin/main`.

Not verified: no live clipboard was watched during the gates (the watcher tests inject pollers, and a
scripted run would read the user's real clipboard); the UI still shows `Not Checked Yet` for Copy &
Paste until Pass 11 wires this engine into `/paste`; and the URL inspector makes no network request, so
redirect-based phishing is explicitly out of scope.
