# Wonder Guard — Product Requirements Document

Version: 2.0 (Pass 7 re-baseline)
Owner: Xavi (Lead Software Architect)
Executor: Iniesta / Freebuff (Windows 11 Terminal Executor)
Status: Pass 7. Module 1 (`slop`) shipped through Pass 6.5. Modules 2–5 and the unified shell are locked
through Pass 23 in `ARCHITECTHANDOFF.md` Section A.2.

---

## 1. Product Vision

**Wonder Guard** — named for Shedinja's Wonder Guard ability: only safe, verified actions pass. Threats
are blocked deterministically on your PC, with zero cloud accounts and zero runtime LLMs.

Wonder Guard is a local-first safety net for a normal person using a Windows 11 PC, and for the
developers who write the code that person runs. It watches the five places where trouble actually
arrives:

| Module | Plain name in the product | What it guards |
| --- | --- | --- |
| `slop` | Apps & Code | The packages an assistant or a person installs, and the rules a coding agent is given |
| `clip` | Copy & Paste | Text copied from a web page, a chat, a terminal or a video tutorial |
| `host` | PC & Startup | What starts with Windows, and what is listening on the network |
| `drop` | Downloads & Files | Files that arrive from a browser, a chat or an archive |
| `mail` | Email Checker | A saved `.eml` file: who really sent it, and whether its links and attachments are what they claim |

It answers one question in everyday words — *is this safe to use, or does it need a look?* — and it
answers it from local files on the user's own machine, in well under a second, with no account, no
server and no telemetry.

## 2. Problem Statement

**2.1 The assistant is not a safety check.** Code assistants invent package names and paste commands
they have not verified. A model asked for a date helper produces `date-fns-utils`; a helpful-looking
web page asks the reader to "paste this into PowerShell to fix the error". The compromise happens
before any test runs.

**2.2 Advice arrives as text, and text lies.** Invisible characters, bidi overrides, ANSI escapes and
lookalike domains let an attacker write one thing and have the machine read another. A human reviewing
a copied command cannot see what is hidden in it.

**2.3 The machine drifts.** Something adds a startup entry, opens a port, or leaves a shortcut in
`Downloads` with a payload after the icon. None of it looks like an "incident" on the day it happens.

**2.4 Security tools are written for security people.** A wall of acronyms trains the user to click
through. A dashboard that says "Protected" when no heartbeat is running is worse than one that says
"Not Checked Yet".

**2.5 Why the answer must be deterministic.** The same tool that produces the risky action is a poor
judge of its own output. Detection must be rule-based, inspectable and reproducible, so a verdict can be
argued with and a false positive can be fixed by editing a rule, not by re-rolling a model.

## 3. Mandatory Zero-Jargon Product Standard

This section is a requirement, not a style suggestion. A pass that ships jargon on a primary surface
fails review.

### 3.1 Primary surfaces are written for a smart neighbour

Every primary screen, card, status badge, notification, button and error message uses warm, everyday
language with **zero security jargon or acronyms**. That includes the words *hash*, *signature*,
*CVE*, *SARIF*, *MFT*, *Authenticode*, *MOTW*, *DNS*, *TLS*, *entropy* and every three-letter acronym.
If a sentence needs one of those words to be true, it belongs in a drawer.

### 3.2 The six primary screens

| Screen | Route | The one question it answers |
| --- | --- | --- |
| Home | `/` | Is anything waiting for me right now? |
| Apps & Code | `/apps` | Is this package, project or agent rule safe to use? |
| Copy & Paste | `/paste` | Is the text I just copied trying to trick me? |
| PC & Startup | `/pc` | Did anything new start with my PC or open a door? |
| Downloads & Files | `/downloads` | Is this file what it claims to be? |
| Email Checker | `/email` | Is this email really from who it says? |

### 3.3 Truthful status words

Only these five words describe state on a primary surface:

| Status word | Means | Never means |
| --- | --- | --- |
| `Watching Live` | A watcher is running and its last heartbeat is fresh | "You are protected from everything" |
| `Ready to Check` | The check exists and can be run now | "Already checked" |
| `Action Needed` | A finding needs a decision from the user | "Your PC is infected" |
| `Needs Quick Setup` | A prerequisite (a permission, a folder, an email file) is missing | "Broken" |
| `Not Checked Yet` | No heartbeat, no scan, or the last scan is older than its window | "Protected" |

