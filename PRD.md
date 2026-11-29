# SlopGuard — Product Requirements Document

Version: 1.0
Owner: Xavi (Lead Software Architect)
Executor: Iniesta / Freebuff (Windows 11 Terminal Executor)
Status: Pass 0 baseline. Scope locked through Pass 5.

---

## 1. Product Vision

SlopGuard is a local-first security gate for AI-assisted development. It answers two questions before
bad code reaches a branch: *does this dependency actually exist and can I trust its install path?* and
*am I about to commit a credential?* It answers them from a CLI that runs offline, in under a fifth of
a second, on a developer's own laptop — with no account, no server and no telemetry.

SlopGuard is aimed at the moment a generated `package.json` or a hastily staged `.env` gets committed.
It is not a platform, not a SaaS product and not a dependency of anyone else's build. It is a seatbelt
that a developer installs once and forgets until it stops them.

## 2. Problem Statement

**2.1 Slopsquatting.** Code assistants invent plausible package names. A model asked for a date helper
produces `date-fns-utils` or `react-chart-kit-pro` — names that do not exist, or worse, names that a
third party has already registered because the model's hallucination is predictable across thousands of
users. The developer installs the real-looking package, its `postinstall` script runs with the
developer's full user privileges, and the compromise happens before the first test run. Existing
dependency scanners look for CVEs in packages that already exist; they have nothing to say about a
package that should not exist at all.

**2.2 Staged secret leaks.** `.env` files, PEM keys and provider tokens get staged by habit: a
`git add .` after a debugging session, a `.env.local` copied in for a demo. The leak is silent, the
commit is local, and by the time CI notices, the history contains the credential. Revocation, not
deletion, is the only real remediation. The gate has to fire *before* the commit object is written.

**2.3 Why the assistant cannot be the answer.** The same tool that generates the risky dependency is a
poor judge of its own output. Detection must be deterministic, rule-based, inspectable and independent
of any model, so its verdict is reproducible and its false positives can be argued with.

## 3. Target Personas

**Persona A — InfoSec student / AI-assisted developer on Windows 11.** Runs an assistant daily, ships
side projects, has been burned by or read about a supply-chain incident, and wants a tool that takes one
command to install and never phones home. Cares about: zero signup, offline mode, a verdict in plain
language, and a pre-commit hook that costs them nothing when everything is fine.

**Persona B — AppSec engineer / hiring manager.** Reviews other people's repositories and evaluates
whether a candidate understands threat modeling in practice. Cares about: readable rule definitions,
documented thresholds, a redaction path they can audit, a reproducible adversarial benchmark with pass
rate and latency numbers, and evidence that the design resists the obvious attacks (command injection,
SSRF, ReDoS, path traversal).

## 4. Core Pillars and Acceptance Criteria

Each pillar is measured, not asserted. Criteria are checked by the pass named in brackets.

### Pillar 1 — Supply-chain and slopsquatting detection (Pass 2)

- `slopguard check left-pad` returns exit `0` and a `LOW` score from a live registry call.
- `slopguard check reactt` (one transposition from `react`) reports `TYPOSQUAT_PROXIMITY` with
  `levenshteinDistance = 1`, scores at least 35, and names `react` as the target.
- A package name returning HTTP 404 reports `NON_EXISTENT_PACKAGE`, scores 95, resolves to `CRITICAL`,
  and exits `1`.
- A package whose `postinstall` contains `curl … | bash` reports `DANGEROUS_LIFECYCLE_SCRIPT`.
- `slopguard check <pkg> --offline --json` produces byte-identical output across ten consecutive runs.
- Scores are always within `[0, 100]`; no signal combination can escape the clamp.

### Pillar 2 — Staged secret and `.env` gatekeeper (Pass 3)

