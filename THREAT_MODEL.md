# Wonder Guard — Threat Model

Version: 1.0 (Pass 7 re-baseline)
Owner: Xavi (Lead Software Architect)
Executor: Iniesta / Freebuff (Windows 11 Terminal Executor)
Scope: the five shipping modules — `slop`, `clip`, `host`, `mail`, `drop` — the local dashboard that
fronts them, and the two native launchers that start and stop the process.

This document is deliberately unflattering. Wonder Guard is a local, deterministic advisory scanner
with a small set of hard gates; it is not an antivirus, not an EDR, not a sandbox and not a
virtualisation boundary. Section 5 lists, in plain terms, the attacks this product cannot stop. A
security tool that hides those limits is selling snake oil, and this project will not.

---

## 1. Assets Worth Protecting

| Asset | Why it matters | Where it lives |
| --- | --- | --- |
| The user's source repository | Contains unreleased code, and sometimes credentials in working copies | User-chosen project folders |
| The user's credentials | Tokens, keys and passwords that pass through clipboard, staged diffs and `.env` files | Never deliberately stored; only redacted previews are persisted |
| The npm install path | A malicious `postinstall` runs with the user's full privileges | `node_modules`, shell profiles, `package.json` |
| Machine startup state | Persistence and listening services decide what runs at every boot | Registry, Scheduled Tasks, Services, WMI, `netsh portproxy` |
| Files arriving from the network | Downloads, mail attachments, `.lnk`/`.url`/`.iso` containers | `Downloads`, mail clients, archive extraction |
| Wonder Guard's own verdicts | A forged or silently altered finding set is worse than no finding set | `%LOCALAPPDATA%\WonderGuard\` and per-repo `.wonderguard/` |
| The user's attention | A wall of jargon trains people to click through alerts | Every primary UI surface |

## 2. Trust Boundaries

Each boundary below is a real edge in the code: data crosses it, and the module on the near side
treats everything from the far side as hostile.

| # | Boundary | Untrusted side | Trusted side | What crosses | Enforcement |
| --- | --- | --- | --- | --- | --- |
| TB-1 | Network → scanner | npm registry JSON, HTTP headers, redirect targets, download bodies | `slop` scorer, `drop` magic-byte validator | Package metadata, versions, tarball bytes | Name validated before a URL exists; body byte-capped while streaming; redirects to a foreign origin refused |
| TB-2 | Clipboard → normaliser | Arbitrary Unicode from any application, including web pages and chat | `clip` text inspector | Text, ANSI escapes, bidi/tag characters, URLs | Never executed, never rendered as markup; normalised to a canonical form before rules run |
| TB-3 | Browser → local UI | Loopback HTTP requests from any local process or web page | Next.js route handlers | `Host`, `Origin`, `Content-Type`, request body | Per-launch `?t=` token → `HttpOnly; SameSite=Strict` cookie, `Sec-Fetch-Site: same-origin` on mutations, foreign `Origin` refused, no client-supplied filesystem path |
| TB-4 | Operating system → inspector | Registry keys, services, tasks, socket tables, Authenticode metadata, file streams | `host` and `drop` readers | Read-only machine state | Read-only by construction; no writes to inspected locations; output is data, never a command |
| TB-5 | Mail file → parser | A complete RFC 5322 message, its MIME tree, headers, HTML and attachments | `mail` parser and `drop.scanBuffer` | Headers, bodies, attachment bytes | Parsed as data with hard size/depth caps; `Authentication-Results` trusted only from the top-most receiving MTA; attachments piped into `drop`, never written to disk |
| TB-6 | Repository → CLI | `package.json`, `AGENTS.md`, `.npmrc`, skill files, staged diff | `slop` CLI and `slop` agent-config auditor | Manifest text, file paths, diff hunks | Paths confined to the resolved repo root; names validated; diffs truncated per line; hidden Unicode reported, never obeyed |
| TB-7 | User → product | A person reading a verdict, a button or an error | Decision to act or ignore | Meaning | Plain-English primary surfaces, truthful state words, technical identifiers only inside an expandable drawer |

