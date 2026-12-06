# SlopGuard — Architecture Handoff

Repository: `C:\Projects\slopguard`
Platform: Windows 11, Git Bash, Node.js 24.22.0, npm 11.19.1
Package manager: `npm` (locked — no pnpm, yarn or bun lockfiles in this repository)
Document status: Pass 6.5 complete — `/status` shell-guard state sync. Authoritative for the
whole roadmap and for handover.

---

## Verified Skill Inventory (read this first)

`ls -1 .agents/skills` on disk returns exactly **76** folders — the same 76 Xavi's Explorer screenshots
show, with zero drift. This comma-separated list is the canonical set for every session; Section A.3
holds the same names one per line, and A.4 maps each folder to the passes it governs.

```
agent-security-audit, ask-matt, audit-ai-design-slop, brainstorming, chief-of-staff, claude-handoff,
code-review, code-review-security, codebase-design, diagnosing-bugs, diagnosing-superpowers,
differential-review, dispatching-parallel-agents, domain-modeling, executing-plans,
finishing-a-development-branch, frontend-design, git-guardrails-claude-code, grill-me, grill-with-docs,
grilling, handoff, humanizer, implement, implement-spec, improve-codebase-architecture, loop-me,
migrate-to-shoehorn, no-ai-design-slop, nodejs-cli-best-practices, playwright-best-practices,
playwright-cli, pr, property-based-testing, prototype, receiving-code-review, requesting-code-review,
research, retro, scaffold-exercises, secrets-detection-patterns, security-best-practices, security-review,
security-threat-model, setup-matt-pocock-skills, setup-pre-commit, setup-ts-deep-modules, sharp-edges,
skill-scanner, software-factory, stride-analysis-patterns, subagent-driven-development,
systematic-debugging, tdd, teach, test-driven-development, to-questionnaire, to-spec, to-tickets, triage,
using-git-worktrees, using-superpowers, vercel-composition-patterns, vercel-react-best-practices,
verification-before-completion, wait-what, wayfinder, web-design-guidelines, webapp-testing, wizard,
writing-beats, writing-for-agents, writing-fragments, writing-plans, writing-shape, writing-skills
```

Count check: 31 + 31 + 13 = 75 from the three screenshots plus `writing-skills` = 76, identical to
`ls -1 .agents/skills | wc -l`. No folder on disk is missing from the screenshots and no screenshot
folder is missing from disk.

---

## Section A — Boot Instructions, Locked Roadmap & Verified Skill Inventory

### A.1 Xavi Cold-Start Boot Instructions

Two roles drive this project and they never blur.

**Xavi — Lead Software Architect.** Issues every unit of work as a 4-section specification:
1. Scope — exactly what will exist after the pass and what will not.
2. Contracts — schemas, function signatures, CLI surface, exit codes and invariants.
3. Verification gates — the literal commands whose output proves the pass is done.
4. Handback — the files touched, the measured results and the open decisions.

Xavi does not run terminal commands and does not author application code directly. Xavi reviews
specs against invariants, rejects work that fails a gate, and locks the next pass.

**Iniesta / Freebuff — Windows 11 Terminal Executor.** Executes the specification literally.
Iniesta creates files, runs `npm`/`git`/`npx` commands, runs the Vitest and Playwright gates,
performs the Playwright UI audit in Pass 4, records measured evidence verbatim, and updates
`ARCHITECTHANDOFF.md`, `STATUS.md` and `HANDOFF.md` at the end of every pass.

**Cold-start sequence for any new session (run in this order):**
1. Read `ARCHITECTHANDOFF.md` Section A–E, then `STATUS.md`, then `HANDOFF.md`.
2. Confirm the working directory is `C:\Projects\slopguard` and that `.agents/skills/` contains the
   inventory in A.3. Do not invent skill folder names.
3. Read the current pass row in `STATUS.md` and open with a `Load skills:` first line naming only
   verified folders from A.3.
4. Re-run the verification gates for the current pass before writing code. A pass that cannot
   reproduce its own gates is not complete.
5. Never begin a pass while the previous pass row is not `COMPLETE`.

### A.2 Locked Pass 0 → Pass 5 Roadmap

Pass numbers, ports and deliverables below are locked. Scope may only be reduced by Xavi in writing.

**Pass 0 (Current) — Documentation and Environment Foundation.**
Repo bootstrap, Git LF configuration, PowerShell skill installation and self-audit, verified
`.agents/skills/` inventory, threat model, schemas, and CLI contracts. Documentation only — no
`package.json`, no Next.js scaffold, no `src/` application code.

**Pass 1 (`127.0.0.1:3001`) — Repository Scaffold and Design Foundation.**
Repository scaffold with `npm` locked. Next.js 16 + React 19 + TypeScript with `strict: true`,
`forceConsistentCasingInFileNames: true` and zero `any`. Tailwind CSS v4. Vitest configured with
`exclude: [".agents/**", ".claude/**"]`. Playwright installed and configured. ESLint run with
`--max-warnings=0`. Theme tokens in `src/lib/constants/theme.ts`, security constants in
`src/lib/constants/security.ts`, core types in `src/types/slopguard.ts`, atomic `.slopguard/audit.json`
store in `src/lib/store/audit-store.ts`, and a baseline App Router shell serving `/`, `/supply-chain`,
`/secrets`, `/benchmark`.

**Pass 2 (`127.0.0.1:3002`) — CLI Supply-Chain and Slopsquatting Scanner.**
`slopguard check <pkg...>` and `slopguard audit`, argument parsing via `node:util` `parseArgs`, clean
`stdout`/`stderr` separation, injectable `RegistryClient` (live npm registry adapter with strict URL
and package-name validation, plus a deterministic offline mock adapter), Levenshtein typosquat
detector against `TOP_NPM_CORPUS`, ReDoS-safe lifecycle script analyzer, and `.slopguard/audit.json`
persistence.

**Pass 3 (`127.0.0.1:3003`) — Staged Git Secret and `.env` Gatekeeper.**
`slopguard scan-staged` and `slopguard install-hook`. Inspects `git diff --cached` and staged
filenames with injection-safe `execFileSync('git', [...], { shell: false })`. Regex rules
`SG-SEC-001`..`SG-SEC-010` with input length caps, Shannon entropy detection, mandatory `4...4`
redaction, and POSIX `.git/hooks/pre-commit` installation.

**Pass 4 (`127.0.0.1:3004`) — Local Audit and Red-Team Benchmark Dashboard.**
`slopguard ui` bound strictly to `127.0.0.1`. React 19 compound components for Posture Overview
(`/`), Supply-Chain Inspector (`/supply-chain`), Redacted Secret Gatekeeper Log (`/secrets`) and
Red-Team Benchmark Runner (`/benchmark`). All untrusted npm metadata is escaped at render time.

**Pass 5 (`127.0.0.1:3005`) — Adversarial Benchmark Suite and Portfolio Delivery.**
60-fixture deterministic adversarial benchmark suite in `tests/security/`, reproducible benchmark
report generator writing `.slopguard/benchmark-report.json`, and a portfolio-grade `README.md` with
architecture diagrams, CLI reference and benchmark metrics.

### A.3 Verified `.agents/skills/` Inventory

Captured from `ls -1 .agents/skills` on the Windows 11 host after all installs completed.
76 entries, verbatim and in sort order:

