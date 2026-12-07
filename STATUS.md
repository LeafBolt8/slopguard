# Wonder Guard — Status

Current pass: **Pass 10 — COMPLETE (Module 2 `clip` Copy & Paste Engine & CLI)**.
Last completed pass: **Pass 10 — COMPLETE**.
Next pass: **Pass 11 — Module 2 `clip` Copy & Paste zero-jargon UI, `127.0.0.1:3019`, `LOCKED`**.
Package manager: `npm`. Repository root: `C:\Projects\wonderguard`.
Historical Passes 0–6.3: `PASS_ARCHIVE.md` (verbatim logs, gate output and commit SHAs).

---

## 1. Roadmap and Port Allocation

Ports are sequential and exclusive: each pass binds its own port, verifies it answers, then tears it
down. A port left listening after a pass is a gate failure, reported as `http=000` only after confirmed
teardown. Passes 0, 2, 3, 7, 7.5 and 10 have no served HTTP surface; their port is verified closed.

| Pass | Port | Theme | Status |
| --- | --- | --- | --- |
| 0 | — | Foundation: repo, LF, skills, four documents | `COMPLETE` |
| 1 | 3001 | Next.js 16 scaffold and design foundation | `COMPLETE` |
| 2 | 3002 | CLI supply-chain scanner | `COMPLETE` |
| 3 | 3003 | Staged secret gatekeeper and pre-commit hook | `COMPLETE` |
| 4 | 3004 | Local dashboard | `COMPLETE` |
| 5 | 3005 | 60-fixture adversarial benchmark and README | `COMPLETE` |
| 6 | 3006 | 1-click launch and project onboarding | `COMPLETE` |
| 6.1 | 3007 | Plain-English onboarding, 16 MiB cap, central sync | `COMPLETE` |
| 6.2 | 3008 | 64 MiB cap, plain-English Step 3 errors | `COMPLETE` |
| 6.3 | 3009 | Zero-touch auto-guard (shell, `AGENTS.md`, staged audit) | `COMPLETE` |
| 6.4 | 3010 | Project Status tab and plain-English revamp | `COMPLETE` |
| 6.5 | 3011 | `/status` shell-guard state sync | `COMPLETE` |
| 7 | 3012 | Re-baseline delta: PRD, threat model, roadmap lock, archive, skill audit | `COMPLETE` |
| 7.5 | 3013 | Read-only Windows 11 environment spike | `COMPLETE` |
| 8a | 3014 | Core contracts and security kernels | `COMPLETE` |
| 8b | 3015 | Unified `wonderguard` CLI, migration, `doctor`, install manifest | `COMPLETE` |
| 8c | 3016 | `WonderGuard.exe` launcher and `wg-helper.exe` (C# 5) | `COMPLETE` |
| 9 | 3017 | Zero-jargon command centre with `Ctrl+K` and axe gates | `COMPLETE` |
| 10 | 3018 | `clip` — Copy & Paste engine and CLI | `COMPLETE` |
| 11–12 | 3019–3020 | `clip` — Copy & Paste UI and E2E | `LOCKED` — next |
| 13–15 | 3021–3023 | `host` — PC & Startup: engine, UI, E2E | `LOCKED` |
| 16–18 | 3024–3026 | `drop` — Downloads & Files: engine, UI, E2E | `LOCKED` |
| 19–21 | 3027–3029 | `mail` — Email Checker: engine, UI, E2E | `LOCKED` |
| 22 | 3030 | Correlation, agent-config auditor, hygiene tile, `demo` | `LOCKED` |
| 23 | 3031 | CI, module-boundary gate, fuzzing, SBOM, portfolio README | `LOCKED` |

Every deliverable and exit gate per pass is defined once in `ARCHITECTHANDOFF.md` Section A.2.

---

## 2. Active Pass Deliverables

### Pass 6.5 — `/status` shell-guard state sync

Delivered: `toSystemTerminalGuardStatus` as the single canonical mapper, both branches of
`POST /api/project/shell-guard` answering in `SystemTerminalGuardStatus`, `sameGuardStatus` +
render-phase prop adoption in `ProjectStatusView`, and a red-first unit reproduction plus a mocked-route
E2E click. `DEFAULT_UI_PORT` `3011`.

Gate: 208 unit tests in 15 files, 42 E2E on `127.0.0.1:3011`, `tsc` / lint / build exit `0`.
Not verified: the E2E click used a mocked route, so no real shell profile was written by the test.

### Pass 7 — Re-Baseline Delta

Delivered:
- `PRD.md` v2.0: Wonder Guard definition, five modules with plain names, the mandatory zero-jargon
  standard (six primary screens, five truthful status words, `Technical details` drawers), split
  storage, `doctor` / `install-manifest.json` / `uninstall --dry-run`, C# 5 launchers, `<nav>` + left rail.
- `ARCHITECTHANDOFF.md`: root `C:\Projects\wonderguard`, 26-pass roadmap A.2, 79-folder SHA-256 manifest
  and audit A.3, skill matrix A.4, contracts (`GuardModuleId`, `ModuleOperationalState`, `Finding`,
  `Incident`, `InstallManifest`, `RuntimeStateFile`), split-store single-writer rules, exit codes
  `0/1/2/3`, route map, `src/proxy.ts` session cookie + `Host`/`Origin` guard, C# 5 compilation rules.
- `THREAT_MODEL.md` v1.0: seven trust boundaries, in-scope threats for `slop`, `clip`, `host`, `mail`,
  `drop`, cross-module correlation, explicit out-of-scope disclosure, self-protection controls and a
  residual risk register.
- `PASS_ARCHIVE.md`: Passes 0–6.3 logs and gate output moved verbatim out of `HANDOFF.md` and `STATUS.md`.
- `HANDOFF.md`: updated environment, single-writer and C# 5 rules, 79-skill matrix, port table through
  `3031`, active logs for Passes 6.4, 6.5 and 7.
- Skills: `fp-check`, `supply-chain-risk-auditor`, `variant-analysis` installed into `.agents/skills/`
  and `.claude/skills/` (79 each, identical hashes). `static-analysis` is not a skill folder upstream and
  was not installed; the installer printed `Selected 3 skills: variant-analysis,
  supply-chain-risk-auditor, fp-check`.

Not modified: `package.json`, `src/`, `tests/`, `playwright.config.ts`, `next.config.*`,
`benchmarks/baseline.json`, `README.md`, `eslint.config.mjs`, `tsconfig.json`.

### Pass 7.5 — Read-Only Windows 11 Environment Spike

Delivered: measured host facts in `ARCHITECTHANDOFF.md` Section H and pass log in `HANDOFF.md` §9. No
application file, config, `README.md`, host profile, registry key, Git hook or Defender setting was
changed; the probe's only writes were five generated files inside a GUID-named `$env:TEMP` folder that was
removed in a `finally` block.

| Measurement | Result |
| --- | --- |
| `csc.exe` | `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`, FileVersion `14.8.10001.0` |
| C# ceiling | `/langversion:?` → `must be ISO-1, ISO-2, 3, 4, 5 or Default` (C# 5) |
| C# 5 build | `/nologo /target:winexe /warnaserror /langversion:5` → exit `0`, `1018 ms`, `3584` bytes |
| Smart App Control | `VerifiedAndReputablePolicyState=0` (Off), `SAC_PreviousState=1` |
| Defender | real-time `True`, behaviour monitor `True`, antivirus `True`, engine `1.1.26100.4`; `TamperProtection` absent, `IsTamperProtected=True` |
| Defender reaction | SHA-256 unchanged before/after, run exit `0`, not quarantined |
| PowerShell cold start | `1010, 1004, 1004, 1003, 1003` ms; min `1003`, median `1004`, max `1010` |
| `$PROFILE` (user) | `C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\{Microsoft.PowerShell_profile.ps1,profile.ps1}`, both `EXISTS=False`, both OneDrive-redirected |
| Execution policy | `CurrentUser RemoteSigned`; `LocalMachine`/`MachinePolicy`/`UserPolicy` `Undefined` |
| `node.exe` | `C:\Program Files\nodejs\node.exe`, `v24.22.0`; `dotnet.exe` present with **no SDK** |

Unlocks: Pass 8b (`doctor` execution-policy and OneDrive profile checks; no PowerShell round trip on the
shell guard's hot path) and Pass 8c (in-box `csc.exe` C# 5 flags; direct absolute-path `node.exe` spawn;
SAC enforcement explicitly unverified).

Not modified: `package.json`, `src/`, `tests/`, `playwright.config.ts`, `next.config.*`,
`benchmarks/baseline.json`, `README.md`.

### Pass 8a — Core Contracts & Security Kernels

Delivered under `src/lib/core/` with 96 new tests in `tests/unit/core/`:

| Kernel | Contract |
| --- | --- |
| `contracts.ts` | `ALL_GUARD_MODULES`, `ModuleOperationalState` (snake_case) + frozen `MODULE_STATE_LABELS` (`Watching Live`, `Ready to Check`, `Action Needed`, `Needs Quick Setup`, `Not Checked Yet`), `MODULE_PLAIN_METADATA`, `Finding` with `summary`/`recommendedAction`/`technicalDetails`, `Incident`, `InstallManifest`, `RuntimeStateFile` |
| `sarif.ts` | `findingsToSarif` — SARIF 2.1.0, deduplicated rules sorted by id, severity→level, plain summary as the message, stable fingerprints |
| `store.ts` | `WONDERGUARD_HOME` override → `%LOCALAPPDATA%\WonderGuard`; `events/<module>.jsonl` append-only, 5 MiB rotation, 3 archives; atomic snapshots with 10/25/60/150 ms EPERM/EBUSY/EACCES retry |
| `terminal-sanitizer.ts` | CSI/OSC/DCS/SOS/PM/APC, C1 and dangerous C0 stripped; `\n`, `\r`, `\t` kept; `safeWriteStdout`/`safeWriteStderr` |
| `path-canonicalizer.ts` | traversal, absolute escape, null byte, reserved device names and ADS colons refused with typed `PathContainmentError`; `realpathSync.native` ancestor check |
| `resource-limits.ts` | frozen caps incl. `MAX_REGEX_INPUT_CHARS = 4096`, `assertWithinByteLimit`, `truncateForRegex` |
| `safe-spawn.ts` | `shell: false` always, six injection env vars scrubbed, 10 s / 2 MiB bounds |
| `worker-runner.ts` | `runBoundedTask` terminates on timeout, rejects `WorkerTimeoutError` |
| `session-guard.ts` | `?t=` → `wg_session` cookie (`Path=/; HttpOnly; SameSite=Strict`) via constant-time compare, `Sec-Fetch-Site` mutation guard, passthrough when unset |
| `src/proxy.ts` | loopback host, then the session decision; `/api/health` nonce route when a token is configured |

Also delivered: `fast-check@4.11.0` as a devDependency, the `no-restricted-syntax` ESLint rule over
`src/lib/core/**`, `src/lib/modules/**` and `src/cli/**`, and Module 1's 13 CLI stream writes routed through
the sanitizers so that rule starts green.

Not modified: `tests/e2e/**`, `playwright.config.ts`, `next.config.ts`, `benchmarks/baseline.json`,
`README.md`. No page, component or route changed.

### Pass 8b — Unified `wonderguard` CLI, migration, `doctor`, install manifest

Delivered under `src/lib/core/`, `src/cli/` and `tests/unit/`:

| File | Responsibility |
| --- | --- |
| `src/lib/core/migration.ts` | `migrateLegacySlopguardDir`: dry-run sizes/digests, copy-verify SHA-256, legacy folder removed only on a full match, idempotent `already_migrated`, LF `.gitignore` entry |
| `src/lib/core/install-manifest.ts` | atomic `install-manifest.json`, dedupe by `kind:path`, `removeManifestEntry`, deterministic `buildUninstallPlan` |
| `src/lib/core/doctor.ts` | injectable probe runner, real read-only probes, seven plain-English checks, Defender/SAC/profile/policy parsers |
| `src/cli/wonderguard.ts` | `status`, `doctor`, `migrate`, `uninstall --dry-run`, `slop` forwarding; `--json`, `--help`, `--version`; exit `0/1/2/3` |
| `src/cli/index.ts` | `runSlopguardCli` export, stderr deprecation note, direct-execution guard |
| `src/cli/entrypoint.ts` | `isDirectExecution`, shared by both CLIs |
| `package.json` | `bin.wonderguard` added alongside `bin.slopguard` |

Tests added: 55 (9 migration, 11 install manifest, 16 doctor, 19 CLI). `README.md` was rewritten in plain
English with the five shields, everyday commands, privacy limits and the measured build status.

Not modified: `src/app/**`, `src/components/**`, `src/proxy.ts`, `tests/e2e/**`, `playwright.config.ts`,
`next.config.ts`, `benchmarks/baseline.json`. No page or route changed.

### Pass 8c — Native C# 5 `WonderGuard.exe` launcher and `wg-helper.exe`

Delivered under `native/`, `src/lib/native/` and `tests/unit/native/`:

| File | Responsibility |
| --- | --- |
| `native/WonderGuard.cs` | Launcher: `--port`, `--no-open`, `--app-dir`, `--help`; named Mutex `Local\WonderGuard_SingleInstance`; Job Object `0x2000`; 32-byte token and SHA-256 hash; atomic `runtime-state.json`; 25 s nonce health poll; browser open at `?t=<token>`; exit `0/2/3` |
| `native/WgHelper.cs` | `streams` (ADS + MOTW via `FindFirstStreamW` and `CreateFileW`), `verify-trust` (`WinVerifyTrust` plus `CryptCATAdmin*` catalog fallback), `sockets` (TCP/UDP owner PID tables), `clipboard-once`/`clipboard-watch` (message-only window, exclusion formats checked before any text read) |
| `src/lib/native/native-bridge.ts` | `CSC_PATH`, `compileNativeBinaries()` with SHA-256 digests, `runNativeHelper()`, `inspectFileStreams()`, `verifyFileTrust()`, `listLocalSockets()`; all through `safeExecFile` with `shell: false` |
| `src/lib/native/build-native.ts` | `npm run build:native` entry point; sanitized output; exit `3` on failure |
| `tests/unit/native/native-binaries.test.ts` | 10 real Windows tests: strict C# 5 compile, ADS/MOTW, trusted/unsigned, sockets, clipboard, full `127.0.0.1:3016` lifecycle |
| `.gitignore`, `package.json` | `native/bin/*.exe` ignored; `build:native` script added |

Tests added: 10. The lifecycle test uses a temp `WONDERGUARD_HOME`, kills the launcher in `finally`, and
asserts the child server dies with it (`http=000`).

Not modified: `src/app/**`, `src/components/**`, `src/proxy.ts`, `tests/e2e/**`, `playwright.config.ts`,
`next.config.ts`, `benchmarks/baseline.json`. No page or route changed.

### Pass 9 — Zero-Jargon Command Centre, `Ctrl+K` Palette, Axe Accessibility Gates

Delivered under `src/lib/dashboard/`, `src/app/`, `src/components/` and `tests/`:

| File | Responsibility |
| --- | --- |
| `src/lib/dashboard/module-status.ts` | `getAllModuleStatuses`, `getModuleStatus`, `runModuleQuickCheck`, `nextRecommendedAction`; truthful `slop` evidence, recorded runtime states, canonical order |
| `src/lib/core/contracts.ts` | `ModuleStatus` interface implemented from D.1 |
| `src/app/api/status/route.ts` | `GET /api/status`, five statuses, `no-store`, loopback-only |
| `src/app/api/check/[module]/route.ts` | `POST /api/check/:module`, loopback + same-origin, unknown module `400` |
| `src/components/shell/**` | `PrimaryNav` (six shields, tools group, trigger, mobile drawer), `SubViewRail`, `CommandPalette`, `TechnicalDetailsDrawer`, `ModuleStateBadge`, updated `AppShell` |
| `src/components/command-centre/**` | Home answer banner, five status cards, shared shield page, quick-check control |
| `src/app/{apps,paste,pc,downloads,email}/page.tsx`, `src/app/page.tsx` | Six command-centre screens; legacy tools remain intact under the same shell |
| `src/app/globals.css` | `forced-colors` rules for badge border styles, active nav, focus, dialog and rail |
| `tests/unit/dashboard/command-centre.test.ts` | 9 tests: status service, routes, static hygiene |
| `tests/e2e/command-centre.spec.ts` | 40 tests: nav, rail, drawer, `Ctrl+K`, zero jargon, axe, forced colours on its own `3017` server |
| `package.json`, `ARCHITECTHANDOFF.md` C.1 | `@axe-core/playwright`; `TEXT_MUTED` raised to `#8A93A6` for WCAG AA |

Tests added: 9 Vitest and 40 Playwright. The existing 42 Playwright tests and all 369 earlier unit tests
still pass unchanged. The Pass 9 spec spawns and kills its own server on `127.0.0.1:3017` with a
temporary `WONDERGUARD_HOME`.

### Pass 10 — Module 2 `clip` Copy & Paste Engine & CLI

Delivered under `src/lib/modules/clip/`, `src/lib/secrets/`, `src/lib/core/` and `src/cli/`:

| File | Responsibility |
| --- | --- |
| `src/lib/modules/clip/clip-rules.ts` | Plain-English identities and default severities for `WG-CLIP-001`..`012` |
| `src/lib/modules/clip/finding-factory.ts` | One `Finding` constructor with a stable content-derived id |
| `src/lib/modules/clip/text-scanner.ts` | `scanClipboardText`, `ClipInputTooLargeError`; 1 MiB cap, 4096-char line cap; zero-width, bidi, Tag and ANSI normaliser; ClickFix, encoded/backtick/caret/char-code stagers; embedded-secret warning |
| `src/lib/modules/clip/url-inspector.ts` | `inspectClipboardUrl`, `InvalidUrlError`; WHATWG parsing; dangerous schemes, userinfo spoofing, punycode, OAuth/device-code lures, IP and program downloads; query redaction |
| `src/lib/modules/clip/watch.ts` | `ClipboardDedupeCache` (32-byte HMAC key, 30 s window, 256 entries) and `runClipboardWatch` with an injectable poller and `events/clip.jsonl` metadata only |
| `src/lib/secrets/rules.ts` | `redactSecretsInText` — bounded masking from the existing SG-SEC rules |
| `src/lib/core/store.ts` | Additive `env` parameters on the path/append/read helpers |
| `src/cli/wonderguard.ts` | `scan-text`, `inspect-url`, `watch --module clip`; injected stdin/poller; exit `0/1/2/3` |
| `tests/unit/modules/clip-engine.test.ts` | 33 engine, URL, dedupe, watch and `fast-check` property tests |
| `tests/unit/cli/wonderguard-clip-cli.test.ts` | 11 CLI tests across the three verbs and their exit codes |

Tests added: 44 Vitest. All 378 earlier unit tests and all 82 Playwright tests still pass unchanged.
No page, component, route, proxy, E2E spec or native source changed.

---

## 3. Pass Log

| Pass | Date | Status | Evidence |
| --- | --- | --- | --- |
| 6.4 | 2026-12-06 | `COMPLETE` | 205 unit + 40 E2E green on `3010`; `tsc`/lint/build exit 0; zero inline hex; `3001–3010 http=000` |
| 6.5 | 2026-12-06 | `COMPLETE` | 208 unit (15 files) + 42 E2E green on `3011`; red-first 3-case reproduction; `3001–3011 http=000` |
| 7 | 2026-12-06 | `COMPLETE` | 79 skills mirrored with identical hashes; 0 hidden characters in executable code; Sections A–G present; zero placeholders; no `.tmp-*`; `3001–3012 http=000`; 208 Vitest still green |
| 7.5 | 2026-12-06 | `COMPLETE` | `csc.exe` C# 5 compile exit 0 in `1018 ms`; SAC `0`; Defender left the probe binary intact; PS cold start median `1004 ms`; profiles OneDrive-redirected and absent; `CurrentUser RemoteSigned`; `PROBE_TEMP_CLEANED=YES`; Sections A–H; `3001–3013 http=000`; 208 Vitest green |
| 8a | 2026-12-06 | `COMPLETE` | 304 Vitest (19 files: 208 Module 1 + 96 new) and 42 Playwright green; `tsc`/lint/build exit 0; 9 kernels + proxy session guard; 3014 smoke `200` / `302`+cookie / `403`; `3001–3014 http=000` |
| 8b | 2026-12-07 | `COMPLETE` | 359 Vitest (23 files: 208 + 96 + 55) and 42 Playwright green; `tsc`/lint/build exit 0; `wonderguard` CLI + migration + `doctor` + manifest; README rewritten; `3001–3015 http=000` |
| 8c | 2026-12-07 | `COMPLETE` | 369 Vitest (24 files: 208 + 96 + 55 + 10) and 42 Playwright green; `tsc`/lint/`build:native`/build exit 0; `WonderGuard.exe` + `wg-helper.exe`; notepad `trusted`, copy `unsigned`, MOTW `zoneId=3`; launcher lifecycle and Job Object teardown on `3016`; `3001–3016 http=000` |
| 9 | 2026-12-07 | `COMPLETE` | 378 Vitest (25 files: 208 + 96 + 55 + 10 + 9) and 82 Playwright green; `tsc`/lint/`build:native`/build exit 0; six screens, rail, drawer, `Ctrl+K`; axe 0 critical/serious on 7 routes + palette + drawer; forced colours; `3001–3017 http=000` |
| 10 | 2026-12-07 | `COMPLETE` | 422 Vitest (27 files: 208 + 96 + 55 + 10 + 9 + 44) and 82 Playwright green; `tsc`/lint/`build:native`/build exit 0; 12 clip rules, HMAC dedupe, three CLI verbs; `3001–3018 http=000` |

Passes 0–6.3 with their dates and verbatim gate output: `PASS_ARCHIVE.md`.

---

## 4. Pass 7 Verification Evidence

Pre-flight:

```text
/c/Projects/wonderguard
main
7cb30cf fix(pass-6.5): keep /status shell-guard labels in sync after the action button
## main...origin/main
core.autocrlf=false
core.eol=lf
```

Skill inventory (`ls -1 .agents/skills | sort`):

```text
agent-security-audit
ask-matt
audit-ai-design-slop
brainstorming
chief-of-staff
claude-handoff
code-review
code-review-security
codebase-design
diagnosing-bugs
diagnosing-superpowers
differential-review
dispatching-parallel-agents
domain-modeling
executing-plans
finishing-a-development-branch
fp-check
frontend-design
git-guardrails-claude-code
grill-me
grill-with-docs
grilling
handoff
humanizer
implement
implement-spec
improve-codebase-architecture
loop-me
migrate-to-shoehorn
no-ai-design-slop
nodejs-cli-best-practices
playwright-best-practices
playwright-cli
pr
property-based-testing
prototype
receiving-code-review
requesting-code-review
research
retro
scaffold-exercises
secrets-detection-patterns
security-best-practices
security-review
security-threat-model
setup-matt-pocock-skills
setup-pre-commit
setup-ts-deep-modules
sharp-edges
skill-scanner
software-factory
stride-analysis-patterns
subagent-driven-development
supply-chain-risk-auditor
systematic-debugging
tdd
teach
test-driven-development
to-questionnaire
to-spec
to-tickets
triage
using-git-worktrees
using-superpowers
variant-analysis
vercel-composition-patterns
vercel-react-best-practices
verification-before-completion
wait-what
wayfinder
web-design-guidelines
webapp-testing
wizard
writing-beats
writing-for-agents
writing-fragments
writing-plans
writing-shape
writing-skills
```

Count and mirror:

```text
ls -1 .agents/skills | wc -l  → 79
ls -1 .claude/skills | wc -l  → 79
onlyAgents=[]  onlyClaude=[]  differing=[]
MIRROR_IDENTICAL=YES
```

Skill supply-chain audit (read-only Node inspection, both trees):

```text
.agents/skills: skills=79 files=515 symlinks=0
.claude/skills: skills=79 files=515 symlinks=0
HITS=8
.agents/skills/sharp-edges/references/lang-swift.md:96:15: U+200D
.agents/skills/sharp-edges/references/lang-swift.md:96:17: U+200D
.agents/skills/sharp-edges/references/lang-swift.md:96:19: U+200D
.agents/skills/skill-scanner/references/prompt-injection-patterns.md:72:73: U+200B
.claude/skills/sharp-edges/references/lang-swift.md:96:15: U+200D
.claude/skills/sharp-edges/references/lang-swift.md:96:17: U+200D
.claude/skills/sharp-edges/references/lang-swift.md:96:19: U+200D
.claude/skills/skill-scanner/references/prompt-injection-patterns.md:72:73: U+200B
EXECUTABLE_SCRIPT_COUNT (.agents/skills)=27
HIDDEN_CHARACTERS_IN_EXECUTABLE_SCRIPTS=0
SKILL_UNICODE_EXECUTABLE_CLEAN_CONFIRMED
```

Both unique sites are documentation, not payloads: a family emoji assembled from U+200D joiners in a
Swift string example, and the sentence in the skill-scanner's own reference that *documents* the
zero-width-space evasion technique. They are recorded in `ARCHITECTHANDOFF.md` A.3 rather than edited.

Document gates:

```text
grep -nE "^## Section [A-Z]" ARCHITECTHANDOFF.md
48:## Section A — Boot Instructions, Locked Roadmap & Pinned Skill Inventory
354:## Section B — Immutable Security, Scoring, Redaction & Determinism Invariants
460:## Section C — Design System Tokens & Public Asset Manifest
507:## Section D — Contracts: Modules, Findings, CLI, Storage, Routes
714:## Section E — Live Pass Checkpoint Snapshot
736:## Section F — Module 1 (`slop`) Pass Records, 6.4 and 6.5
774:## Section G — Pass 7: Re-Baseline Delta
```

```text
unfinished-work marker sweep across ARCHITECTHANDOFF.md, HANDOFF.md, STATUS.md, PRD.md,
README.md, THREAT_MODEL.md and PASS_ARCHIVE.md
→ ZERO_PLACEHOLDERS_CONFIRMED

find . -maxdepth 3 -name ".tmp-*"
→ no output

3001=000  3002=000  3003=000  3004=000  3005=000  3006=000
3007=000  3008=000  3009=000  3010=000  3011=000  3012=000
```

Application code untouched and still green:

```text
git diff --stat 7cb30cf -- package.json src tests playwright.config.ts next.config.ts benchmarks/baseline.json
→ no output
npx vitest run
→ Test Files 15 passed (15)   Tests 208 passed (208)
```

Playwright was not re-run in Pass 7: no application code, test, config or page changed, and the E2E suite
builds and serves its own app, which would open a port this documentation-only pass has no reason to
open. The 42-case suite was last green in Pass 6.5 on `127.0.0.1:3011`.

---

## 5. Pass 7.5 Verification Evidence

Pre-flight:

```text
/c/Projects/wonderguard
## main...origin/main [ahead 1]   (at 0138ab2, before the Pass 7.5 commit)
core.autocrlf=false
core.eol=lf
3001=000 3002=000 3003=000 3004=000 3005=000 3006=000 3007=000
3008=000 3009=000 3010=000 3011=000 3012=000 3013=000
```

Spike: one read-only PowerShell 5.1 script writing only inside a GUID-named `$env:TEMP` folder. Full
verbatim output is in `ARCHITECTHANDOFF.md` H.1; the measured values are tabulated in §2 above.

```text
PS_VERSION=5.1.26100.9818
PS_EDITION=Desktop
OS=Microsoft Windows NT 10.0.26300.0
CSC_EXISTS=True
CSC_FILE_VERSION=14.8.10001.0 built by: bd501acdc000004
CSC_LANGVERSION_PROBE_EXIT=1
error CS1617: Invalid option '?' for /langversion; must be ISO-1, ISO-2, 3, 4, 5 or Default
CSC_COMPILE_MS=1018
CSC_COMPILE_EXIT=0
CSC_OUTPUT_EXISTS=True
VERIFIED_AND_REPUTABLE_POLICY_STATE=0
SAC_POLICY_PROPERTIES=EmodePolicyRequired=0; SkuPolicyRequired=0; VerifiedAndReputablePolicyState=0; SAC_PreviousState=1; SAC_EnforcementReason=0
RealTimeProtectionEnabled=True
BehaviorMonitorEnabled=True
AntivirusEnabled=True
TamperProtection=
AMServiceEnabled=True
PROBE_SHA256_BEFORE=5C930741080871D18FBDEE5D505AF414EE200100926B163C6E171DF835981D56
PROBE_SIZE_BYTES=3584
PROBE_RUN_TIMED_OUT=NO
PROBE_RUN_EXIT=0
PROBE_STILL_PRESENT_AFTER_RUN=True
PROBE_SHA256_AFTER=5C930741080871D18FBDEE5D505AF414EE200100926B163C6E171DF835981D56
PS_COLD_START_ALL_MS=1010,1004,1004,1003,1003
PS_COLD_START_MIN_MS=1003
PS_COLD_START_MEDIAN_MS=1004
PS_COLD_START_MAX_MS=1010
PROFILE_PATH=C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1 EXISTS=False ONEDRIVE=YES
PROFILE_PATH=C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\profile.ps1 EXISTS=False ONEDRIVE=YES
PROFILE_PATH=C:\Windows\System32\WindowsPowerShell\v1.0\Microsoft.PowerShell_profile.ps1 EXISTS=False ONEDRIVE=NO
PROFILE_PATH=C:\Windows\System32\WindowsPowerShell\v1.0\profile.ps1 EXISTS=False ONEDRIVE=NO
PWSH_PRESENT=NO
NODE_PATH=C:\Program Files\nodejs\node.exe
NODE_VERSION=v24.22.0
PROBE_TEMP_CLEANED=YES
```

`Get-ExecutionPolicy -List` verbatim (the `Process Bypass` row belongs to the probe's own
`-ExecutionPolicy Bypass` invocation, not to the machine's persisted policy):

```text
        Scope ExecutionPolicy
        ----- ---------------
MachinePolicy       Undefined
   UserPolicy       Undefined
      Process          Bypass
  CurrentUser    RemoteSigned
 LocalMachine       Undefined
```

Two anomalies, re-queried before being written down:

```text
TamperProtection property exists  → False   (so the empty value above is an absent property, not "off")
IsTamperProtected property exists → True
IsTamperProtected value           → True
DOTNET_VERSION                    → No .NET SDKs were found  (dotnet.exe is a host only)
```

Gates:

```text
PROBE_TEMP_CLEANED=YES
ls -d /c/Users/leafb/AppData/Local/Temp/wg-probe-*  → NO_PROBE_TEMP_DIR_REMAINS
grep -nE "^## Section [A-Z]" ARCHITECTHANDOFF.md
50:## Section A — Boot Instructions, Locked Roadmap & Pinned Skill Inventory
381:## Section B — Immutable Security, Scoring, Redaction & Determinism Invariants
487:## Section C — Design System Tokens & Public Asset Manifest
534:## Section D — Contracts: Modules, Findings, CLI, Storage, Routes
741:## Section E — Live Pass Checkpoint Snapshot
765:## Section F — Module 1 (`slop`) Pass Records, 6.4 and 6.5
803:## Section G — Pass 7: Re-Baseline Delta
827:## Section H — Pass 7.5: Read-Only Windows 11 Environment Spike

unfinished-work marker sweep → ZERO_PLACEHOLDERS_CONFIRMED
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3013 → http=000
git diff --stat 0138ab2 -- package.json src tests playwright.config.ts next.config.ts benchmarks/baseline.json
→ no output
npx vitest run
→ Test Files 15 passed (15)   Tests 208 passed (208)
```

Playwright was not re-run: Pass 7.5 changes no application code, test or config, and the suite serves its
own app on a port this pass has no reason to open. The 42-case suite was last green in Pass 6.5 on
`127.0.0.1:3011`.

---

## 6. Pass 8a Verification Evidence

```text
npx tsc --noEmit
→ TSC_EXIT=0

npm run lint
→ LINT_EXIT=0        (no-restricted-syntax active for src/lib/core, src/lib/modules, src/cli)

npx vitest run
→ Test Files  19 passed (19)
  Tests  304 passed (304)

npm run build
→ BUILD_EXIT=0
  ƒ Proxy (Middleware)
  Route (app): /, /api/audit, /api/benchmark/run, /api/project/*, /benchmark, /secrets, /status, /supply-chain

npx playwright test
→ 42 passed (16.8s)
```

Production smoke on `127.0.0.1:3014`, two phases, each server killed and the port re-checked:

```text
=== PHASE 1: production start, no launch token ===
SERVER_READY=YES
GET http://127.0.0.1:3014/ => 200
GET /status => 200
PHASE1_PORT_AFTER_KILL=000

=== PHASE 2: production start with WONDERGUARD_SESSION_TOKEN ===
SERVER_READY=YES
GET / with no cookie => 403
GET /api/health (no cookie) => {"ok":true,"nonce":""}
GET /api/health?nonce=abc => {"ok":true,"nonce":"abc"}
--- token exchange response ---
HTTP/1.1 302 Found
location: /
set-cookie: wg_session=smoke-token-123; Path=/; HttpOnly; SameSite=Strict
GET / with wg_session cookie => 200
GET / with wrong ?t= => 403
GET / with forged cookie => 403
PHASE2_PORT_AFTER_KILL=000
```

Port teardown:

```text
3001=000 3002=000 3003=000 3004=000 3005=000 3006=000 3007=000
3008=000 3009=000 3010=000 3011=000 3012=000 3013=000 3014=000
```

Not verified: the token flow has no Playwright case. It is covered by 21 unit cases on the decision
function and the curl smoke above; a browser run with a token needs a server boot with the variable, which
belongs to the Pass 8b launcher. The quarantine, archive and email parsers that will use
`resource-limits` and `worker-runner` do not exist yet, so those caps are proven by unit tests only.

---

## 7. Pass 8b Verification Evidence

```text
npx tsc --noEmit
→ TSC_EXIT=0

npm run lint
→ LINT_EXIT=0      (no-restricted-syntax active for src/lib/core, src/lib/modules, src/cli)

npx vitest run
→ Test Files  23 passed (23)
  Tests  359 passed (359)

npm run build
→ BUILD_EXIT=0
  ƒ Proxy (Middleware)

npx playwright test
→ 42 passed (16.9s)
```

CLI smoke, each command with `WONDERGUARD_HOME` pointed at a `mktemp` folder:

```text
wonderguard doctor
→ exit 0, seven "Fine" rows, "No problems found."
  Fine  The program that runs Wonder Guard — Version v24.22.0 is installed and ready.
  Fine  Windows app protection — Smart App Control is off ...
  Fine  Your PowerShell profile — kept in OneDrive at C:\Users\leafb\OneDrive\...
  Fine  Script permissions — Windows allows local scripts for your account ("RemoteSigned").

wonderguard status
→ exit 0
  Apps & Code        Ready to Check
  Copy & Paste       Not Checked Yet
  PC & Startup       Not Checked Yet
  Email Checker      Not Checked Yet
  Downloads & Files  Not Checked Yet

wonderguard uninstall --dry-run
→ exit 0, "Wonder Guard has not recorded anything it created on this PC." / "Nothing was removed."

wonderguard migrate --project . --dry-run
→ exit 0, "Files: 1 (68703 bytes)" / "This was a dry run. Nothing was changed."
```

Isolation and teardown:

```text
ls %LOCALAPPDATA%\WonderGuard → No such file or directory
3001=000 ... 3015=000 (fifteen ports)
```

Not verified: no real uninstall ran, because this build only prints the plan; the OneDrive PowerShell
profile is read, never written; and `doctor` ran on this one host, whose Smart App Control is Off, so no
Enforcement machine was exercised.

---

## 8. Pass 8c Verification Evidence

```text
npx tsc --noEmit
→ TSC_EXIT=0

npm run lint
→ LINT_EXIT=0      (--max-warnings=0)

npm run build:native
→ BUILD_NATIVE_EXIT=0
  WonderGuard.exe  C:\Projects\wonderguard\native\bin\WonderGuard.exe
  wg-helper.exe    C:\Projects\wonderguard\native\bin\wg-helper.exe

npm run build
→ BUILD_EXIT=0
  ƒ Proxy (Middleware)

npx vitest run
→ Test Files  24 passed (24)
  Tests  369 passed (369)

npx playwright test
→ 42 passed (19.1s)
```

Real binary checks:

```text
wg-helper.exe streams <temp file with :Zone.Identifier>
→ motw: {"present":true,"zoneId":3,"hostUrl":"https://example.invalid/payload.zip"}

wg-helper.exe verify-trust C:\Windows\System32\notepad.exe
→ {"status":"trusted","win32Status":0}   exit 0

wg-helper.exe verify-trust <copied unsigned helper>
→ {"status":"unsigned","win32Status":2148204800}   exit 1

wg-helper.exe sockets
→ ok, non-empty listeners with numeric localPort and pid

wg-helper.exe clipboard-once
→ {"ok":true,"skipped":false,"sequenceNumber":…,"text":…}   exit 0
```

Launcher lifecycle (`127.0.0.1:3016`, temporary `WONDERGUARD_HOME`, `--no-open`):

```text
GET /api/health?nonce=pass8c  → 200 {"ok":true,"nonce":"pass8c"}
runtime-state.json            → port 3016, sessionTokenHash /^[0-9a-f]{64}$/, no raw token
second instance               → exit 0 (named Mutex, no second server)
GET / after second instance   → 403 (token guard active), health still 200
taskkill /F /PID <launcher>   → Job Object closes, http=000 on 3016
```

Port teardown:

```text
3001=000 3002=000 3003=000 3004=000 3005=000 3006=000 3007=000 3008=000
3009=000 3010=000 3011=000 3012=000 3013=000 3014=000 3015=000 3016=000
```

Commit and push:

```text
[main e307b86] feat(pass-8c): add C# 5 WonderGuard.exe launcher, wg-helper.exe, native build bridge, and README sync
 11 files changed, 3093 insertions(+), 42 deletions(-)
   0524f0b..e307b86  main -> main
Everything up-to-date   (tags)
## main...origin/main
```

Not verified: this host's Smart App Control is Off, so the enforcement message is unexercised; no browser
launch is automated (every run passes `--no-open`); `clipboard-watch` has no automated case because it
needs a second process to change the clipboard. `streams` and `verify-trust` are read-only queries and were
run against real Windows files, not fixtures.

---

## 9. Pass 9 Verification Evidence

```text
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0   (--max-warnings=0)
npm run build:native → BUILD_NATIVE_EXIT=0
npm run build        → BUILD_EXIT=0

npx vitest run
→ Test Files  25 passed (25)
  Tests  378 passed (378)

npx playwright test
→ 82 passed (39.6s)   (42 existing + 40 new)
```

Accessibility, measured with `AxeBuilder` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) at
`1440×900` and `375×812`:

```text
/          → 0 critical, 0 serious
/apps      → 0 critical, 0 serious
/paste     → 0 critical, 0 serious
/pc        → 0 critical, 0 serious
/downloads → 0 critical, 0 serious
/email     → 0 critical, 0 serious
/status    → 0 critical, 0 serious
palette open, drawer open → 0 critical, 0 serious
```

Behavioural evidence: six primary links carry `aria-current="page"` on their own route; the rail toggles
`aria-expanded` and persists `wonderguard.rail.collapsed.v1`; `Ctrl+K` opens the palette, filters
`secrets` and navigates to `/secrets` on Enter; `Escape` closes the drawer and restores the menu
button; five home cards expose only the five permitted state words; `Technical details` expands.

Forced colours (`page.emulateMedia({ forcedColors: "active" })`): five badge states measured as
`double`, `dashed`, `solid`, `dotted`, `dashed` with non-zero border widths, and the active nav link
keeps a visible outline.

Port teardown:

```text
3001=000 ... 3016=000 3017=000
```

Commit and push:

```text
[main dde9322] feat(pass-9): build zero-jargon command centre shell, Ctrl+K palette, and axe accessibility gates
 32 files changed, 2691 insertions(+), 88 deletions(-)
   edf1424..dde9322  main -> main
Everything up-to-date   (tags)
## main...origin/main
```

Not verified: no Wave 2 engine exists yet, so `/paste`, `/pc`, `/downloads` and `/email` correctly show
`Not Checked Yet`; their check buttons answer with that status and change nothing. No screen-reader
session was run; the accessibility claim is axe plus keyboard and focus assertions, not a human audit.

---

## 10. Pass 10 Verification Evidence

```text
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0   (--max-warnings=0)
npm run build:native → BUILD_NATIVE_EXIT=0
npm run build        → BUILD_EXIT=0

npx vitest run
→ Test Files  27 passed (27)
  Tests  422 passed (422)   (378 prior + 44 Pass 10)

npx playwright test
→ 82 passed (41.5s)   (unchanged; no E2E work in this pass)
```

Focused new suites:

```text
tests/unit/modules/clip-engine.test.ts      → 33 passed
tests/unit/cli/wonderguard-clip-cli.test.ts → 11 passed
```

CLI smoke, isolated `WONDERGUARD_HOME`, real standard input:

```text
printf 'hello world' | wonderguard scan-text
→ exit 0, "No problems found."

printf 'mshta https://evil.example/x.hta' | wonderguard scan-text --json
→ exit 1, findings[0].ruleId WG-CLIP-005, severity critical

wonderguard inspect-url https://github.com/vercel/next.js
→ exit 0, "No problems found."

wonderguard inspect-url 'https://accounts.google.com@evil.example/login'
→ exit 1, Important — A link pretending to be another site (WG-CLIP-009)

printf '' | wonderguard scan-text
→ exit 2, "...the input was empty"
```

The real `%LOCALAPPDATA%\WonderGuard` was not written by the smoke; the watcher's persistence tests use
a `mkdtemp` home and `readModuleEvents` with an explicit `WONDERGUARD_HOME`.

Port teardown:

```text
3001–3018 → http=000
```

Commit and push:

```text
[main dbf046e] feat(pass-10): add Module 2 clip clipboard/URL inspection engine, HMAC dedupe, and CLI commands
 14 files changed, 2587 insertions(+), 47 deletions(-)
   888ceee..dbf046e  main -> main
Everything up-to-date   (tags)
## main...origin/main
```

Not verified: no live clipboard was watched during the gates (tests inject pollers); `/paste` still
shows `Not Checked Yet` until Pass 11; the URL inspector performs no network request, so redirect-based
phishing stays out of scope. One native lifecycle test timed out once because a stale `WonderGuard.exe`
(PID 376) held the single-instance mutex; its tree was cleared and the suite passed with no native
change.

---

## 11. Where the Rest Lives

| Document | Contents |
| --- | --- |
| `PASS_ARCHIVE.md` | Passes 0–6.3: execution logs, deliverables, dates, commit SHAs, verbatim gate output |
| `ARCHITECTHANDOFF.md` | Locked 26-pass roadmap, invariants, contracts, skill manifest, active pass snapshot |
| `PRD.md` | Product definition, zero-jargon standard, module acceptance criteria, non-goals |
| `THREAT_MODEL.md` | Trust boundaries, in-scope threats, explicit out-of-scope disclosure, residual risk |
| `HANDOFF.md` | Operating rules, environment, skill matrix, port table, active execution logs |