- Staging `.env` produces exit `1` naming the file, with no raw content echoed.
- Staging `.env.example` produces exit `0`.
- A staged file containing an AWS key id reports `SG-SEC-002` with a `4...4` redacted preview.
- Every rule `SG-SEC-001`..`SG-SEC-010` has at least one positive fixture and one negative fixture.
- No code path writes a raw secret to `stdout`, `stderr`, `audit.json` or a snapshot; a test asserts
  the raw value is absent from serialized output.
- `slopguard install-hook` writes an executable POSIX `.git/hooks/pre-commit` that blocks a real
  commit attempt, and `--force` overwrites an existing hook.
- A file with a 200 KB single line completes scanning without exceeding the line cap and without
  stalling (bounded by `MAX_SCAN_LINE_LENGTH`).

### Pillar 3 — Local audit dashboard (Pass 4)

- `slopguard ui` binds only to `127.0.0.1:3004` and refuses `0.0.0.0`.
- `/`, `/supply-chain`, `/secrets` and `/benchmark` render persisted data from `.slopguard/audit.json`.
- The `/secrets` view never contains a raw secret; only redacted previews, rule ids, files and lines.
- A package name containing `<script>alert(1)</script>` renders as text, not markup.
- All colors originate from `theme.ts`; zero inline hex literals in `.tsx`.

### Pillar 4 — Deterministic adversarial benchmark (Pass 5)

- 60 fixtures under `tests/security/` run offline and complete in one command.
- The suite reports per-fixture expected versus actual verdict, plus `passRatePct`,
  `falseNegatives` and `falsePositives`.
- Two consecutive runs produce identical verdicts, identical counts and identical fixture ordering.
- `.slopguard/benchmark-report.json` is regenerated reproducibly and records p95 scan latency.
- `README.md` documents architecture, CLI reference and measured benchmark metrics.

## 5. Non-Functional Requirements

| ID | Requirement | Target / constraint |
| --- | --- | --- |
| NFR-1 | Zero cloud dependency | No cloud database, no hosted auth, no account, no signup. State lives in `.slopguard/audit.json` on disk. |
| NFR-2 | Offline determinism | Every scanner accepts an injected `RegistryClient`. The full Vitest suite runs with zero live HTTP calls and produces identical results on repeat runs. |
| NFR-3 | Scan latency | p95 offline scan latency `< 150 ms` for a single-package check and `< 500 ms` for a 30-dependency manifest, measured in Pass 5. |
| NFR-4 | Secret custody | Zero raw secret storage. Findings persist rule id, path, line and redacted preview only; `redactSecret` is the only renderer of secret material. |
| NFR-5 | Local-only surfaces | Dev servers and the dashboard bind strictly to `127.0.0.1`; ports `3001`–`3005` are allocated one pass at a time and torn down before the next. |
| NFR-6 | Type safety | `strict: true`, `forceConsistentCasingInFileNames: true`, zero explicit `any`, ESLint `--max-warnings=0`. |
| NFR-7 | Injection resistance | All `git` calls use argument arrays with `shell: false`; package names are validated before URL construction; file paths are confined to `repoRoot`. |
| NFR-8 | ReDoS resistance | All scanners cap input at `MAX_SCAN_LINE_LENGTH = 4096` and use linear-time patterns only. |
| NFR-9 | Storage bound | `supplyChainScans` and `secretScans` capped at `MAX_AUDIT_RECORDS = 500`, newest first; writes are atomic via same-directory rename. |
| NFR-10 | Windows 11 first | Git Bash workflows, LF-normalized repository, lowercase `/public/**` paths, no symlink-dependent installs (skills installed with `--copy`). |
| NFR-11 | Evidence-based completion | Each pass ends with pasted gate output in `STATUS.md`; a pass without reproducible evidence is not complete. |

## 6. Explicit Non-Goals

- No hosted service, multi-tenant backend or user accounts.
- No LLM call inside the detection path; verdicts are rule-based and reproducible.
- No automatic remediation, auto-fix or credential rotation.
- No dependency on a specific AI coding tool.
- No CI integration in Pass 0–5 beyond a locally installable git hook.