The word `Protected` is forbidden as a status badge. A green light requires a live heartbeat plus a
scan inside its freshness window, and even then the card says `Watching Live` and names what was
checked. Stale data is shown as stale, never as success.

### 3.4 Where technical detail lives

Rule IDs (`WG-*`, `SG-SEC-*`), signal codes, weights, ports, digests, paths and CLI commands are
available on every finding, inside an expandable **Technical details** drawer (`<details>`), never as
the first thing on a card. The drawer is keyboard operable and needs no client JavaScript.

### 3.5 Honest empty, honest error

- Nothing scanned yet → `Not Checked Yet` with one button that starts the check.
- A check failed → plain-English cause plus the exact raw error underneath in muted text.
- A check is unavailable on this machine → `Needs Quick Setup` and the one missing thing, not a
  disabled button with no explanation.

## 4. Pillars and Acceptance Criteria

Each pillar is measured, not asserted. Bracketed passes are where the gate lands in
`ARCHITECTHANDOFF.md` Section A.2.

### Pillar 1 — Apps & Code (`slop`, Passes 0–6.5 complete; Passes 22–23 extend)

- `wonderguard check react` exits `0` with a `LOW` score from the live registry.
- A one-transposition typo of a popular package reports `TYPOSQUAT_PROXIMITY`, scores at least 35 and
  names the real package.
- A registry `404` reports `NON_EXISTENT_PACKAGE`, scores 95, resolves to `CRITICAL` and exits `1`.
- `--offline --json` is byte-identical across ten consecutive runs.
- Staging `.env` blocks the commit; staging `.env.example` does not; no raw secret is ever persisted.
- The one-click protect flow installs the commit hook, the terminal install guard and the project
  agent rule, and reports each step in plain English.

### Pillar 2 — Copy & Paste (`clip`, Passes 10–12)

- Pasted text containing zero-width, bidi or Tag characters is reported with the exact characters
  enumerated, not silently normalised away.
- A ClickFix-style "paste this into PowerShell" block is flagged before the user runs it.
- An OAuth URL with a device-code endpoint and a suspicious parameter is flagged; a plain login URL is
  not.
- Clipboard content is never executed, never written to disk and never rendered as markup.

### Pillar 3 — PC & Startup (`host`, Passes 13–15)

- A listener bound to `0.0.0.0` is classified differently from one bound to `127.0.0.1`.
- After a baseline is accepted, a new `Run` value, Scheduled Task, Service or WMI subscription is
  reported as drift with the exact location.