The boundary that is **not** a security boundary: the local user account. Wonder Guard runs as the
user, and so does anything already running as that user. See Section 5.

## 3. In-Scope Threats

Each row names the module that owns the detection, the realistic attacker goal, the deterministic
control, and the finding the user sees.

### 3.1 `slop` — App Packages (supply chain)

| ID | Threat | Attacker goal | Control | Signal / rule |
| --- | --- | --- | --- | --- |
| T-SLOP-1 | Slopsquatting: an assistant invents a name and an attacker already registered it | Code execution via `postinstall` | Registry `404` scores 95 and blocks at the `60` line | `NON_EXISTENT_PACKAGE` |
| T-SLOP-2 | Typosquatting: a name one or two edits from a popular package | Install confusion | Levenshtein distance `1`–`2` against a pinned popular-name corpus, with a length floor | `TYPOSQUAT_PROXIMITY` |
| T-SLOP-3 | Malicious lifecycle script | Fetch-and-execute at install time | Token-level analysis of `preinstall`/`install`/`postinstall`; no regex over script text; weight 45, reported even when below the block line | `DANGEROUS_LIFECYCLE_SCRIPT` |
| T-SLOP-4 | Fresh, unmaintained, single-maintainer package presented as established | Trust laundering | Age, download and maintainer signals, additive and clamped | `NEW_PACKAGE_AGE`, `LOW_WEEKLY_DOWNLOADS`, `SINGLE_MAINTAINER`, `MISSING_REPOSITORY` |
| T-SLOP-5 | Hostile input to the scanner itself: encoded names, traversal manifests, ReDoS payloads, SSRF via redirect | Turn the scanner into the exploit | Name allowlist before URL construction, repo-root containment, `4096`-character line cap, manual redirect handling, streamed byte ceiling | Exit `2` with one actionable line |
| T-SLOP-6 | Agent-config poisoning in a protected repo: hidden Unicode in `AGENTS.md`/skills, unexpected MCP commands, `.npmrc` overrides, VS Code `runOn: folderOpen` tasks | Make the coding agent run something on open | `slop` agent-config auditor reports hidden characters, command entries and auto-run settings as findings | Pass 22 auditor rules |

### 3.2 `clip` — Copy & Paste

| ID | Threat | Attacker goal | Control | Signal |
| --- | --- | --- | --- | --- |
| T-CLIP-1 | ClickFix / "paste this into PowerShell" instructions | User executes a pasted command | Detect imperative shell patterns, download-and-run chains and encoded payloads in clipboard text | `CLIP_COMMAND_PATTERN` |
| T-CLIP-2 | Hidden characters: zero-width, bidi overrides, Tag characters `U+E0000`–`U+E007F` | Smuggle instructions past a human reader and into an agent | Normalise and enumerate every invisible character before rules run | `CLIP_HIDDEN_UNICODE` |
| T-CLIP-3 | ANSI/OSC escape sequences in copied terminal output | Rewrite the terminal display, set the window title, or abuse OSC 8 links | Strip and report control sequences; never render them | `CLIP_ANSI_ESCAPE` |
| T-CLIP-4 | Obfuscated PowerShell (`-enc`, backtick escapes, `FromBase64String`, string concatenation) | Evade pattern matching | Decode-and-normalise pass before matching, bounded iterations | `CLIP_OBFUSCATED_COMMAND` |
| T-CLIP-5 | OAuth device-code and consent phishing with parameters in the URL | Grant an attacker access to a real account | WHATWG URL parsing; flag device-code endpoints, unusual `redirect_uri`, punycode and credential-bearing query strings | `CLIP_OAUTH_ABUSE` |

### 3.3 `host` — PC & Startup