```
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

`.claude/skills/` holds the same 76 folders; `--copy` installed into both directories, so no
post-install reconciliation copy was required.

**Screenshot reconciliation (Pass 2 pre-flight).** `.agents/skills/` was compared folder-by-folder
against Xavi's three Explorer screenshots of `C:\Projects\slopguard\.agents\skills`. Screenshot 1 =
31 folders (`agent-security-audit` … `playwright-best-practices`), screenshot 2 = 31 folders
(`playwright-cli` … `using-superpowers`), screenshot 3 = 13 folders (`vercel-composition-patterns` …
`writing-shape`). That is 75 visible folders, plus `writing-skills` present on disk, for **76 total** —
exactly what `ls -1 .agents/skills` returns. Reconciliation result: **no additions, no removals, no
renames**.

Source of each group: `obra/superpowers` (15), `mattpocock/skills` (39), `vercel-labs/agent-skills`
(3 selected), `anthropics/skills` (2 selected), `microsoft/playwright-cli` (1), `currents-dev/playwright-best-practices-skill`
(1), `blader/humanizer` (1), `mengto/skills` (2 anti-slop), `trailofbits/skills` (3 selected),
`openai/skills` (2 selected), `getsentry/skills` (2 selected), `lirantal/nodejs-cli-apps-best-practices` (1),
`wshobson/agents` (1), `redhatproductsecurity/prodsec-skills` (1), `owasp/secure-agent-playbook` (2).

Two requested names do not exist upstream and were therefore not installed: `insecure-defaults`
(absent from `trailofbits/skills`; its list returns no such skill) and any repo-level skill inside
`microsoft/playwright-cli` other than `playwright-cli` and `dev` (only `playwright-cli` was installed).

### A.4 Skill Usage Matrix

Every verified folder mapped to the passes where it governs the work. `0–5` means all passes.

| Skill folder | Applies to |
| --- | --- |
| agent-security-audit | 0, 4 |
| ask-matt | 0 |
| audit-ai-design-slop | 1, 4 |
| brainstorming | 0, 1, 4 |
| chief-of-staff | 0–5 |
| claude-handoff | 0 |
| code-review | 2, 3, 4, 5 |
| code-review-security | 2, 3, 4 |
| codebase-design | 1 |
| diagnosing-bugs | 1–5 |
| diagnosing-superpowers | 0, 5 |
| differential-review | 2, 3, 5 |
| dispatching-parallel-agents | 2–5 |
| domain-modeling | 1 |
| executing-plans | 1–5 |
| finishing-a-development-branch | 5 |
| frontend-design | 1, 4 |
| git-guardrails-claude-code | 3 |
| grill-me | 0 |
| grill-with-docs | 0, 1 |
| grilling | 0 |
| handoff | 0–5 |
| humanizer | 5 |
| implement | 1–5 |
| implement-spec | 1–5 |
| improve-codebase-architecture | 1, 4 |
| loop-me | 0 |
| migrate-to-shoehorn | 2 |
| no-ai-design-slop | 1, 4 |
| nodejs-cli-best-practices | 2, 3 |
| playwright-best-practices | 4, 5 |
| playwright-cli | 4, 5 |
| pr | 5 |
| property-based-testing | 2, 3, 5 |
| prototype | 1, 4 |
| receiving-code-review | 2–5 |
| requesting-code-review | 2–5 |
| research | 0–4 |
| retro | 5 |
| scaffold-exercises | not scheduled |
| secrets-detection-patterns | 3 |
| security-best-practices | 1, 2, 3, 4 |
| security-review | 2, 3, 5 |
| security-threat-model | 0, 2, 3 |
| setup-matt-pocock-skills | 0 |
| setup-pre-commit | 3 |
| setup-ts-deep-modules | 1 |
| sharp-edges | 2, 3 |
| skill-scanner | 0 |
| software-factory | 0 |
| stride-analysis-patterns | 0, 2, 3 |
| subagent-driven-development | 2–5 |
| systematic-debugging | 1–5 |
| tdd | 1–5 |
| teach | 5 |
| test-driven-development | 1–5 |
| to-questionnaire | 0 |
| to-spec | 0, 1 |
| to-tickets | 0, 1 |
| triage | 0 |
| using-git-worktrees | 1 |
| using-superpowers | 0–5 |
| vercel-composition-patterns | 1, 4 |
| vercel-react-best-practices | 1, 4 |
| verification-before-completion | 0–5 |
| wait-what | 0–5 |
| wayfinder | 0 |
| web-design-guidelines | 1, 4 |
| webapp-testing | 4, 5 |
| wizard | 0, 3 |
| writing-beats | 5 |
| writing-for-agents | 0, 5 |
| writing-fragments | 5 |
| writing-plans | 0, 1 |
| writing-shape | 5 |
| writing-skills | 0 |

`scaffold-exercises` ships with the `mattpocock/skills` bundle but has no SlopGuard workload; it is
retained and deliberately unscheduled.

### A.5 2-Strike Rule and Prompt Writing Rules

**2-Strike Rule (mandatory halt).** If any command or verification gate fails twice in a row, the
executor stops immediately and issues a halt report containing:
1. The exact command as typed, unmodified.
2. The exit code.
3. The raw `stderr` and `stdout` verbatim, without summarizing or paraphrasing.
4. Every file path touched on disk during the attempt.
Then the executor waits for Xavi. No third attempt, no workaround, no silent retry with different
flags. A retry that changes the command counts as a new attempt and resets nothing: the halt still
requires Xavi's decision.

**Prompt writing rules.**
1. Every executor prompt opens with a single first line: `Load skills: <folder>, <folder>, ...`
   naming only folders that exist in `.agents/skills/`. A first line is mandatory even when the
   answer is `Load skills: none`.
2. Never invent, abbreviate, respell or guess a skill folder name. Copy it from A.3.
3. Zero magic numbers. Every threshold, weight, cap and timeout lives in a named exported constant
   (`src/lib/constants/security.ts`, `EXIT_CODES`, `RISK_THRESHOLDS`, `SUPPLY_CHAIN_WEIGHTS`,
   `ENTROPY_CONFIG`). Inline numeric literals in scanners, scoring or redaction are a gate failure.
4. Every port check ends with teardown confirmation, and a dead port is reported as `http=000`,
   never as a pass.
5. Specifications state acceptance as literal commands plus expected observable output, so the
   executor can prove completion without interpretation.
6. Evidence over assertion: a pass is complete only when its gate output is pasted verbatim into
   `STATUS.md`.

---

## Section B — Immutable Security, Scoring, Redaction & Determinism Invariants

These invariants are constitutional. They may not be relaxed by a later pass, and no agent may edit
them without Xavi's written amendment.

### B.1 Secret Redaction Invariant

`redactSecret(raw)` is the only function permitted to render secret material for any output surface.

- `raw.length <= 8` → returns the literal `"********"`.
- `raw.length > 8` → returns `${raw.slice(0, 4)}...${raw.slice(-4)}` (first four, three dots, last four,
  expressed in specification shorthand as `4...4`).

Raw secrets must never be written to `stdout`, `stderr`, `.slopguard/audit.json`, benchmark reports or
test snapshots. Findings persist the rule id, the file path, the line number and the redacted preview
only. `SecretFinding.rawValue` does not exist; verification of redaction is done by asserting the raw
value is absent from serialized output.

### B.2 Subprocess, SSRF and Path Hardening Invariant

- Every `git` invocation uses an argument array: `execFileSync('git', ['diff', '--cached', ...], { shell: false })`.
  No string interpolation into a shell, ever. `shell: true` and `execSync` with interpolated paths are
  prohibited.
- npm package names are validated against npm naming rules before any URL is built: length 1–214,
  lowercase alphanumeric plus `-`, `_`, `.`, `@`, `/` for scopes, no leading `.` or `_`, no uppercase,
  no encoded characters, no protocol or path separators beyond a single scope slash.   Only after
  validation is the URL constructed as `https://registry.npmjs.org/<encodeURIComponent(encodedPkg)>`.
  An invalid name is a **usage error**: it is rejected locally before any network call and exits `2`
  (`RUNTIME_ERROR`), because the input was unusable rather than the repository being unsafe. A `404`
  from the registry is the different outcome — that is a `POLICY_VIOLATION` (exit `1`).
- File inspection resolves each candidate with `path.resolve(repoRoot, candidate)` and rejects any
  result that does not start with the resolved `repoRoot` plus a separator. `..` traversal, absolute
  paths outside the root, UNC paths and symlinks escaping the root are blocked.
- Registry responses are parsed as JSON with a size cap; the client never follows redirects to a host
  other than the registry origin.

### B.3 ReDoS and Fixture Preservation Invariant