- Every read is read-only; the module writes nothing outside `%LOCALAPPDATA%\WonderGuard\`.

### Pillar 4 — Downloads & Files (`drop`, Passes 16–18)

- A file whose magic bytes disagree with its extension is reported.
- A ZIP whose central directory disagrees with its local headers, or which contains a path escaping
  the extraction root, is reported.
- A `.lnk` with whitespace padding and a trailing payload is reported.
- Quarantine is opt-in, reversible, and recorded in `install-manifest.json`.

### Pillar 5 — Email Checker (`mail`, Passes 19–21)

- `Authentication-Results` is trusted only from the top-most receiving MTA; a header injected lower in
  the chain is reported as untrusted, not obeyed.
- DMARC alignment is computed against a pinned Public Suffix List.
- A link whose visible text disagrees with its target is reported.
- Attachments are piped through `drop.scanBuffer` in memory and never written to disk by the scanner.

### Pillar 6 — One honest command centre (Pass 9, extended in Pass 22)

- One `<nav>` top strip with the six screens; the active item carries `aria-current="page"`.
- A persistent, collapsible left sub-view rail at `1440×900`; on narrow screens it becomes an
  accessible modal drawer with a focus trap and `Esc` to close.
- `Ctrl+K` opens a command palette that reaches every check by plain-English name.
- `@axe-core/playwright` reports zero serious or critical violations; `forced-colors: active` keeps
  every status distinguishable without colour.

### Pillar 7 — Install, diagnose, remove (Passes 8a–8c)

- `wonderguard doctor` reports each prerequisite as present, missing or broken, and exits `0` only when
  everything a check needs is present.
- `install-manifest.json` records every created file, registry value, profile block, hook and
  quarantine move.
- `wonderguard uninstall --dry-run` prints exactly what would be removed and changes nothing.

## 5. Storage Model

Split by ownership, never one global pile:

| Location | Holds | Lifetime |
| --- | --- | --- |
| `%LOCALAPPDATA%\WonderGuard\` | Machine-wide module state: `findings.jsonl`, atomic snapshots, `install-manifest.json`, baselines, runtime state | Per user, survives repository changes |
| `<repo>\.wonderguard\` | Per-repository `slop` state: scan history, project agent rule, hook facts | Per repository, committable only if the user chooses (ignored by default) |

Rules: one writer per store; append-only JSONL for findings; snapshots replaced by atomic rename with
Windows `EPERM`/`EBUSY` backoff; a partial trailing line is discarded on load; record caps are named
constants, never inline literals.

## 6. Native Launcher and Bridge

| Binary | Language | Responsibility |
| --- | --- | --- |
| `WonderGuard.exe` | C# 5 (`csc.exe` v4.0.30319) | One instance per session (named Mutex); creates a Job Object with `KILL_ON_JOB_CLOSE`; picks an OS-assigned port; starts the local server as a child; waits for a nonce health check; opens the browser at `?t=<random>` |
| `wg-helper.exe` | C# 5 (`csc.exe` v4.0.30319) | `WM_CLIPBOARDUPDATE` listener that respects password-manager exclusion flags; `FindFirstStreamW` for alternate streams and Mark-of-the-Web; `WinVerifyTrust` for signature facts; TCP/UDP socket table reads |

C# 5 constraints are absolute: no `async`/`await`, no string interpolation, no null-conditional
operators, no expression-bodied members, no `nameof`. Everything is compiled with
`csc.exe` v4.0.30319, `-langversion:5`, `/platform:anycpu`, and no NuGet dependency.

## 7. Non-Functional Requirements

| ID | Requirement | Target |
| --- | --- | --- |
| NFR-1 | Zero cloud dependency | No account, no hosted database, no telemetry, no runtime LLM |
| NFR-2 | Offline determinism | Every scanner accepts injected adapters; the suite runs with zero live HTTP |
| NFR-3 | Latency | p95 `< 150 ms` for one package, `< 500 ms` for a 30-dependency manifest, `< 2 s` for one clipboard check |
| NFR-4 | Secret custody | Redacted previews only; `redactSecret` is the only renderer |
| NFR-5 | Local-only surfaces | Bind `127.0.0.1`; session token + `Sec-Fetch-Site` on mutations |
| NFR-6 | Type safety | `strict`, `forceConsistentCasingInFileNames`, zero explicit `any`, ESLint zero warnings |
| NFR-7 | Injection resistance | Argument arrays with `shell: false`; no interpolated shell; no client-supplied path |
| NFR-8 | ReDoS resistance | `MAX_SCAN_LINE_LENGTH = 4096`, linear patterns only |
| NFR-9 | Bounded storage | Named caps per store; atomic writes; append-only findings |
| NFR-10 | Windows 11 first | Git Bash workflows, LF repo, lowercase `/public/**`, no symlink-dependent install |
| NFR-11 | Evidence-based completion | Every pass pastes its gate output into `STATUS.md` |
| NFR-12 | Plain English | Zero jargon on primary surfaces; technical detail in drawers |
| NFR-13 | Reversibility | Every install action recorded; `uninstall --dry-run` is exact |

## 8. Explicit Non-Goals

- No hosted service, multi-tenant backend or user accounts.
- No LLM call inside the detection path; verdicts are rule-based and reproducible.
- No sandbox, no runtime behaviour monitoring, no kernel component.
- No automatic remediation, auto-fix or credential rotation; quarantine is opt-in and reversible.
- No protection claim against malware already running at the same privilege — see `THREAT_MODEL.md`
  Section 5.
- No anti-tamper, no cloud reputation, no collective immunity.
- No dependency on a specific AI coding tool.