| ID | Threat | Attacker goal | Control | Signal |
| --- | --- | --- | --- | --- |
| T-HOST-1 | New listener on a routable interface | Remote access | TCP/UDP table audit, loopback vs `0.0.0.0` classification, baseline drift | `HOST_NEW_LISTENER` |
| T-HOST-2 | Persistence added after the baseline | Survive reboot | Baseline + drift over Startup, `Run`/`RunOnce`, `Wow6432Node`, Policies, Winlogon, IFEO, HKCU COM, Services, WMI subscriptions, Scheduled Tasks | `HOST_PERSISTENCE_DRIFT` |
| T-HOST-3 | Port proxy or firewall rule opened quietly | Pivot into the machine | `netsh portproxy` and rule inspection | `HOST_PORT_PROXY` |
| T-HOST-4 | Unsigned or invalidly signed binary in an auto-start path | Run attacker code at logon | Cached Authenticode verification result surfaced per entry | `HOST_UNTRUSTED_SIGNATURE` |

Baseline manipulation is a real limit: an attacker who edits the baseline first is invisible. The
baseline file is therefore inside the same trust boundary as the rest of the store (Section 5).

### 3.4 `drop` — Downloads & Files

| ID | Threat | Attacker goal | Control | Signal |
| --- | --- | --- | --- | --- |
| T-DROP-1 | Polyglot file: valid in two formats at once | Slip past a single-format check | Magic-byte validation across every claimed format, with mismatch reporting | `DROP_POLYGLOT` |
| T-DROP-2 | ZIP central directory disagrees with local headers; Zip-Slip paths; archive bomb; nested archive depth | Write outside the extraction root or exhaust the disk | Directory-vs-header comparison, absolute/`..` path rejection, declared-vs-actual expansion caps, depth cap | `DROP_ZIP_MISMATCH`, `DROP_ZIP_SLIP`, `DROP_ARCHIVE_BOMB` |
| T-DROP-3 | `.lnk` shortcut with whitespace padding and a trailing payload | Hide an executable argument from a human reviewing the shortcut | MS-SHLLINK parser that reports padding and trailing bytes | `DROP_LNK_PADDING` |
| T-DROP-4 | `.url`, `.library-ms`, `.iso`, `.vhd(x)` containers used to launder a payload | Present a container as a document | Container-aware inspection and provenance reporting | `DROP_CONTAINER` |
| T-DROP-5 | Mark-of-the-Web stripped or forged | Remove the browser's provenance warning | Alternate data stream and MOTW inspection via `FindFirstStreamW` | `DROP_MOTW_MISSING` |

Quarantine is opt-in and reversible: a moved file is recorded in the install manifest so the user can
put it back. Wonder Guard never deletes a user file.

### 3.5 `mail` — Email Checker

| ID | Threat | Attacker goal | Control | Signal |
| --- | --- | --- | --- | --- |
| T-MAIL-1 | SPF/DKIM/DMARC failure or misalignment | Impersonate a brand | Read `Authentication-Results` only from the top-most receiving MTA; check DMARC alignment against a pinned Public Suffix List | `MAIL_AUTH_FAIL` |
| T-MAIL-2 | Display-name spoof and confusable domain | Fool the reader | UTS #39 confusable comparison of the visible name against the real domain | `MAIL_CONFUSABLE_DOMAIN` |
| T-MAIL-3 | Link whose text disagrees with its target, or a redirect chain | Send the reader somewhere else | HTML anchor-vs-`href` comparison and bounded redirect unwrapping | `MAIL_LINK_MISMATCH` |
| T-MAIL-4 | Encoded headers/parameters hiding the real recipient or filename | Obscure intent | RFC 2047 / RFC 2231 decoding before display | `MAIL_ENCODED_HEADER` |
| T-MAIL-5 | Malicious attachment | Code execution from a mail client | Decoded attachment bytes piped through `drop.scanBuffer` without touching disk | inherits `drop` findings |

### 3.6 Cross-module