- Every regex scanner enforces `MAX_SCAN_LINE_LENGTH = 4096`. Lines longer than the cap are truncated
  before matching and the truncation is recorded, so a hostile single-line file cannot stall a scan.
- Rule patterns must be linear: no nested quantifiers (`(a+)+`), no overlapping alternation under a
  star, no unbounded lookbehind. Entropy scanning runs over a bounded window, not the whole file.
- `tests/security/**` fixtures contain intentionally malicious payloads (fake keys, hostile lifecycle
  scripts, traversal paths, catastrophic-backtracking lines). They are test inputs and must never be
  "fixed", sanitized, re-encoded or deleted by a security-review agent, formatter or linter autofix.
  A review finding against a fixture is a false positive by definition and is answered by pointing at
  this invariant.
- Secret-shaped literals in fixtures are **assembled at runtime** from fragments
  (`assemble("ghp_", "9f8e…", "987654")`) rather than written contiguously in source. This is what
  keeps GitHub push protection quiet and stops SlopGuard's own pre-commit hook from blocking the
  repository that ships the benchmark. A fixture that needs a new secret adds fragments, never a
  literal blob.

### B.4 Offline Test Determinism Invariant

- Every network-capable scanner accepts an injected `RegistryClient` interface
  (`fetchPackageMetadata(name)`, `fetchDownloads(name)`, `fetchMaintainers(name)`). Production wires
  the live adapter; tests wire the deterministic mock.
- Vitest suites run 100% offline: zero live HTTP, zero DNS, zero clock dependence. Time-dependent
  rules (`NEW_PACKAGE_AGE`) take an injected `now` value.
- Vitest excludes `.agents/**` and `.claude/**` so installed skills are never collected as tests.
- A test that requires the network is rewritten to use the mock adapter or it is not merged.

### B.5 Atomic Persistence Invariant

`.slopguard/audit.json` is only ever replaced atomically:
1. Serialize the full new store to a **unique** temp file in the same directory:
   `.slopguard/audit.json.tmp.<pid>.<counter>`. Two concurrent writers (an editor's task runner and
   the dashboard) can then never truncate each other's payload.
2. `fs.renameSync(tempFile, '.slopguard/audit.json')`, retried up to
   `ATOMIC_RENAME_MAX_RETRIES = 5` times with a linear `ATOMIC_RENAME_BACKOFF_MS = 15` backoff while
   the error is `EPERM` or `EBUSY` — Windows refuses to replace a file another process holds open.
   After the last attempt the temp file is removed and the error is re-thrown rather than swallowed.

Same-directory rename guarantees the swap is atomic on NTFS and POSIX. A crash leaves either the old
complete file or the new complete file, never a truncated one. A stray `.slopguard/audit.json.tmp`
found at rest indicates an interrupted write and is discarded on load. `supplyChainScans` and
`secretScans` are capped at `MAX_AUDIT_RECORDS = 500`, dropping the oldest records first. Benchmark
runs are capped at the most recent 20.

### B.6 Windows 11 and TypeScript Hygiene Invariant

- `strict: true`, `forceConsistentCasingInFileNames: true`, zero explicit `any` (use `unknown` plus
  narrowing). `@typescript-eslint/no-explicit-any` is an error, not a warning.
- Zero inline hex colors in `.tsx` files. Components import tokens from `theme.ts`. A hex literal
  anywhere outside `src/lib/constants/theme.ts` fails review.
- Every path under `/public/**` is strictly lowercase, referenced with exact case in code, because
  Windows is case-insensitive while the deployment target is not.
- Dev servers bind strictly to `127.0.0.1`. Binding `0.0.0.0` is a violation: it triggers a Windows
  Defender Firewall prompt and exposes a local security dashboard to the LAN.
- Paths are handled with `node:path`, never with hand-built separators; line endings in the repo are
  LF via `.gitattributes` regardless of `core.autocrlf`.

---

## Section C — Design System Tokens & Public Asset Manifest

### C.1 Semantic Token Contract — `src/lib/constants/theme.ts`

The palette is "Obsidian SOC": dark-first, low-chroma slate surfaces with restrained signal accents,
built for reading long scan tables on a laptop at night. These are the only permitted hex values in
the repository; every value is exported as a named constant and consumed by Tailwind theme
extensions and component styles.

| Token | Hex | Role |
| --- | --- | --- |
| `BG_CANVAS` | `#0B0E14` | Page background, the deepest layer |
| `BG_SURFACE` | `#11151F` | Cards, table bodies, panels |
| `BG_ELEVATED` | `#1A2030` | Popovers, sticky headers, selected rows |
| `BORDER_SUBTLE` | `#232A3B` | Default 1px separators and table rules |
| `BORDER_STRONG` | `#39425A` | Focus rings, active tab underline, emphasized edges |
| `TEXT_PRIMARY` | `#E6EAF2` | Headings, primary values, package names |
| `TEXT_SECONDARY` | `#A7B0C0` | Body copy, secondary columns |
| `TEXT_MUTED` | `#6C7689` | Timestamps, rule ids, help text, disabled states |
| `ACCENT_PRIMARY` | `#4C8DFF` | Primary actions, links, active navigation |
| `STATUS_PASS` | `#3FB950` | Pass verdicts, clean scans, allowed env files |
| `STATUS_WARN` | `#D29922` | Medium risk, advisory findings, degraded signals |
| `STATUS_BLOCK` | `#F85149` | Policy violations, blocked commits, critical risk |
| `STATUS_INFO` | `#39C5CF` | Informational badges, offline indicators, neutral metrics |

Contract rules:
1. `theme.ts` exports the object `THEME_TOKENS` typed `as const`, plus individual named exports.
2. No component, CSS module, Tailwind config or test asserts a raw hex string; tests reference tokens.
3. `STATUS_*` values are the only colors permitted for verdict badges, and each maps to exactly one
   `RiskSeverity` plus `PASS`/`BLOCK` outcome.
4. Contrast: `TEXT_PRIMARY` on `BG_SURFACE` and `STATUS_BLOCK` on `BG_SURFACE` both clear WCAG AA for
   normal text; `TEXT_MUTED` is reserved for non-essential text.
5. Dark-first: no light theme ships in Pass 1–5. A light theme would be an additive change requiring a
   new token set, not a runtime inversion.

### C.2 `/public/**` Asset Manifest

Strictly lowercase filenames, no spaces, no uppercase, no extension variants:

| Path | Purpose | Notes |
| --- | --- | --- |
| `/public/favicon.ico` | Browser tab icon | 32x32 multi-size ICO, served from the app root |
| `/public/logo-shield.svg` | Shield mark used in the app header and README | Inline-safe SVG, `currentColor` where possible, no embedded scripts or external references |

Only these two assets are declared. Any additional asset requires an amendment to this manifest so the
case-sensitivity gate and the deploy manifest stay in sync.

---

## Section D — Complete TypeScript Schemas, CLI Exit Codes, Scoring Rules, Secret Rules & Route Map

### D.1 CLI Commands and Exit Codes

```
slopguard check <pkg...> [--offline] [--json]
slopguard audit [--manifest <path>] [--offline] [--json]
slopguard scan-staged [--json]
slopguard install-hook [--force]
slopguard ui [--port <number>]
```

| Command | Behavior | `stdout` | `stderr` |
| --- | --- | --- | --- |
| `check` | Scores one or more package names against supply-chain signals | Human table, or JSON with `--json` | Diagnostics and errors only |
| `audit` | Reads a manifest (`package.json` by default) and scores every dependency | Summary table, or JSON | Diagnostics only |
| `scan-staged` | Scans `git diff --cached` for blocked files and secret rules | Findings, or JSON | Diagnostics only |
| `install-hook` | Writes a POSIX `pre-commit` hook to `.git/hooks` | Confirmation path | Errors only |
| `ui` | Starts the dashboard on `127.0.0.1` | Local URL | Errors only |

`EXIT_CODES`:

```ts
export const EXIT_CODES = {
  PASS: 0,
  POLICY_VIOLATION: 1,
  RUNTIME_ERROR: 2,
} as const;

export type ExitCode = (typeof EXIT_CODES)[keyof typeof EXIT_CODES];
```

