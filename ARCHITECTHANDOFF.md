# SlopGuard — Architecture Handoff

Repository: `C:\Projects\slopguard`
Platform: Windows 11, Git Bash, Node.js 24.22.0, npm 11.19.1
Package manager: `npm` (locked — no pnpm, yarn or bun lockfiles in this repository)
Document status: Pass 0 complete, authoritative for Pass 1 entry.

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
  no encoded characters, no protocol or path separators beyond a single scope slash. Only after
  validation is the URL constructed as `https://registry.npmjs.org/<encodeURIComponent(encodedPkg)>`.
  An invalid name is rejected locally as `POLICY_VIOLATION` without any network call.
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
1. Serialize the full new store to `.slopguard/audit.json.tmp` in the same directory.
2. `fs.renameSync('.slopguard/audit.json.tmp', '.slopguard/audit.json')`.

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
| `DANGEROUS_LIFECYCLE_SCRIPT` | 45 | `preinstall`/`install`/`postinstall` body matches `curl`, `wget`, `bash`, `sh`, `powershell`, `pwsh`, `cmd.exe`, `eval`, `Function(`, `child_process`, `Buffer.from(..., 'base64')`, `process.env` |
| `TYPOSQUAT_PROXIMITY` | 35 | Levenshtein distance `1` or `2` against a name in `TOP_NPM_CORPUS` |
| `NEW_PACKAGE_AGE` | 25 | `ageDays < 30` |
| `LOW_WEEKLY_DOWNLOADS` | 20 | `weeklyDownloads < 100` |
| `SINGLE_MAINTAINER` | 10 | `maintainerCount <= 1` |
| `MISSING_REPOSITORY` | 10 | `hasRepository === false` |

Severity mapping: `0–24` `LOW`, `25–59` `MEDIUM`, `60–79` `HIGH`, `80–100` `CRITICAL`. Because
`BLOCK_MIN = 60`, any finding at `HIGH` or above exits `1`. A non-existent package alone scores 95 and
is always `CRITICAL`. The lifecycle analyzer is the only path that executes regex over untrusted
package data and is bound by `MAX_SCAN_LINE_LENGTH`.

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
| `SG-SEC-010` | High-Entropy Assignments | Sensitive identifiers (`token`, `secret`, `password`, `api_key`, `apikey`, `private_key`, `credential`) assigned to strings with `length >= ENTROPY_MIN_LENGTH` and Shannon entropy `>= ENTROPY_THRESHOLD_BITS` |

Every match is reported as `{ ruleId, file, line, preview }` where `preview = redactSecret(match)` per
B.1. `SG-SEC-010` skips allowlisted dummy-value shapes (`changeme`, `<...>`, `xxx`, `your_`, `${VAR}`)
to keep false positives out of the pre-commit path, and is always capped by
`MAX_SCAN_LINE_LENGTH`.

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
| `/benchmark` | Page (client boundary for the runner) | Red-team benchmark runner and per-fixture results |
| `GET /api/audit` | Route Handler | Returns the current `AuditStore` as JSON, `Cache-Control: no-store` |
| `POST /api/benchmark/run` | Route Handler | Runs the 60-fixture suite, persists a `BenchmarkSummary`, returns it |

Both handlers are local-only: they serve loopback traffic from `slopguard ui`, validate the request
origin, and never accept a filesystem path from the client. No authentication layer ships, because the
dashboard binds to `127.0.0.1` and reads a local file only.

---

## Section E — Live Pass Checkpoint Snapshot

| Field | Value |
| --- | --- |
| Pass | 0 — Documentation and Environment Foundation |
| Status | `COMPLETE` |
| Completion timestamp | `2026-11-29T14:45:58Z` (local `2026-11-29 22:45:58 MPST`) |
| Repository root | `C:\Projects\slopguard` |
| Git initialization | Complete. `git init -b main` succeeded; `.git` created at `C:/Projects/slopguard/.git/`. Zero commits at snapshot time. |
| Git line-ending config | `core.autocrlf=false`, `core.eol=lf` (local scope) |
| Package manager | `npm` — locked for all passes |
| Node.js | `v24.22.0` |
| npm | `11.19.1` |
| Git | `2.56.0.windows.2` |
| PowerShell | `5.1.26100.9818` |
| Telemetry | `$env:DISABLE_TELEMETRY = "1"` for every skills invocation |
| Installed skills | `76` folders in `.agents/skills/`, mirrored in `.claude/skills/` |
| Skill self-audit | Clean. 17 script files and 76 `SKILL.md` files scanned; no credential exfiltration and no base64-exec. The single pipe-to-shell match is an illustrative malicious `preinstall` snippet inside `security-review/references/supply-chain.md`, not executable code. |
| Application scaffold | Intentionally absent: no `package.json`, no `src/`, no Next.js app. |
| Pass 1 port | `127.0.0.1:3001`, currently closed (`http=000` expected) |

**Pass 1 entry conditions (all must hold before scaffolding):**
1. `.agents/skills/` still lists exactly the 76 folders in A.3.
2. `.gitattributes` present and `git check-attr text eol -- src/app/page.tsx` reports `text: auto`/`eol: lf`
   once the first source file exists.
3. This document, `PRD.md`, `STATUS.md` and `HANDOFF.md` are committed at repo root with zero
   unfinished markers.
4. `npm` confirmed as the only package manager; Node 24.x satisfies Next.js 16.
5. No dev server is running on `3001`; teardown verification reported `http=000`.
6. Xavi has issued the Pass 1 four-section specification.
