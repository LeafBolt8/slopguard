# Wonder Guard — Status

Current pass: **Pass 7.5 — COMPLETE (Read-Only Windows 11 Environment Spike)**.
Last completed pass: **Pass 7.5 — COMPLETE**.
Next pass: **Pass 8a — Core Contracts & Security Kernels, `127.0.0.1:3014`, `LOCKED`**.
Package manager: `npm`. Repository root: `C:\Projects\wonderguard`.
Historical Passes 0–6.3: `PASS_ARCHIVE.md` (verbatim logs, gate output and commit SHAs).

---

## 1. Roadmap and Port Allocation

Ports are sequential and exclusive: each pass binds its own port, verifies it answers, then tears it
down. A port left listening after a pass is a gate failure, reported as `http=000` only after confirmed
teardown. Passes 0, 2, 3, 7 and 7.5 have no served HTTP surface; their port is verified closed.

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
| 8a | 3014 | Core contracts and security kernels | `LOCKED` — next |
| 8b | 3015 | Unified `wonderguard` CLI, migration, `doctor`, install manifest | `LOCKED` |
| 8c | 3016 | `WonderGuard.exe` launcher and `wg-helper.exe` (C# 5) | `LOCKED` |
| 9 | 3017 | Zero-jargon command centre with `Ctrl+K` and axe gates | `LOCKED` |
| 10–12 | 3018–3020 | `clip` — Copy & Paste: engine, UI, E2E | `LOCKED` |
| 13–15 | 3021–3023 | `host` — PC & Startup: engine, UI, E2E | `LOCKED` |
| 16–18 | 3024–3026 | `drop` — Downloads & Files: engine, UI, E2E | `LOCKED` |
| 19–21 | 3027–3029 | `mail` — Email Checker: engine, UI, E2E | `LOCKED` |
| 22 | 3030 | Correlation, agent-config auditor, hygiene tile, `demo` | `LOCKED` |
| 23 | 3031 | CI, module-boundary gate, fuzzing, SBOM, portfolio README | `LOCKED` |

Every deliverable and exit gate per pass is defined once in `ARCHITECTHANDOFF.md` Section A.2.

---

## 2. Active Pass Deliverables

### Pass 6.4 — Project Status tab and plain-English telemetry

Delivered: `getProjectsProtectionStatus` (hook generation, `AGENTS.md` rule, scan age, `package.json`
drift), `GET /api/project/status`, `/status` per-project cards with Protect/Refresh, five-tab
plain-English navigation, and a revamp of `/`, `/supply-chain`, `/secrets` and `/benchmark` so everyday
language leads and every rule id, weight, score and digest remains available. `DEFAULT_UI_PORT` `3010`.

Gate: 205 unit tests, 40 E2E on `127.0.0.1:3010`, `tsc` / lint / build exit `0`, zero inline hex, zero
overflow at both viewports. Not verified then: the Protect/Refresh buttons were never clicked in E2E,
because a click runs a live audit against real project folders.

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

Delivered: measured host facts in `ARCHITECTHANDOFF.md` Section H and pass log in `HANDOFF.md` §10. No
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

---

## 3. Pass Log

| Pass | Date | Status | Evidence |
| --- | --- | --- | --- |
| 6.4 | 2026-12-06 | `COMPLETE` | 205 unit + 40 E2E green on `3010`; `tsc`/lint/build exit 0; zero inline hex; `3001–3010 http=000` |
| 6.5 | 2026-12-06 | `COMPLETE` | 208 unit (15 files) + 42 E2E green on `3011`; red-first 3-case reproduction; `3001–3011 http=000` |
| 7 | 2026-12-06 | `COMPLETE` | 79 skills mirrored with identical hashes; 0 hidden characters in executable code; Sections A–G present; zero placeholders; no `.tmp-*`; `3001–3012 http=000`; 208 Vitest still green |
| 7.5 | 2026-12-06 | `COMPLETE` | `csc.exe` C# 5 compile exit 0 in `1018 ms`; SAC `0`; Defender left the probe binary intact; PS cold start median `1004 ms`; profiles OneDrive-redirected and absent; `CurrentUser RemoteSigned`; `PROBE_TEMP_CLEANED=YES`; Sections A–H; `3001–3013 http=000`; 208 Vitest green |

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

## 6. Where the Rest Lives

| Document | Contents |
| --- | --- |
| `PASS_ARCHIVE.md` | Passes 0–6.3: execution logs, deliverables, dates, commit SHAs, verbatim gate output |
| `ARCHITECTHANDOFF.md` | Locked 26-pass roadmap, invariants, contracts, skill manifest, active pass snapshot |
| `PRD.md` | Product definition, zero-jargon standard, module acceptance criteria, non-goals |
| `THREAT_MODEL.md` | Trust boundaries, in-scope threats, explicit out-of-scope disclosure, residual risk |
| `HANDOFF.md` | Operating rules, environment, skill matrix, port table, active execution logs |