- `0` `PASS` — scan completed and nothing crossed `RISK_THRESHOLDS.BLOCK_MIN`, or the staged set is clean.
- `1` `POLICY_VIOLATION` — a genuine finding crossed the block threshold, or a blocked staged file was
  detected. This is a normal, expected outcome and must not print a stack trace.
- `2` `RUNTIME_ERROR` — invalid arguments, unreadable manifest, git failure, malformed registry payload,
  or any unexpected throw. Always accompanied by a single-line actionable message on `stderr`.

`--json` output is a single JSON document on `stdout` and nothing else; all logs move to `stderr`.
`--offline` forces the mock `RegistryClient` and must produce byte-identical results across runs.

### D.2 Supply-Chain Risk Scoring Constants

Score is clamped to `[0, 100]` after summing triggered weights; signals are independent and additive.

```ts
export const RISK_THRESHOLDS = {
  LOW_MAX: 24,
  MEDIUM_MAX: 59,
  HIGH_MAX: 79,
  CRITICAL_MIN: 80,
  BLOCK_MIN: 60,
} as const;

export const SUPPLY_CHAIN_WEIGHTS = {
  NON_EXISTENT_PACKAGE: 95,
  DANGEROUS_LIFECYCLE_SCRIPT: 45,
  TYPOSQUAT_PROXIMITY: 35,
  NEW_PACKAGE_AGE: 25,
  LOW_WEEKLY_DOWNLOADS: 20,
  SINGLE_MAINTAINER: 10,
  MISSING_REPOSITORY: 10,
} as const;
```

| Signal | Weight | Trigger |
| --- | --- | --- |
| `NON_EXISTENT_PACKAGE` | 95 | Registry returns HTTP 404 — the slopsquatting target signal |
| `DANGEROUS_LIFECYCLE_SCRIPT` | 45 | `preinstall`/`install`/`postinstall` body matches `curl`, `wget`, `bash`, `sh`, `powershell`, `pwsh`, `cmd.exe`, `eval`, `Function(`, `child_process`, `Buffer.from`, `process.env` |
| `TYPOSQUAT_PROXIMITY` | 35 | Levenshtein distance `1` or `2` against a name in `TOP_NPM_CORPUS` |
| `NEW_PACKAGE_AGE` | 25 | `ageDays < 30` |
| `LOW_WEEKLY_DOWNLOADS` | 20 | `weeklyDownloads < 100` |
| `SINGLE_MAINTAINER` | 10 | `maintainerCount <= 1` |
| `MISSING_REPOSITORY` | 10 | `hasRepository === false` |

Severity mapping: `0–24` `LOW`, `25–59` `MEDIUM`, `60–79` `HIGH`, `80–100` `CRITICAL`. Because
`BLOCK_MIN = 60`, any finding at `HIGH` or above exits `1`. A non-existent package alone scores 95 and
is always `CRITICAL`; it is reported alone, because there is no metadata left to judge.

The lifecycle analyzer never runs a regex over untrusted script text. It splits the body on line
breaks, truncates each line at `MAX_SCAN_LINE_LENGTH`, lowercases it, and uses `String.includes` — a
linear scan with no backtracking. A finding stores `scriptName`, `pattern` and `line` only, never the
script text, so nothing from a hostile manifest can reach `.slopguard/audit.json`.

Adapter limits added in Pass 2 (`src/lib/constants/security.ts`):

```ts
export const MAX_REGISTRY_RESPONSE_BYTES = 67_108_864;                   // streaming cap, then disconnect
export const REGISTRY_REQUEST_TIMEOUT_MS = 5_000;                       // per request
export const MOCK_REGISTRY_REFERENCE_DATE = "2026-11-30T00:00:00.000Z"; // offline replay clock
export const MS_PER_DAY = 86_400_000;
```

`--offline` scores package age against `MOCK_REGISTRY_REFERENCE_DATE` instead of the wall clock, which
is what makes an offline report byte-identical on any day. Mock fixture dates are expressed as “days
before the reference instant”, so the young-package fixture cannot drift out of its band over time.

### D.3 Secret and `.env` Gatekeeper Rules

```ts
export const BLOCKED_STAGED_FILES = {
  patterns: [".env", ".env.*", "*.pem", "*.key", "*.p12", "*.pfx", "id_rsa", "id_ed25519"],
  allowlist: [".env.example", ".env.sample", ".env.template"],
} as const;

export const ENTROPY_CONFIG = {
  ENTROPY_MIN_LENGTH: 20,
  ENTROPY_THRESHOLD_BITS: 3.8,
  MAX_SCAN_LINE_LENGTH: 4096,
} as const;
```

Blocked filenames match by basename at any depth. Allowlisted names are excluded before matching, so
`.env.example` is always committable. A blocked staged file is an immediate `POLICY_VIOLATION`
regardless of content.

| Rule | Name | Detects |
| --- | --- | --- |
| `SG-SEC-001` | Private Keys | `-----BEGIN (RSA|EC|OPENSSH|DSA|PGP) PRIVATE KEY-----` blocks |
| `SG-SEC-002` | AWS Keys | `AKIA`/`ASIA` access key ids with a 16-char secret companion, and `aws_secret_access_key` assignments |
| `SG-SEC-003` | GitHub Tokens | `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_` prefixes |
| `SG-SEC-004` | AI Provider Keys | `sk-` and `sk-ant-` prefixed keys of realistic length |
| `SG-SEC-005` | Database/Redis URIs | `postgres://`, `postgresql://`, `mysql://`, `mongodb(+srv)://`, `redis://`, `rediss://` carrying `user:password@` |
| `SG-SEC-006` | Stripe Keys | `sk_live_`, `rk_live_`, `whsec_` |
| `SG-SEC-007` | GCP/Firebase | `AIza` API keys and `"type": "service_account"` private-key blocks |
| `SG-SEC-008` | Slack Tokens | `xoxb-`, `xoxp-`, `xoxa-`, `xoxr-`, `xoxs-` |
| `SG-SEC-009` | JWT Tokens | Three Base64URL segments with a `eyJ` header prefix |
| `SG-SEC-010` | High-Entropy Assignments | Sensitive identifiers (`token`, `secret`, `password`, `passwd`, `api_key`, `apikey`, `private_key`, `credential`, `auth_token`) assigned to strings with `length >= ENTROPY_MIN_LENGTH` and Shannon entropy `>= ENTROPY_THRESHOLD_BITS` |

Every match is reported as `{ ruleId, file, line, preview }` where `preview = redactSecret(match)` per
B.1. `SG-SEC-010` skips allowlisted dummy-value shapes (`changeme`, `<...>`, `xxx`, `your_`, `${VAR}`)
to keep false positives out of the pre-commit path, and is always capped by
`MAX_SCAN_LINE_LENGTH`.

**Implementation (Pass 3) — `src/lib/secrets/`:**

| Module | Responsibility |
| --- | --- |
| `staged-file-policy.ts` | `evaluateStagedFilePath`; allowlist first, then `BLOCKED_STAGED_FILES.patterns`, basename-only and case-insensitive |
| `entropy.ts` | `calculateShannonEntropy` (base-2, O(n)) and `isDummySecretValue` (`DUMMY_SECRET_MARKERS`, `<...>`, `${...}`) |
| `rules.ts` | `evaluateSecretRules`; SG-SEC-001..010 in id order, one hit per rule per line, every hit redacted before it leaves the module |
| `diff-parser.ts` | `scanStagedDiffContent`; `+++ b/<path>` targets, `@@ -a,b +c,d @@` line tracking, added lines only, per-line truncation with a `truncatedLines` counter |
| `git-gatekeeper.ts` | `runStagedSecretScan`; `execFileSync("git", args, { shell: false, maxBuffer: 10 MiB })`, work-tree probe, atomic `appendSecretScan`, exit 0/1/2 |
| `hook-installer.ts` | `installPreCommitHook`; `.git` directory or `gitdir:` pointer, LF POSIX script, `0o755`, refuses an unrelated hook without `--force` |