| ID | Threat | Attacker goal | Control |
| --- | --- | --- | --- |
| T-X-1 | Multi-stage chain (mail → download → install) | Split an attack across modules so no single verdict looks severe | Deterministic incident correlation: one incident groups findings by shared URL, hash and time window |
| T-X-2 | Tampering with persisted verdicts to hide an incident | Rewrite history | Single-writer append-only JSONL plus atomic snapshots; a torn write is detected and discarded on load |
| T-X-3 | Local web page driving the dashboard API | Run scans or read verdicts without permission | Session token cookie, `Sec-Fetch-Site`, `Origin` and `Host` checks on every mutating route |

## 4. Self-Protection Controls

These are the controls that protect Wonder Guard from being used against its own user.

| Control | What it does | Where |
| --- | --- | --- |
| Per-launch session token | `WonderGuard.exe` opens the browser at `http://127.0.0.1:<port>/?t=<random>`; the server exchanges the token for an `HttpOnly; SameSite=Strict` cookie and rejects any request without it | `src/proxy.ts` (Next.js 16), native launcher |
| Same-origin mutation guard | Mutating endpoints require `Sec-Fetch-Site: same-origin`; a foreign or opaque `Origin` is refused with `403` | Every `POST` route handler |
| Loopback bind | The server binds `127.0.0.1` only; `0.0.0.0` is a defect, not a deployment option | Launcher, dev scripts |
| Host allowlist | A request whose `Host` is not the loopback authority is refused before routing | `src/proxy.ts` |
| Job Object with `KILL_ON_JOB_CLOSE` | The child server cannot outlive the launcher; closing the launcher or killing it takes the server with it | `WonderGuard.exe` (C# 5) |
| Mutex | One launcher instance per user session; a second double-click focuses the running window instead of starting a second server | `WonderGuard.exe` |
| OS-assigned port + nonce health check | No fixed port to squat; the launcher probes a nonce endpoint before opening a browser | `WonderGuard.exe`, `wg-helper.exe` |
| Single-writer append-only JSONL | One process appends; writes are `O_APPEND`, snapshots are atomic renames with Windows `EPERM`/`EBUSY` backoff; readers tolerate a partial trailing line | `%LOCALAPPDATA%\WonderGuard\` |
| Output sanitisation | Terminal output containing ESC/OSC/CSI sequences is stripped before it reaches a terminal or a report | `TerminalSanitizer` + ESLint rule (Pass 8a) |
| Path canonicalisation | Every user-supplied path resolves and must stay under its declared root; reserved device names, UNC paths and symlinked escapes are refused | `PathCanonicalizer` (Pass 8a) |
| Resource limits | Every parser has a byte, depth, entry-count and time cap; long jobs run in a `worker_thread` with a timeout | `ResourceLimits`, timeout runner |
| Reversible install | `install-manifest.json` records every file, registry value, profile block and hook Wonder Guard created, so `wonderguard uninstall --dry-run` can list exactly what would be removed | `%LOCALAPPDATA%\WonderGuard\install-manifest.json` |

## 5. Explicit Out-of-Scope Threats (Zero Snake-Oil Disclosure)

Wonder Guard does not claim any of the following. If a future release changes one of these, this
section is amended first, in writing.

### 5.1 Malware already running at the same privilege

Anything running as the same user — and therefore anything running as Administrator — can read,
modify or delete `%LOCALAPPDATA%\WonderGuard\`, including `install-manifest.json`, the JSONL store and
any baseline. It can also patch the binaries or set `DEBUG`/proxy environment variables for the
process. Wonder Guard's verdicts are only as trustworthy as the machine they are computed on. It is
an advisory tool for a machine the user still controls, not a tamper-proof log.

**Consequence, stated plainly:** an attacker who is already resident can hide from Wonder Guard, can
forge a clean report, and can disable it. Wonder Guard is a seatbelt against mistakes and against
drive-by supply-chain tricks, not a defence against an intruder who already has the keys.

### 5.2 Kernel-mode malware and rootkits

A driver, a bootkit, or anything below usermode can falsify every input Wonder Guard reads: process
lists, socket tables, registry views, file contents, Authenticode results. Cross-view-diffing or
kernel-level attestation is not implemented and is not planned. Out of scope.

### 5.3 Administrator-level attackers and privilege escalation

Wonder Guard does not detect privilege escalation, does not monitor token manipulation, and does not
protect its own files with an ACL that an Administrator cannot change. If the threat you care about
is a local Administrator account you do not control, this product is the wrong tool.

### 5.4 Network man-in-the-middle outside `127.0.0.1`

The dashboard is loopback-only and unencrypted by design, because the traffic never leaves the
machine. TLS interception, a hostile local proxy, a compromised DNS resolver, or a router performing
transparent interception of registry and download traffic are out of scope. Package metadata and
downloads are fetched over HTTPS with certificate validation; if the host trust store is compromised,
so is that guarantee.

### 5.5 Device-code phishing without a malicious URL parameter

`clip` can flag a device-code URL that carries suspicious parameters. A plain
`https://example.com/device` that a user is socially engineered into visiting, with the code typed in
by hand from a phone call, contains nothing a static URL check can distinguish from a legitimate
login. Wonder Guard does not read the user's browser history, does not watch clipboard history
continuously by default, and does not authenticate on the user's behalf. Social engineering that
leaves no artefact is out of scope.

### 5.6 Other explicit non-goals

- **No sandbox.** Wonder Guard does not contain the execution of a package, an installer, a document
  or a macro. Static inspection before execution is the whole product.
- **No runtime behaviour monitoring.** No hooks, no ETW consumer, no driver. A file that behaves
  badly only after it runs is outside what a static pass can see.
- **No cloud reputation, no telemetry, no upload.** Zero accounts, zero cloud dependency, zero
  runtime LLMs. That also means no collective immunity: a brand-new attack seen by nobody else stays
  unseen here.
- **No anti-tamper.** See 5.1.
- **No guarantee of completeness.** Every detector is a finite rule set. Absence of a finding means
  "none of our rules fired", never "this is safe".
- **No protection of other user accounts.** The store is per-user; another account on the same PC
  has its own.

## 6. Assumptions

1. The user's Windows 11 install is not already compromised at the kernel or Administrator level.
2. The user runs the launcher as themselves and does not run it elevated; Wonder Guard never asks for
   elevation.
3. `%LOCALAPPDATA%` is on a local NTFS volume that supports atomic rename and alternate data streams.
4. The npm registry, the Public Suffix List and Authenticode trust stores are fetched over HTTPS from
   their canonical origins.
5. The user reads the primary surface, not only the badge colour.
6. Git is present on `PATH` for `slop`'s staged-diff inspection; without it, staged checks report a
   clear setup error instead of guessing.

## 7. Residual Risk Register

| Risk | Likelihood | Impact | Mitigation in place | Accepted? |
| --- | --- | --- | --- | --- |
| Resident same-user malware hides itself | Medium on an already-infected host | High | Append-only log, manifest, honest disclosure | Yes — documented, Section 5.1 |
| A novel package attack scores below the block line | Medium | Medium | Every signal is still reported; weight table is public | Yes |
| False positive blocks a legitimate install | Low | Medium | Deterministic rules, override with `--no-verify`-style bypass documented per surface | Yes |
| Local web page attempts to drive the API | Low | Medium | Session cookie + `Sec-Fetch-Site` + `Origin`/`Host` guard | Yes |
| Archive/parser DoS | Low | Medium | Byte, depth, entry and time caps; `worker_thread` timeout | Yes |
| Terminal escape injection through scanned output | Low | Medium | `TerminalSanitizer` before any terminal write | Yes |
| Baseline edited by an attacker to mask drift | Low (requires prior access) | High | Baseline lives in the user store; disclosed | Yes |

## 8. Change Control

This document is amended, never silently edited, when a module boundary, a trust boundary or an
out-of-scope claim changes. Pass 7 authored version 1.0. Any later pass that adds a network call, a
new persisted field, a new privileged read, or an elevation request must state which row above it
changes and why.