**Hook contract.** `install-hook` writes `.git/hooks/pre-commit` (`#!/usr/bin/env sh`, LF, `0o755`).
The script exports `TSX_TSCONFIG_PATH` and runs the toolchain that installed it (absolute node + tsx +
CLI paths), so the gate still works from a worktree or submodule that has no `node_modules`; it then
falls back to `node_modules/.bin/tsx` and finally to `npx --no-install tsx src/cli/index.ts scan-staged`.
`git commit --no-verify` remains the documented, deliberate bypass.

### D.4 TypeScript Interfaces and `.slopguard/audit.json` Schema

`schemaVersion: "1.0.0"`. All interfaces are exported from `src/types/slopguard.ts`.

```ts
export type RiskSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type SupplyChainSignalCode =
  | "NON_EXISTENT_PACKAGE"
  | "DANGEROUS_LIFECYCLE_SCRIPT"
  | "TYPOSQUAT_PROXIMITY"
  | "NEW_PACKAGE_AGE"
  | "LOW_WEEKLY_DOWNLOADS"
  | "SINGLE_MAINTAINER"
  | "MISSING_REPOSITORY";

export interface SupplyChainSignal {
  code: SupplyChainSignalCode;
  weight: number;
  detail: string;
}

export interface SupplyChainScanRecord {
  id: string;
  scannedAt: string;
  source: "check" | "audit";
  offline: boolean;
  packageName: string;
  version: string | null;
  score: number;
  severity: RiskSeverity;
  blocked: boolean;
  signals: SupplyChainSignal[];
  typosquatTarget: string | null;
  levenshteinDistance: number | null;
}

export interface SupplyChainReportEntry {
  packageName: string;
  version: string | null;
  score: number;
  severity: RiskSeverity;
  blocked: boolean;
  signals: SupplyChainSignal[];
  typosquatTarget: string | null;
  levenshteinDistance: number | null;
}

export interface SupplyChainManifestRejection {
  packageName: string;
  reason: string;
}

/** The `--json` document: no ids, no timestamps, no durations, so offline runs are identical. */
export interface SupplyChainScanReport {
  schemaVersion: "1.0.0";
  command: "check" | "audit";
  offline: boolean;
  results: SupplyChainReportEntry[];
  rejected: SupplyChainManifestRejection[];
  summary: {
    total: number;
    scanned: number;
    rejected: number;
    blocked: number;
    highestScore: number;
  };
  exitCode: number;
}

export interface SecretFinding {
  ruleId: `SG-SEC-0${number}`;
  ruleName: string;
  file: string;
  line: number;
  preview: string;
  entropyBits: number | null;
}

export interface SecretScanRecord {
  id: string;
  scannedAt: string;
  stagedFileCount: number;
  blockedFiles: string[];
  findings: SecretFinding[];
  blocked: boolean;
}

/** The `scan-staged --json` document: no id, no timestamp, so output is stable. */
export interface SecretScanReport {
  schemaVersion: "1.0.0";
  command: "scan-staged";
  stagedFileCount: number;
  blockedFiles: string[];
  findings: SecretFinding[];
  summary: { findings: number; blockedFiles: number; truncatedLines: number };
  blocked: boolean;
  exitCode: number;
}

export interface BenchmarkFixtureResult {
  fixtureId: string;
  name: string;
  category: "supply-chain" | "secrets" | "lifecycle" | "typosquat" | "path" | "entropy";
  expectedVerdict: "PASS" | "BLOCK";
  actualVerdict: "PASS" | "BLOCK";
  matched: boolean;
  detectedRuleIds: string[];
  durationMs: number;
}

export interface BenchmarkSummary {
  runId: string;
  startedAt: string;
  completedAt: string;
  totalFixtures: number;
  passed: number;
  failed: number;
  falseNegatives: number;
  falsePositives: number;
  passRatePct: number;
  durationMs: number;
  results: BenchmarkFixtureResult[];
}

export interface AuditStore {
  schemaVersion: "1.0.0";
  createdAt: string;
  updatedAt: string;
  supplyChainScans: SupplyChainScanRecord[];
  secretScans: SecretScanRecord[];
  benchmarkRuns: BenchmarkSummary[];
}
```

Persistence rules: `supplyChainScans` and `secretScans` are capped at `MAX_AUDIT_RECORDS = 500`
newest-first; `benchmarkRuns` keeps the 20 most recent runs. Loading validates `schemaVersion` and
falls back to a fresh store on mismatch or corruption, never throwing at the CLI boundary.

### D.5 Next.js App Router and API Route Map

| Route | Type | Purpose |
| --- | --- | --- |
| `/` | Page (RSC) | Posture overview: latest supply-chain and secret scan summaries, blocked count, benchmark pass rate |
| `/supply-chain` | Page (RSC) | Supply-chain inspector: per-package score, severity, signals, typosquat target |
| `/secrets` | Page (RSC) | Redacted secret gatekeeper log: rule id, file, line, redacted preview only |
| `/benchmark` | Page (client boundary for the runner) | Self-Test: red-team benchmark runner and per-drill results |
| `/status` | Page (server read, client controls) | Project Status: terminal guard state and one protection card per local project |
| `GET /api/audit` | Route Handler | Returns the current `AuditStore` as JSON, `Cache-Control: no-store` |
| `POST /api/benchmark/run` | Route Handler | Runs the 60-fixture suite, persists a `BenchmarkSummary`, returns it |
| `GET /api/project/status` | Route Handler | `getProjectsProtectionStatus()`: terminal guard plus per-project protection, `Cache-Control: no-store` |

Both handlers are local-only: they serve loopback traffic from `slopguard ui`, validate the request
origin, and never accept a filesystem path from the client. No authentication layer ships, because the
dashboard binds to `127.0.0.1` and reads a local file only.

**Implementation (Pass 4) — `src/components/dashboard/`:**

| Component | API |
| --- | --- |
| `data-table.tsx` | `DataTable.Root/.Head/.Body/.Row/.Cell` — real `<table>` markup with `scope="col"` headers and an `aria-label` |
| `badge.tsx` | `Badge`, `.Severity`, `.Verdict`, `.Blocked` — tone fixed by `SEVERITY_TONE` / `VERDICT_TONE` |
| `metrics.tsx` | `Metrics` grid with `Metrics.Item` tiles |
| `signal-drawer.tsx` | native `<details>` signal breakdown, keyboard operable, no client JavaScript |
| `benchmark-runner.tsx` | `"use client"` trigger for `POST /api/benchmark/run`, local result state, `router.refresh()` |
| `views.tsx` | `PostureDashboard`, `SupplyChainInspector`, `SecretGatekeeperLog`, `BenchmarkDashboard` |

Colour contract: `tokens.ts` maps every tone to a `THEME_TOKENS` entry (`STATUS_PASS`, `STATUS_WARN`,
`STATUS_BLOCK`, `STATUS_INFO`, `TEXT_SECONDARY`) and components apply them through inline `style`, so no
`.tsx` file contains a hex literal. Severity and verdict colours are not caller-controlled.

Loopback guard (`src/lib/api/loopback.ts`): `GET /api/audit` and `POST /api/benchmark/run` accept a
request only when the URL host resolves to `127.0.0.1`, `localhost` or `::1`, and — when a browser sends
one — the `Origin` host agrees. `POST` additionally refuses any body containing a path-like key
(`manifest`, `path`, `repoRoot`, `fixturePath`, …) at any depth, because the runner reads a fixed corpus.

`slopguard ui [--port <n>]` (`src/lib/ui/ui-server.ts`): host is fixed at `127.0.0.1`, only the port is
configurable (default `3005`, `1..65535`, integer only), and an invalid port exits `2` before any process
is spawned. The launcher runs the local Next binary with `-H 127.0.0.1 -p <port>` and `shell: false`.

---

## Section E — Live Pass Checkpoint Snapshot

| Field | Value |
| --- | --- |
| Pass | 6.5 — `/status` shell-guard state sync after the action button |
| Status | `COMPLETE` |
| Completion timestamp | `2026-12-06T21:20:00Z` (local `2026-12-06 13:20:00 MPST`) |
| Repository root | `C:\Projects\slopguard` |
| Git state | Pass 0 `7ab2100`, Passes 1–4 `b1de176`, Pass 5 `dbd174f`, Pass 6 `68d8bba`, 6.1 `e6f4132`, 6.2 `1dc7cdb`, 6.3 `22bfcaa`, 6.4 `d0ff9c4`; Pass 6.5 committed; working tree clean |
| Git line-ending config | `core.autocrlf=false`, `core.eol=lf` (local scope) |
| Package manager | `npm` — locked for all passes |
| Node.js / npm / Git | `v24.22.0` / `11.19.1` / `2.56.0.windows.2` |
| Installed skills | `76` folders in `.agents/skills/`, mirrored in `.claude/skills/`, unchanged |
| Benchmark corpus | `src/lib/benchmark/fixtures.ts` — 60 fixtures, 10 per category, secrets assembled at runtime |
| Benchmark report | `src/lib/benchmark/report.ts` — deterministic baseline vs latency measurement, README block sync |
| Benchmark CLI | `src/cli/bench.ts` — `npm run bench`, `--repeat`, `--assert-identical`, `--write-baseline` |
| Baseline | `benchmarks/baseline.json` — committed, timestamp-free, machine-independent |
| Page guard | `src/proxy.ts` — `403` for any non-loopback `Host` |
| Unit + security tests | 208 passing in 15 files |
| E2E tests | 42 passing across `1440x900` and `375x812` on `127.0.0.1:3011` |
| Port | `127.0.0.1:3011`, managed by Playwright, then torn down (`http=000`) |

**Pass 6.5 gate evidence:**

```
npx vitest run       → 208 passed (15 files)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0 (ƒ /api/project/shell-guard, ƒ /api/project/status, ƒ /status)
npx playwright test  → 42 passed (18.2s) on http://127.0.0.1:3011
ZERO_INLINE_HEX_CONFIRMED · PUBLIC_LOWERCASE_CONFIRMED
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3011 http=000
```

**Pass 6.4 gate evidence:**

```
npm test             → 205 passed (14 files)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0 (ƒ /api/project/status and ƒ /status in the route table)
npx playwright test  → 40 passed (17.1s) on http://127.0.0.1:3010
ZERO_INLINE_HEX_CONFIRMED · PUBLIC_LOWERCASE_CONFIRMED · RUNTIME_REMOVED=yes
find . -maxdepth 3 -name ".tmp-*" → no output
3001–3010 http=000
```

**Pass 6.3 gate evidence:**

```
npm test             → 195 passed (13 files)
npx tsc --noEmit     → TSC_EXIT=0
npm run lint         → LINT_EXIT=0
npm run build        → BUILD_EXIT=0 (ƒ /api/project/shell-guard in the route table)
npx playwright test  → 36 passed (14.7s) on http://127.0.0.1:3009
ZERO_INLINE_HEX_CONFIRMED · PUBLIC_LOWERCASE_CONFIRMED · RUNTIME_REMOVED=yes
3001–3009 http=000 (3008 was a leftover `next start -p 3008`, PID 21036, stopped)
```

Prior passes' gate evidence remains in `STATUS.md` sections 4–11.

**Pass 5 gate evidence:**

```
npm run bench -- --write-baseline --repeat 2 --assert-identical
  → 2 runs byte-identical: verdictDigest 06ba859e26bd
  → 60/60 fixtures matched · 100.0% · p50 0.01 ms · p95 0.08 ms · 600 samples
  → exit 0
npm test            → 153 passed (11 files)
npx tsc --noEmit    → TSC_EXIT=0
npm run lint        → LINT_EXIT=0, zero warnings
npm run build       → BUILD_EXIT=0, ƒ Proxy (Middleware) in the route table
npx playwright test  → 26 passed (13.4s) on http://127.0.0.1:3005
check react --offline --json                 → exit 0
check react-dom-router-pro-x --offline --json → score 95, exit 1
ZERO_INLINE_HEX_CONFIRMED / PUBLIC_LOWERCASE_CONFIRMED / ZERO_PLACEHOLDERS_CONFIRMED
find . -maxdepth 3 -name ".tmp-*"            → no output
3001=000  3002=000  3003=000  3004=000  3005=000
```

Baseline (deterministic half only):

```
corpusDigest  14e57fb3eb09836b923d2f53bbc55f1e98ef2819edabf5bea55b493d92215c35
verdictDigest 06ba859e26bd49f1f0cea03b179988c77b739be7ea8dbf6f9f9371b36993febb
totalFixtures 60  passed 60  failed 0  falseNegatives 0  falsePositives 0  passRatePct 100
p95Ms 0.08  sampleCount 600  (measurement only, never in the baseline)
```

Dashboard behaviour proven by the E2E suite (unchanged from Pass 4, re-verified on `3005`):

| Case | Observed |
| --- | --- |
| All four routes at `1440x900` and `375x812` | render, one `<h1>` each, zero console errors, zero page errors, `scrollWidth <= innerWidth` |
| `/supply-chain` with a seeded `recat` record | score, `CRITICAL` badge, `react (±2)` typosquat cell, `<details>` signal drawer opens to `TYPOSQUAT_PROXIMITY` |
| `/secrets` with a seeded `SG-SEC-003` finding | shows `ghp_...7654` only; the raw token appears nowhere |
| XSS payloads seeded as a package name and signal detail | inert text; no `img[onerror]` node, no unescaped tag in `innerHTML`, zero dialogs |
| `POST /api/benchmark/run` | `200`, `60/60`, `falseNegatives 0`, one persisted record at `passRatePct 100` |
| `POST` with a path key | `400`, message names the filesystem-path refusal |
| `POST` with a foreign origin or `Origin: null` | `403` |
| `GET /api/audit` | `200`, `Cache-Control: no-store`, no raw token |

**Final acceptance:** every pass 0–5 gate has been re-run on the final tree and passes. The remaining
known advisory is the accepted `path.resolve(repoRoot)` build trace; the build exits 0 and the route table is
correct. No gate failed twice consecutively, so the 2-Strike Rule was never triggered.

---

## Section F — Benchmark, Report and Dashboard Contracts

Added in Pass 4 and extended in Pass 5.

```ts
// src/lib/benchmark/fixtures.ts
export interface BenchmarkFixture {
  id: string;                                 // SC/TS/LC/SEC/PATH/ENT-01..10
  name: string;
  category: BenchmarkCategory;
  expectedVerdict: BenchmarkVerdict;
  expectedRuleIds: string[];                  // exact set, compared sorted
  benignTwin: boolean;
  rationale: string;
  detect: () => BenchmarkDetection | Promise<BenchmarkDetection>;
}
export const SECRET_SAMPLES: readonly string[];       // runtime-assembled, never contiguous
export function computeCorpusDigest(fixtures): string; // sha256, machine-independent

// src/lib/benchmark/runner.ts
export function runBenchmark(options?: { fixtures?; measure?: boolean }): Promise<BenchmarkSummary>;
export function computeVerdictDigest(results): string;

// src/lib/benchmark/report.ts
export function buildBenchmarkReport(summary): BenchmarkReport;      // { deterministic, measurement }
export function buildDeterministicReport(summary): DeterministicBenchmarkReport;
export function isDeterministicRunIdentical(a, b): boolean;
export function syncReadmeBenchmarkBlock(readme, report): ReadmeSyncResult; // <!-- bench:start/end -->

// src/lib/dashboard/audit-view.ts
export function loadAuditStore(repoRoot?: string): AuditStore;   // never throws
export function buildPostureView(store: AuditStore): PostureView;
export function buildSupplyChainRows(store: AuditStore): SupplyChainRow[];
export function buildSecretFindingRows(store: AuditStore): SecretFindingRow[];
export function buildBenchmarkView(store: AuditStore): BenchmarkView;
export function formatPercent(value: number): string;            // one decimal, always
```

Rules the contracts keep:

1. Untrusted registry strings pass through **verbatim**. Escaping is React's job at render time, so a
   package name containing `<script>` or an event handler is inert text and never a DOM node.
2. `preview` is read, never recomputed — the dashboard cannot widen a redaction the scanner produced.
3. `loadAuditStore` falls back to an empty store on a missing or corrupt file, so a clean install is an
   honest empty state rather than an error page.
4. Pages are `dynamic = "force-dynamic"` and read the audit file per request, so a CLI scan appears on
   refresh with no rebuild.
5. The deterministic report contains no timestamps, run ids, durations or host paths, so
   `benchmarks/baseline.json` is committable and diffable. Latency lives only in `measurement`.
6. `npm run bench -- --write-baseline` is the only writer of the README block between
   `<!-- bench:start -->` and `<!-- bench:end -->`, so the README cannot drift from the baseline, and
   `tests/security/adversarial-benchmark.test.ts` fails if it does.
7. A fixture's `expectedRuleIds` is an exact set, not a subset: a detector that starts producing an extra
   rule id fails the suite, which is how the corpus caught SG-SEC-010 also firing on key-shaped fixtures.

---

## Section F — Pass 6: 1-Click Launch and Project Onboarding

The dashboard is a single-machine appliance, so launch and onboarding are local primitives, not a cloud
service. Every new boundary keeps the Pass 0–5 invariants: `shell: false`, loopback-only APIs, token-only
colours, and redacted secret previews.

| Module | Responsibility |
| --- | --- |
| `src/lib/ui/ui-server.ts` | `openLoopbackBrowser` (strict `http://127.0.0.1:<port>`, `cmd.exe /c start`, 5 s timeout), `waitForUiReady` (bounded `/api/audit` probe), `resolveOpenBrowser` / `parseUiOpenFlag` |
| `src/lib/project/project-actions.ts` | `resolveProjectDirectory` (UNC and reserved-device refusal), `discoverLocalProjects`, `openNativeFolderDialog`, `executeProjectAction`, `syncProjectAuditToCentral` |
| `src/lib/api/project-handler.ts` | loopback decision table: `403` foreign origin, `415` non-JSON body, `400` bad payload/path, `200` success |
| `src/app/api/project/{discover,browse,action}/route.ts` | thin `NextResponse` wrappers with `Cache-Control: no-store` |
| `src/components/dashboard/project-launcher.tsx` | the plain-English `Step 1 → Step 2 → Step 3` client panel inside `aria-label="Simple 3-Step Protection"` |
| `src/components/dashboard/views.tsx` | `/` split into the simple section and `aria-label="Technical Security Telemetry"`, which keeps every metric and the detail links |
| `start-slopguard.bat` | double-click launcher for `ui --port 3007` |

Contracts worth preserving:

1. `openLoopbackBrowser` validates the URL **before** any process is started; a non-loopback URL opens
   nothing and returns `false`. Tests inject the opener, so Vitest never launches a browser.
2. `ui --open` is the default and `--no-open` disables it. `node:util` `parseArgs` needs
   `allowNegative: true`; without it `--no-open` is ignored and the browser opens anyway.
3. The browser opens only after `/api/audit` answers, bounded by a 30 s deadline, so a cold Next start
   does not flash a connection error.
4. The native folder picker passes its initial directory as `$args[0]` to a PowerShell script; it is never
   interpolated into PowerShell source, and it runs with `shell: false` and a 60 s timeout.
5. `protect` = `audit` (if `package.json`) + `scan-staged` (if `.git`) + `install-hook` (`force: true`), and
   every skipped action is an explicit `skipped` step, never a silent pass.
6. The project API writes scans into the **target** project's `.slopguard/audit.json` (`repoRoot: projectDir`)
   **and** mirrors them into SlopGuard's central store, which is the one the dashboard renders. Both writes go
   through `writeAuditStore`, so they are atomic and capped; a repeated sync is a no-op because records merge
   by id.
7. `POST /api/project/action` and `/browse` are loopback-only and JSON-only; a foreign `Origin`, an opaque
   `null`, a wrong content type, or a non-directory path is refused before any scan runs.
8. The registry cap is a streaming ceiling, not a buffer size: 16 MiB admits real packuments while the
   chunk-by-chunk reader still aborts anything larger with `REGISTRY_RESPONSE_TOO_LARGE`.

---

## Section G — Pass 6.1: Sequential Plain-English Onboarding, 16 MiB Cap & Central Sync

Three user-visible defects drove this pass, and each has a structural fix rather than a copy tweak.

| Module | Responsibility |
| --- | --- |
| `src/lib/constants/security.ts` | `MAX_REGISTRY_RESPONSE_BYTES = 67_108_864`; the streamed abort in `registry-client.ts` is unchanged |
| `src/lib/project/project-actions.ts` | `syncProjectAuditToCentral` (id-keyed merge into the central store), `ExecuteProjectActionInput.centralRoot` (injectable for tests, `PACKAGE_ROOT` by default) |
| `src/components/dashboard/project-launcher.tsx` | `Step 1` pick / `Step 2` protect / `Step 3` plain-English result, three-bullet guide card, `useLiveRegistry = true` |
| `src/components/dashboard/views.tsx` | `PostureDashboard` split into `aria-label="Simple 3-Step Protection"` and `aria-label="Technical Security Telemetry"` |
| `src/lib/constants/ui.ts`, `start-slopguard.bat`, `playwright.config.ts` | `DEFAULT_UI_PORT` `3007`, and every origin that follows it |

Contracts worth preserving:

1. The registry cap is enforced **while streaming**: raising it to 16 MiB admits a real packument, and a body
   past the cap is still disconnected with `REGISTRY_RESPONSE_TOO_LARGE` instead of being buffered.
2. The dashboard renders exactly one store — the repository's `.slopguard/audit.json`. `protect` persists the
   target project's records **and** mirrors them centrally; merging by record id makes a repeat sync free.
3. The simple section never exposes a rule id, weight or score, and the technical section never loses one. Both
   are `<section aria-label=…>` regions so the split is machine-checkable.
4. The Live toggle is the default (`useLiveRegistry = true`), because the offline corpus cannot judge real
   packages; the copy tells a beginner exactly when to untick it.
5. Every `THEME_TOKENS` rule still holds: no inline hex outside `theme.ts`, no new client boundary beyond
   `ProjectLauncher` and `BenchmarkRunner`.

Gate evidence for the pass lives in Section E and in `STATUS.md` §11.

---

## Section H — Pass 6.2: 64 MiB Packument Cap & Plain-English Step 3 Errors

A manual 1-click protect of `barrio-fc` reached the live npm fetch and failed on `next`, whose full
packument (all canary versions) is larger than 16 MiB. The fix is a wider streaming ceiling plus a
human-readable error surface, not a bigger buffer.

| Module | Responsibility |
| --- | --- |
| `src/lib/constants/security.ts` | `MAX_REGISTRY_RESPONSE_BYTES = 67_108_864`; the reader still aborts chunk by chunk |
| `src/lib/project/project-errors.ts` | `formatFriendlyActionError(raw)` — pure, byte-limit / network / generic branches |
| `src/components/dashboard/project-launcher.tsx` | Step 3 renders the plain-English headline and the raw detail in `TEXT_MUTED` |
| `src/lib/constants/ui.ts`, `start-slopguard.bat`, `playwright.config.ts` | `DEFAULT_UI_PORT` `3008`, and every origin that follows it |

Contracts worth preserving:

1. The cap is still enforced **while streaming**: a 65 MiB body is cancelled with
   `REGISTRY_RESPONSE_TOO_LARGE`, so 64 MiB is a ceiling on the document, not on memory.
2. `formatFriendlyActionError` is pure and total: it never throws, and an unknown message still returns
   plain guidance rather than the raw string.
3. Step 3 keeps both surfaces: the plain-English headline first, the exact technical string underneath in
   `TEXT_MUTED`, so a beginner acts and an expert still diagnoses.
4. Every `THEME_TOKENS` rule still holds: no inline hex outside `theme.ts`, no new client boundary.
5. `3001`–`3007` stay retired; `3008` is the only dashboard port this pass opens, and Playwright owns it.

Gate evidence for the pass lives in Section E and in `STATUS.md`.

---

## Section I — Pass 6.3: Zero-Touch Auto-Guard

A pre-commit hook cannot stop `npm install`, because by then the install already ran. Pass 6.3 puts the
same verdict in front of the install itself, and makes 1-click protect configure the two surfaces that
neither a hook nor a human reliably covers: a coding agent's instructions and a dependency change.

| Module | Responsibility |
| --- | --- |
| `src/lib/project/shell-guard.ts` | `installShellNpmGuard` / `getShellNpmGuardStatus`; marker-bounded `npm()` interceptor in `<home>/.bashrc` and both Windows PowerShell profiles |
| `src/lib/project/marked-block.ts` | `replaceMarkedBlock`; refresh-in-place semantics shared by the shell guard and `AGENTS.md` |
| `src/lib/project/project-actions.ts` | `ensureProjectAgentGuard` writes `<!-- slopguard:start -->` … `<!-- slopguard:end -->` into a project's `AGENTS.md`; `protect` calls it automatically |
| `src/lib/secrets/hook-installer.ts` | the hook runs `scan-staged`, then `audit --manifest package.json` only when the index stages `package.json` |
| `src/lib/api/project-handler.ts` + `src/app/api/project/shell-guard/route.ts` | `POST { action: "status" \| "install" }`, loopback/JSON decisions, `no-store` |
| `src/components/dashboard/project-launcher.tsx` | "Automatic Terminal Protection (Hands-Free)" card with a 1-click install and a live status line |
| `src/lib/constants/ui.ts`, `start-slopguard.bat`, `playwright.config.ts` | `DEFAULT_UI_PORT` `3009` |

Contracts worth preserving:

1. Interception is a shell *function*, not a wrapper binary: it inspects `$1`, ignores flags and local
   `.`/`/` paths, calls the installed CLI with `check <pkgs> --json`, and only reaches `command npm "$@"`
   after a non-blocking verdict. A blocked install returns `1` with
   `[SlopGuard] Blocked risky package install` before npm touches the disk.
2. Both profile blocks are byte-idempotent: the marker pair is replaced in place (line endings follow the
   host file), so a second install writes no file at all.
3. Nothing is evaluated: `PACKAGE_ROOT` is derived from this module's location and single-quoted for
   POSIX, and the HTTP route accepts no root — status and install always use `os.homedir()`, while only
   unit tests inject a temporary home.
4. The hook keeps the absolute-toolchain-first strategy and adds a staged-`package.json` audit, so a
   slopsquatted dependency cannot be committed; `git commit --no-verify` stays the documented bypass.
5. `AGENTS.md` keeps every existing note; only the marked block is written or refreshed.
6. `3001`–`3008` stay retired; `3009` is the only dashboard port this pass opens, and Playwright owns it.

---

## Section J — Pass 6.4: Project Status Tab & Plain-English Telemetry

The dashboard could already show what a scan found, but not whether the protections a user paid for with
one click were still in place. Pass 6.4 adds a read-only inspector that answers that per folder, and rewrites
the four existing tabs so the first thing on screen is everyday language, with every technical identifier
one expansion away.

| Module | Responsibility |
| --- | --- |
| `src/lib/project/project-status.ts` | `getProjectsProtectionStatus`; `hookStatus` (`UP_TO_DATE`/`OUTDATED`/`MISSING`/`NO_GIT`), `hasAgentGuard`, `lastScanAt`, `lastScanSummary`, `packageJsonChangedSinceScan`, `protectionLevel`, `statusHeadline`, `rerunAdvice` |
| `src/lib/dashboard/plain-english.ts` | client-safe `formatProjectScanTime` (UTC, deterministic) and `describeProjectScan` |
| `src/lib/api/project-handler.ts` + `src/app/api/project/status/route.ts` | `GET /api/project/status`, loopback only, `405` otherwise, `no-store`, no client-supplied root |
| `src/app/status/page.tsx` + `src/components/dashboard/project-status-view.tsx` | terminal-guard card and one protection card per project, with 1-click Protect/Refresh |
| `src/components/shell/PrimaryNav.tsx` | five plain-English tabs with `aria-current="page"` |
| `src/lib/constants/ui.ts`, `start-slopguard.bat`, `playwright.config.ts` | `DEFAULT_UI_PORT` `3010` |

Contracts worth preserving:

1. `protectionLevel` is derived, never stored: `PROTECTED` requires an `UP_TO_DATE` hook, the `AGENTS.md`
   block, and a scan that is not older than `package.json`; a folder with no hook, no `AGENTS.md` rule and no
   scan is `UNPROTECTED`; everything else is `NEEDS_REFRESH` and must carry plain-English `reasons`.
2. Plain English is additive. A signal code, weight, rule id, score, digest and threshold all still render;
   the overview is simply no longer their home.
3. `formatProjectScanTime` pins `timeZone: "UTC"` so the server render and the browser hydration produce the
   same string; a locale-dependent formatter would hydrate differently on a non-UTC machine.
4. `/status` is a client panel fed by a server read, so `router.refresh()` after Protect re-runs
   `getProjectsProtectionStatus()` without a loading flash; the terminal-guard card keeps its own state.
5. The pure formatters live in `src/lib/dashboard/plain-english.ts`: importing them from
   `project-status.ts` drags `node:child_process` into the client bundle and fails the Turbopack build.
6. The central audit store is consulted only for records whose id also exists in the project store, so a
   mirror can corroborate a scan but can never attribute another project's scans to this one.
7. `3001`–`3009` stay retired; `3010` is the only dashboard port this pass opens, and Playwright owns it.

---

## Section K — Pass 6.5: `/status` Shell-Guard State Sync

The Project Status card contradicted itself after its own button was pressed: `GIT BASH` and `POWERSHELL`
rendered `Off` beside “Terminal protection is on” and a button that said **Refresh Terminal Auto-Guard**,
until the page was reloaded by hand. Two independent defects met at the same boundary.

| Module | Responsibility |
| --- | --- |
| `src/lib/project/project-status.ts` | `toSystemTerminalGuardStatus(status)` — the single translator from `ShellNpmGuardStatus` (`bashInstalled`, `powershellProfiles`) to the UI shape (`gitBashConfigured`, `powerShellConfigured`); also used by `getProjectsProtectionStatus` |
| `src/lib/api/project-handler.ts` | both the `install` and the `status` branch of `handleProjectShellGuard` answer in `SystemTerminalGuardStatus`; `writtenPaths` stays server-side |
| `src/components/dashboard/project-status-view.tsx` | `sameGuardStatus` + render-phase adoption of refreshed props, so `router.refresh()` updates the shell labels |
| `src/lib/constants/ui.ts`, `start-slopguard.bat`, `playwright.config.ts` | `DEFAULT_UI_PORT` `3011` |

Contracts worth preserving:

1. A module's return type is not an API contract. `ShellNpmGuardInstallResult` legitimately carries
   `writtenPaths`; the browser never needed it, and forwarding it unchanged also dropped the two boolean
   names the panel renders. One explicit mapper at the HTTP boundary keeps both vocabularies honest.
2. `useState(props.x)` is a snapshot. Any panel that calls `router.refresh()` after an action must adopt the
   refreshed props (compared by value, not identity, so the sync cannot loop), or it shows pre-action values
   beside post-action messages.
3. The canonical response equals `getProjectsProtectionStatus().shellGuard` exactly, and a test asserts that
   equality — that is the machine-checkable form of “the button and the two labels can never disagree”.
4. `undefined` renders as `Off` through a boolean helper, so a shape mismatch is silent rather than fatal;
   the regression test therefore asserts the body shape, and the E2E case asserts the rendered labels after a
   real click.
5. No test may touch the developer's real home directory: the unit reproduction installs into a `mkdtemp`
   home with injected PowerShell profile paths, and the E2E case intercepts `/api/project/shell-guard`.
6. `3001`–`3010` stay retired; `3011` is the only dashboard port this pass opens, and Playwright owns it.

Gate evidence for the pass lives in Section E and in `STATUS.md`.
