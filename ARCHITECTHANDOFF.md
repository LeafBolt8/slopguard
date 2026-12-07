# Wonder Guard — Architecture Handoff

Repository: `C:\Projects\wonderguard` (`/c/Projects/wonderguard`)
Platform: Windows 11, Git Bash, Node.js 24.22.0, npm 11.19.1
Package manager: `npm` (locked — no pnpm, yarn or bun lockfiles in this repository)
Product name: **Wonder Guard** — Shedinja's Wonder Guard: only safe, verified actions pass; threats are
blocked deterministically on your PC with zero cloud accounts and zero runtime LLMs.
Document status: Pass 10 complete — Module 2 `clip` now has its engine and CLI: a Unicode/bidi/Tag/
ANSI normaliser, ClickFix and obfuscated-PowerShell rules, embedded-secret warnings, a WHATWG URL
inspector, an HMAC-keyed in-memory dedupe cache, a clipboard watch adapter, and `scan-text`,
`inspect-url` and `watch` verbs. Pass 9 supplied the command centre, Pass 8c the native launcher, and
neither Module 1 nor the dashboard changed in this pass.

Module 1 (`slop`, shown in the product as **Apps & Code**) is built and verified through Pass 6.5 at
commit `7cb30cf`, and its 208 unit tests and 42 Playwright tests still pass after Pass 9. Passes 7 and
7.5 changed documentation, skills and archive only. Host facts measured in Pass 7.5 stay in Section H.

---

## Verified Skill Inventory (read this first)

`ls -1 .agents/skills | wc -l` on disk returns exactly **79** folders after the Pass 7 delta install,
and `.claude/skills/` mirrors all 79 with identical content hashes. This is the canonical set for every
session; Section A.3 holds the same names one per line with a SHA-256 content manifest, and A.4 maps each
folder to the passes it governs.

```
agent-security-audit, ask-matt, audit-ai-design-slop, brainstorming, chief-of-staff, claude-handoff,
code-review, code-review-security, codebase-design, diagnosing-bugs, diagnosing-superpowers,
differential-review, dispatching-parallel-agents, domain-modeling, executing-plans,
finishing-a-development-branch, fp-check, frontend-design, git-guardrails-claude-code, grill-me,
grill-with-docs, grilling, handoff, humanizer, implement, implement-spec,
improve-codebase-architecture, loop-me, migrate-to-shoehorn, no-ai-design-slop,
nodejs-cli-best-practices, playwright-best-practices, playwright-cli, pr, property-based-testing,
prototype, receiving-code-review, requesting-code-review, research, retro, scaffold-exercises,
secrets-detection-patterns, security-best-practices, security-review, security-threat-model,
setup-matt-pocock-skills, setup-pre-commit, setup-ts-deep-modules, sharp-edges, skill-scanner,
software-factory, stride-analysis-patterns, subagent-driven-development, supply-chain-risk-auditor,
systematic-debugging, tdd, teach, test-driven-development, to-questionnaire, to-spec, to-tickets,
triage, using-git-worktrees, using-superpowers, variant-analysis, vercel-composition-patterns,
vercel-react-best-practices, verification-before-completion, wait-what, wayfinder,
web-design-guidelines, webapp-testing, wizard, writing-beats, writing-for-agents, writing-fragments,
writing-plans, writing-shape, writing-skills
```

Count check: 76 carried from Pass 0 + `fp-check` + `supply-chain-risk-auditor` + `variant-analysis` = 79,
identical to `ls -1 .agents/skills | wc -l`. No folder was removed, renamed or replaced.

---

## Section A — Boot Instructions, Locked Roadmap & Pinned Skill Inventory

### A.1 Cold-Start Boot Instructions

Two roles drive this project and they never blur.

**Xavi — Lead Software Architect.** Issues every unit of work as a 4-section specification:
1. Scope — exactly what will exist after the pass and what will not.
2. Contracts — schemas, function signatures, CLI surface, exit codes and invariants.
3. Verification gates — the literal commands whose output proves the pass is done.
4. Handback — the files touched, the measured results and the open decisions.

Xavi does not run terminal commands and does not author application code directly. Xavi reviews specs
against invariants, rejects work that fails a gate, and locks the next pass.

**Iniesta / Freebuff — Windows 11 Terminal Executor.** Executes the specification literally. Iniesta
creates files, runs `npm`/`git`/`npx` commands, runs the Vitest and Playwright gates, performs the
Playwright UI audit where a pass requires it, records measured evidence verbatim, and updates
`ARCHITECTHANDOFF.md`, `STATUS.md` and `HANDOFF.md` at the end of every pass. Historical logs live in
`PASS_ARCHIVE.md`; the active window keeps the last three passes only. When every gate is green, Iniesta
commits on `main` and then pushes automatically — see the mandatory auto-push rule in A.5.

**Cold-start sequence for any new session (run in this order):**
1. Read `ARCHITECTHANDOFF.md` Sections A–E, then `STATUS.md`, then `HANDOFF.md`, then `THREAT_MODEL.md`.
2. Confirm the working directory is `C:\Projects\wonderguard` and that `.agents/skills/` contains the
   79-folder inventory in A.3. Do not invent skill folder names.
3. Read the current pass row in `STATUS.md` and open with a `Load skills:` first line naming only
   verified folders from A.3.
4. Re-run the verification gates for the current pass before writing code. A pass that cannot reproduce
   its own gates is not complete.
5. Never begin a pass while the previous pass row is not `COMPLETE`.
6. After a pass's gates pass and its commit exists, push `main` and any unpushed tags before reporting.
   The A.5 auto-push rule is mandatory, and it never applies to a failed gate or a halted pass.

### A.2 Locked 26-Pass Rolling-Wave Roadmap

Pass numbers, ports and deliverables are locked. Scope may only be reduced by Xavi in writing. One pass
per port, sequential and exclusive, torn down to `http=000` before the next begins.

| Pass | Port | Theme | Locked deliverables |
| --- | --- | --- | --- |
| 0 | — | Foundation | Git repo, LF config, skill inventory, `.gitattributes`, four documents | 
| 1 | 3001 | Scaffold and design foundation | Next.js 16 + React 19 + TS strict, Tailwind v4, Vitest, Playwright, ESLint, tokens, four routes |
| 2 | 3002 | CLI supply-chain scanner | `check`, `audit`, `parseArgs`, injected `RegistryClient`, typosquat, lifecycle analyzer |
| 3 | 3003 | Staged secret gatekeeper | `scan-staged`, `install-hook`, `SG-SEC-001`..`010`, entropy, `4...4` redaction |
| 4 | 3004 | Local dashboard | `ui` on loopback, compound components, four routes over the audit store |
| 5 | 3005 | Adversarial benchmark | 60 fixtures, reproducible report, portfolio README |
| 6 | 3006 | 1-click launch and onboarding | `.bat` launcher, `ui --open`, discovery, folder picker, `protect` |
| 6.1 | 3007 | Plain-English onboarding | 16 MiB cap, central audit sync, `Step 1 → 2 → 3` |
| 6.2 | 3008 | Heavy packuments and friendly errors | 64 MiB cap, `formatFriendlyActionError` |
| 6.3 | 3009 | Zero-touch auto-guard | shell `npm()` guard, `AGENTS.md` rule, staged-manifest audit |
| 6.4 | 3010 | Project Status tab | `getProjectsProtectionStatus`, `/status`, plain-English revamp |
| 6.5 | 3011 | `/status` guard-state sync | `toSystemTerminalGuardStatus`, prop adoption |
| **7** | **3012** | **Re-baseline delta** | **Zero-jargon PRD, `THREAT_MODEL.md`, `PASS_ARCHIVE.md`, 26-pass roadmap lock, contracts, pinned skill audit — docs, skills and archive only** |
| 7.5 | 3013 | Read-only Windows 11 environment spike | Measure PowerShell cold-start ms (with and without `-NoProfile`), `csc.exe` language version, Smart App Control `VerifiedAndReputablePolicyState`, Defender behaviour on a hidden launcher, `$PROFILE` paths and `ExecutionPolicy`. Read-only: no install, no service, no registry write |
| 8a | 3014 | Core contracts and security kernels | `Finding` union + SARIF 2.1.0 mapper; `%LOCALAPPDATA%\WonderGuard\` single-writer append-only JSONL + atomic snapshot store with `EPERM`/`EBUSY` backoff; `TerminalSanitizer` + ESLint rule; `PathCanonicalizer`; `ResourceLimits`; `SafeSystemSpawn`; `worker_thread` timeout runner; per-launch `?t=` session cookie + `Sec-Fetch-Site` guard |
| 8b | 3015 | Unified CLI | `wonderguard` with exit `0` clean / `1` findings / `2` usage / `3` internal; idempotent copy-verify `.slopguard/` → `.wonderguard/` migration; `slopguard` stderr deprecation shim for one release; `wonderguard doctor`; `%LOCALAPPDATA%\WonderGuard\install-manifest.json`; `wonderguard uninstall --dry-run` |
| 8c | 3016 | Native launchers (C# 5) | `WonderGuard.exe`: Job Object `KILL_ON_JOB_CLOSE`, named Mutex, OS-assigned port, nonce health check, browser open at `?t=<random>`. `wg-helper.exe`: `WM_CLIPBOARDUPDATE` listener respecting password-manager exclusion flags, `FindFirstStreamW` ADS/MOTW, `WinVerifyTrust`, TCP/UDP socket table |
| 9 | 3017 | Command centre | `<nav>` top strip with `aria-current="page"`; persistent collapsible left sub-view rail at `1440×900` and accessible modal drawer on narrow screens; `Ctrl+K` palette; `@axe-core/playwright`; `forced-colors: active` |
| 10–12 | 3018–3020 | Module 2 `clip` (Copy & Paste) | Unicode/bidi/Tag (`U+E0000`–`U+E007F`)/ANSI/ClickFix/obfuscated-PowerShell normaliser; WHATWG OAuth URL inspector; CLI `scan-text` (stdin), `inspect-url`, `watch`; HMAC-keyed in-memory dedupe; zero-jargon UI; E2E |
| 13–15 | 3021–3023 | Module 3 `host` (PC & Startup) | TCP/UDP listener auditor; Windows persistence baseline and drift (Startup, `Run`/`RunOnce`, `Wow6432Node`, Policies, Winlogon, IFEO, HKCU COM, Services, WMI subscriptions, Scheduled Tasks, `netsh` portproxy, cached Authenticode); CLI `ports`, `baseline`, `check`, `accept`; zero-jargon UI; E2E |
| 16–18 | 3024–3026 | Module 4 `drop` (Downloads & Files) | Built before `mail`; pure `scanBuffer(bytes, nameHint)`; multi-format polyglot magic-byte validator; ZIP central-directory vs local-header mismatch, Zip-Slip, ADS, bomb caps; `.lnk` whitespace-padding and trailing-payload parser; `.url`/`.library-ms`/`.iso`/`.vhd(x)` and MOTW provenance; CLI `scan`, `watch-downloads`, opt-in reversible quarantine; runtime-generated temp fixtures; zero-jargon UI; E2E |
| 19–21 | 3027–3029 | Module 5 `mail` (Email Checker) | RFC 2047/2231 MIME parser; top-MTA `Authentication-Results` trust boundary; pinned Public Suffix List DMARC org-domain alignment; UTS #39 confusable URL and redirect unwrapper; HTML mismatch checks; attachments piped through `drop.scanBuffer`; CLI `inspect <file.eml>`; zero-jargon UI workbench; E2E |
| 22 | 3030 | Correlation and hygiene | Cross-module deterministic incident correlation; `slop` AI agent-config auditor (`AGENTS.md`/skills hidden Unicode, MCP commands, VS Code `runOn: folderOpen`, `.npmrc` overrides); read-only Windows hygiene tile; `wonderguard demo`; redacted support-bundle export |
| 23 | 3031 | CI and delivery | GitHub Actions `windows-latest` workflow; `dependency-cruiser` module-boundary gate; `fast-check` property-based fuzzing; SBOM; zero-jargon portfolio `README.md` |

**Pass status.** Passes 8a (`3014` — core contracts and security kernels), 8b (`3015` — unified CLI,
migration, `doctor`, install manifest), 8c (`3016` — native C# 5 launcher and helper), 9 (`3017` —
zero-jargon command centre with `Ctrl+K` and `@axe-core/playwright`) and 10 (`3018` — Module 2 `clip`
engine and CLI) are `COMPLETE`; their modules, gates and smoke evidence are Sections I, J, K, L and M.
**Pass 11 (`127.0.0.1:3019` — Module 2 `clip` Copy & Paste zero-jargon UI) is `LOCKED` and is the next
pass.**

**Wave structure.** Wave 1 (Passes 7–9) is the foundation: honest docs, environment facts, shared
kernels, one CLI, one launcher, one shell. Wave 2 (Passes 10–21) builds each detection module as three
passes — engine and CLI, then UI, then E2E and hardening — in the order `clip` → `host` → `drop` →
`mail`, because `mail` depends on `drop.scanBuffer`. Wave 3 (Passes 22–23) is correlation, CI and
delivery. No wave starts before the previous wave's gates are green.

### A.3 Pinned `.agents/skills/` Inventory and SHA-256 Manifest

Captured from the Windows 11 host in Pass 7 after the delta install. 79 entries, sort order, with a
deterministic content hash per skill folder.

**Manifest recipe (reproducible, read-only).** For each skill folder, list every regular file, sort by
POSIX-style relative path, form the line `"<relpath>\0<sha256(file bytes)>"`, join with `\n`, and take
the SHA-256 of that UTF-8 string. No timestamps, no absolute paths, no directory entries, so the digest
is machine-independent. Symlinks are counted and refused as findings; the tree currently has none. The
hashes below were computed against the LF-normalized working tree, which is the form the repository
commits (`.gitattributes`: `text eol=lf`), so a fresh clone reproduces them byte for byte.

```
agent-security-audit|ab0b31be21b9d44ede53e4d3b8744fffec1ce3cd13446e0989c857abf51e4a98
ask-matt|336b2e924c0e61f4fbc01a6c08054c65abc3ed1ec533eb3e996b844f8a23b899
audit-ai-design-slop|1b28734c01b1aeb55674b7bc7c53f0a76b3c693ff0f8089a6a0aa706f81ece81
brainstorming|2dd4c5abe0d2583771635451e52e01fb66a8d91b00c3f3c08e0f289704cd4678
chief-of-staff|1de14394d15b5a367bba380734012372285f66871308fd9d3f4d126e157aa87e
claude-handoff|f1fe2a6d639244980d7bbf5883f4c71e04070f6b9b038b98adc091b7af1bdc44
code-review|47a84373b879c43fe5183978551852f16c49fe64bc3e47354df42fb4b97cb2ac
code-review-security|1484d12537996dadc4b8df448c4760eef7d5b3e049e47c976f35829f84a9ccbf
codebase-design|8469674d18cca2f7988d65d6e4116017e773c0b55d557fbcd84eedaa665d4d3d
diagnosing-bugs|913fc4debe0d43e0e23523e6254cf58e76d1ad3fc46e3815c30cf7576e26fab7
diagnosing-superpowers|ef95d7671ce5c9abcefd737897a3c0a365d26cecca4155825f079fd012798b26
differential-review|18d4b3a71d6d140dbfe0042ba50d5b75ee2552a13a18ea71616549f029dd53cd
dispatching-parallel-agents|24c720b5624ce789560ec9fe227eff9baaeebb7745646cf2f7df29565c23e141
domain-modeling|429ec79a0a14eab696875ecb5d37cc0ab55a39d38082b5ab799e9763c24e0268
executing-plans|3ecf4604da91d9e48b5d348fedbbfe17ed2607dd5354491b4dc8864bc756c127
finishing-a-development-branch|addffe21c64918eda1925f02022774c3e1df7db5377be75c291802227768c5cf
fp-check|178079252075e1c3174dc88105e0e98a647ae6cc451402c9390e0e98616eaaf3
frontend-design|96282f8df2b4be7387ea0edfe37ae31ae089d6971dc1af3c6d1bdc5ae9ca96d8
git-guardrails-claude-code|e950bec374ac906110997453a7efcad03b8d8ad8e6079565bff82fb57332a525
grill-me|5a54e89fb21af31be6bec483725d81cce4fe1a81af069c8478a5f90f73420098
grill-with-docs|1e874307dc93d583ba8c6168ac7483d8251cedf609f6c6c31cd39226a4f644dc
grilling|40228e56cff0b928f4ed21299f6e37d8428704b35f4e234239571226938a8f6f
handoff|3656d2e753a1448f4274e5681874de6e9e07397ff75334d1ab6e9622d7b75c25
humanizer|7b4b41427e08147568637a12f7d8ee05ca88503240c52473fbafb7a92f47bc3f
implement|1700f94a5ab4a9d682430a20c67613538d7c5d44bc9493b9a3d7459695bd74ec
implement-spec|9e35be0ebbee53fbdfa52847904b3fb4e4d6293a29e0226100d260831e83a907
improve-codebase-architecture|e97771656d42aca55d805407f31dd3def66897a5f83b9b4ee2444b64d682f06d
loop-me|fdbe57a4b47467d1a61e1d9fea295921b7561c6640fad3fe063c9559e9b99f46
migrate-to-shoehorn|168d1da54601aba523069734759bd09ab3b9f1df8f9326e4d54a31b080f422f0
no-ai-design-slop|3788ca726094231b41f48990b4dd915d8170a6dbb9f07e614b0e91c5d182d6e3
nodejs-cli-best-practices|f35722cb3827f2a76ffa153235c32b1a7d1d4df0537c36c99e0a8f8f32d341d2
playwright-best-practices|5f4822a0df3a9acd6150e164a3a53876621b373d3745b35fbc9e84a7804b718d
playwright-cli|08fc95552f185f7107ad6999090cf48a409cd1f4aa28afcf2d5b120cc456e9f8
pr|936c3c055a2bf2029f136b280a272c00ca2d53391875695b422091bd402596c2
property-based-testing|a6ded59d52ac551f903d86bd92f23c2a779e0e4c6c45dab3cb7686e5ebb82f45
prototype|fb30401666ed4eedd0bcc39417c1f20fb500bdd88aacb4c1bfda3387f713d063
receiving-code-review|9e67888034ed1c6d60fdaf72212785b985c577d29def0337ec729fae2739f9c2
requesting-code-review|589b5cfa761559e2d4cc4db03f7af0fe5047a769d78792943522e5d93ddb4cf8
research|a34dff371d603679eda7ceb2bbed95a5ee844f07232e5540ec62f4a2c2ac0bbc
retro|e2fb391b208973f933b6612175568762c2fb67a27134c8ad0cd86a8a1fcd9957
scaffold-exercises|e5ac2379d94b1357a0a7b84381ceddaf6a5ba682cc4e72ad4d081eb35330ff95
secrets-detection-patterns|962dbf1e67679e2fd421506130ecfd492b5d05a59bfeb0afa7378507c24094e4
security-best-practices|19fb7cc50d3d0f5af7b049b2b974bb42dc40ca329fced4f31131bda2e5726c61
security-review|56d74950c9bc66e92757f662e0c1e618cc60935701a613f2e0a580bcc47c197a
security-threat-model|fdeb7a94a888c97b8771dde816466a920771386f17474b6e3292c3157896ea4c
setup-matt-pocock-skills|31a2c3ad5c0b05fc3ffe1cde32e5f15427220259f1e76839345b80f3c91896d7
setup-pre-commit|a5f3562ae6275ac163da30d0f86312102d4eac3767337811c7d2dedb910fbc24
setup-ts-deep-modules|03ac009c5b3d11a07636ba515c207611252fcb6e13398fba418771e9b127adea
sharp-edges|c8440f903fa27d893a75b3774cdf9e75fc0165e738ecdca17534509119aeb30c
skill-scanner|e0ade48d6789e3a5490fe66537121fa0cead306bd2a0d0b68a3643842df7803a
software-factory|1f26fda31deaf89e8ebc78d57f0dceb90cc834994cd6239af1e7bb77b40cf131
stride-analysis-patterns|3bd94459dc146e14921d3e132abb7d9ba99aaf5ace7c57e3041c15aa96ce74f9
subagent-driven-development|32f3ff0f246d06a4afa656ddbe47e85198a86fb01522344b2d208b74ce680d02
supply-chain-risk-auditor|d618093c858aab562386e7c777115b6d3efd9d72a1d2c560882bee8ff4e5e4dc
systematic-debugging|c27bb46bd431868cf000d12bbfdb1169985e1bb33d0b8a0036b965b554d7f2d4
tdd|8edc76d7ddb57ca9623658633f48cc21ed3ad03861d44db2352bdde5bb978cf1
teach|677a7100c56345ef99344d9332f1b41ab57fa7f331364c06acf00503f389c1b1
test-driven-development|7737cde5b79ff554a83a5b8dd9a87c6250b268219c3aaf8f050669caba68e8a4
to-questionnaire|9099db645bc67fe17ce2e944633ecde9798c9c14ec4a0492128302dfdea85eba
to-spec|204f324b4540a619fcb11fb15e5104f8dff74ac6e2af15b327a0090c67cc307f
to-tickets|a5e015ba28cce9c81754579fc180efe22e91d0950f5a8bb937a0d6652f90f8a5
triage|ec1f6d7067c4e91fdb7def45b5de40b07e7548d0b990d45c3ea380553ebcf648
using-git-worktrees|90cf9bff0b647fbb8571a2933c61304218fd29e52e00784c6043ddac3d4ba43f
using-superpowers|49d8246467e384c73243ddc22698cbc00ce94755221c4a8ced1f4fb3129bf6f3
variant-analysis|d655a5f0c8c7f43ba5765ab8caf1f11233c7e2917f83b6cc792fdbbc7e014076
vercel-composition-patterns|27d77a9e3f8d2692c56d7cd203aa98683c2d0f2078ed6fe76f05b1d4e2578b19
vercel-react-best-practices|bd5a376ce7cce6d60310f6cb3c9546e3960bbc21a0ccb84699c7ca3a2067f2aa
verification-before-completion|d814ecc4d6a11c2f0a28611421ba30f003732973845bb2eeef835f727b372539
wait-what|fad5781451f9f991b6fe3c202bcd639168bd2deb7309e10ce2bb0bc6042ba517
wayfinder|e9804c01b79a90a52df5fe5df29a5ca76e070fa2885eaf32033882664f7615ad
web-design-guidelines|f7473226af15e058cd8ef20049dcbcdaa19123f87e5674f73ee4f4d9276c6005
webapp-testing|0ef87a4ea876c9664f31328aa0ca14fb608de20ec8d65a968bbb6235e06f29c5
wizard|283ce395fa5bc09bfb212f7b24db8b22c1d5e20a2653577ca0ae336828e4e59f
writing-beats|c4d62dbdddfa3cb3b1de5d651eba89e12979fc407da9634db652c9bcf16f979b
writing-for-agents|c1a787576e36ce05de9d18b6b3f1fbefcea290e556104656013350c5dbe139a9
writing-fragments|d243aa5994d89ac5236a224f68ad679a2483a3dfc1451ffe8f9438198f903648
writing-plans|710874df8470dd2b8c06ec32bcbd6138cb465d096cd548cb125a22c5f58f2212
writing-shape|da65dad25c4fa7037486095d4b917fbef4b18a97fe7cd70a545065cd39139db9
writing-skills|de6565ba87541adf69bd8ecab27c18bacd195daf33f6298cb78d754090b7de73
```

**Supply-chain audit result (Pass 7, read-only Node inspection).**

| Check | Result |
| --- | --- |
| Trees scanned | `.agents/skills` and `.claude/skills` |
| Skill folders | 79 in each tree |
| Files hashed | 515 in each tree |
| Symlinks | 0 |
| Mirror comparison | `onlyAgents=[]`, `onlyClaude=[]`, `differing=[]`, `MIRROR_IDENTICAL=YES` |
| Hidden/bidi/tag characters | 8 hits, 4 unique sites, all in reference Markdown — never in executable code |
| Executable scripts in `.agents/skills` | 27 (`.sh`, `.ps1`, `.psm1`, `.bat`, `.cmd`, `.js`, `.cjs`, `.mjs`, `.py`) |
| Pipe-to-shell / exfil patterns in executable scripts | none |
| `static-analysis` | requested, but no such skill exists upstream in `trailofbits/skills` (the repo exposes it as a plugin/workflow, not a skill folder); the CLI selected 3 of 4 names and printed `Selected 3 skills: variant-analysis, supply-chain-risk-auditor, fp-check` |

The 4 unique hidden-character sites are documentation, not payloads, and are recorded here so a later
audit does not rediscover them as a surprise:

1. `sharp-edges/references/lang-swift.md:96` — a family emoji (`👨‍👩‍👧‍👦`) built from U+200D joiners inside
   a Swift string-literal example.
2. `skill-scanner/references/prompt-injection-patterns.md:72` — the sentence that *documents* the
   zero-width-space evasion technique, containing one U+200B as the example.

Both are the same class of false positive as the Pass 0 pipe-to-shell hit: a security reference that
quotes an attack. No skill script writes to a shell profile, reads a credential, or fetches and executes
remote content.

**Delta install (Pass 7).** `npx --yes skills add trailofbits/skills -y --copy -s fp-check
static-analysis supply-chain-risk-auditor variant-analysis` with `DISABLE_TELEMETRY=1` at project scope;
verified folder names on disk are `fp-check`, `supply-chain-risk-auditor`, `variant-analysis`.

### A.4 Skill Usage Matrix

Every verified folder mapped to the passes where it governs the work. `7–23` means the whole remaining
roadmap.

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

`scaffold-exercises` ships with the `mattpocock/skills` bundle but has no Wonder Guard workload; it is
retained and deliberately unscheduled.

### A.5 2-Strike Rule and Prompt Writing Rules

**2-Strike Rule (mandatory halt).** If any command or verification gate fails twice in a row, the
executor stops immediately and issues a halt report containing:
1. The exact command as typed, unmodified.
2. The exit code.
3. The raw `stderr` and `stdout` verbatim, without summarizing or paraphrasing.
4. Every file path touched on disk during the attempt.
Then the executor waits for Xavi. No third attempt, no workaround, no silent retry with different flags.
A retry that changes the command counts as a new attempt and resets nothing.

**Prompt writing rules.**
1. Every executor prompt opens with a single first line: `Load skills: <folder>, <folder>, ...` naming
   only folders that exist in `.agents/skills/`. A first line is mandatory even when the answer is
   `Load skills: none`.
2. Never invent, abbreviate, respell or guess a skill folder name. Copy it from A.3.
3. Zero magic numbers. Every threshold, weight, cap and timeout lives in a named exported constant.
4. Every port check ends with teardown confirmation, and a dead port is reported as `http=000`, never as
   a pass.
5. Specifications state acceptance as literal commands plus expected observable output.
6. Evidence over assertion: a pass is complete only when its gate output is pasted verbatim into
   `STATUS.md`.
7. Skills load from the absolute local directory `C:\Projects\wonderguard\.agents\skills`;
   `.claude/skills/` is its byte-identical mirror. Every prompt names folders from that directory, never
   from a global or user-level skills location.

**Mandatory auto-push after a verified pass commit (standing rule).** Verification does not end at the
commit. Once a pass has produced every gate result green and created its commit on `main`, Iniesta runs
`git push origin main` and, if unpushed tags exist, `git push origin --tags`, then pastes the verbatim
push output and the post-push `git status --short --branch` line showing `Your branch is up to date with
'origin/main'`.

1. The push happens in the same pass, without asking again: the executor prompt for every pass carries
   this authorisation, and a pass left ahead of `origin/main` is not handable.
2. Never push when any gate failed, when a gate result is missing, or when a 2-Strike halt is in force.
   A halt ends the pass with a local commit unpushed and a halt report; Xavi decides what happens next.
3. Push only `main` and tags. No force-push, no `--force-with-lease`, no branch deletion, no remote
   configuration change.
4. If the push is rejected (non-fast-forward), stop and report verbatim. Do not merge, rebase or pull to
   make it fit.
5. Record the pushed SHA and the push output in `STATUS.md` and in the pass log in `HANDOFF.md`.

**Mandatory `README.md` sync before every commit and push (standing rule, Pass 8b through Pass 23).**
Every verified pass updates `README.md` before it stages anything: the commands that actually work, the
shields that have actually shipped with their truthful status, and the measured pass and test counts. The
README is part of the pass commit, not a follow-up. A README that describes an older build is a failed
gate.

---

## Section B — Immutable Security, Scoring, Redaction & Determinism Invariants

Constitutional. They may not be relaxed by a later pass, and no agent may edit them without Xavi's
written amendment.

### B.1 Secret Redaction Invariant

`redactSecret(raw)` is the only function permitted to render secret material for any output surface.

- `raw.length <= 8` → the literal `"********"`.
- `raw.length > 8` → `${raw.slice(0, 4)}...${raw.slice(-4)}` (`4...4`).

Raw secrets never reach `stdout`, `stderr`, a findings record, a report or a snapshot. Findings persist
rule id, file, line and redacted preview only. `SecretFinding.rawValue` does not exist; verification is
by asserting the raw value is absent from serialized output.

### B.2 Subprocess, SSRF and Path Hardening Invariant

- Every `git` invocation uses an argument array: `execFileSync("git", [...], { shell: false })`. No
  string interpolation into a shell, ever. `shell: true` and interpolated `execSync` are prohibited.
- npm package names are validated before any URL is built: length 1–214, lowercase alphanumeric plus
  `-`, `_`, `.`, `@`, `/` for scopes, no leading `.` or `_`, no uppercase, no encoded characters, no
  protocol or path separators beyond a single scope slash. Only then is the URL built as
  `https://registry.npmjs.org/<encodeURIComponent(encodedPkg)>`. An invalid name is a usage error
  (exit `2`) rejected locally, before any request. A registry `404` is the different outcome: a finding
  (exit `1`).
- File inspection resolves each candidate with `path.resolve(root, candidate)` and rejects any result
  outside the resolved root plus a separator. `..`, absolute escapes, UNC paths and symlinks escaping
  the root are blocked; reserved device names (`CON`, `NUL`, `com1.txt`) are refused.
- Registry responses are parsed as JSON under a streaming byte cap; redirects to a host other than the
  registry origin are never followed.

### B.3 ReDoS and Fixture Preservation Invariant

- Every regex scanner enforces `MAX_SCAN_LINE_LENGTH = 4096`; longer lines are truncated before matching
  and the truncation is counted.
- Rule patterns are linear: no nested quantifiers, no overlapping alternation under a star, no unbounded
  lookbehind. Entropy runs over a bounded window.
- `tests/security/**` fixtures contain intentionally malicious payloads. They are test inputs and must
  never be "fixed", sanitized, re-encoded or deleted by a review agent, formatter or linter autofix. A
  review finding against a fixture is a false positive by definition.
- Secret-shaped literals in fixtures are assembled at runtime from fragments, never written
  contiguously, so push protection stays quiet and the repository's own hook does not block its own
  commits.

### B.4 Offline Test Determinism Invariant

- Every network-capable scanner accepts an injected adapter. Production wires the live one; tests wire
  the deterministic mock.
- Vitest runs 100% offline: zero live HTTP, zero DNS, zero clock dependence. Time-dependent rules take
  an injected `now`.
- Vitest excludes `.agents/**` and `.claude/**` so installed skills are never collected as tests.
- A test that needs the network is rewritten against the mock or it is not merged.

### B.5 Atomic Persistence and Single-Writer Invariant

Module 1's `.slopguard/audit.json` is replaced only atomically: a unique temp file in the same
directory (`.slopguard/audit.json.tmp.<pid>.<counter>`), then rename, retried up to
`ATOMIC_RENAME_MAX_RETRIES = 5` with a linear `ATOMIC_RENAME_BACKOFF_MS = 15` while the error is `EPERM`
or `EBUSY`, then the temp file is removed and the error re-thrown rather than swallowed.

From Pass 8a onward the machine-wide store follows the same principle plus one stronger rule:

1. Exactly one writer per store. Readers never write.
2. Findings are appended to `findings.jsonl` with `O_APPEND`; a partial trailing line is discarded on
   load and never repaired in place.
3. Snapshots (`runtime-state.json`, `install-manifest.json`) are replaced by atomic rename with the same
   Windows backoff.
4. Record caps are named constants; oldest records are dropped first.
5. A crash leaves either the previous complete snapshot or the next complete snapshot, never a torn one.

### B.6 Windows 11 and TypeScript Hygiene Invariant

- `strict: true`, `forceConsistentCasingInFileNames: true`, zero explicit `any` (use `unknown` plus
  narrowing); `@typescript-eslint/no-explicit-any` is an error.
- Zero inline hex colors in `.tsx`; components import tokens from `theme.ts`.
- Every path under `/public/**` is strictly lowercase and referenced with exact case.
- Dev servers bind strictly to `127.0.0.1`; `0.0.0.0` is a violation.
- Paths use `node:path`; the repo is LF via `.gitattributes` regardless of `core.autocrlf`.
- C# sources compile with `csc.exe` v4.0.30319 and `-langversion:5`: no `async`, no `await`, no string
  interpolation, no `?.`, no expression-bodied members, no `nameof`, no NuGet dependency.

### B.7 Self-Protection Invariant (from Pass 8a)

- Every mutating HTTP endpoint requires the per-launch session cookie derived from `?t=<random>` and
  `Sec-Fetch-Site: same-origin`; a foreign or opaque `Origin`, or a non-loopback `Host`, is refused
  before any work runs.
- The server is a child of `WonderGuard.exe` inside a Job Object with `KILL_ON_JOB_CLOSE`, so it cannot
  outlive the launcher.
- A second launcher instance finds the named Mutex and exits without starting a second server.
- No route accepts a filesystem path, a port or a root from the client.
- Any string that originated outside the process is sanitized for ESC/OSC/CSI before it reaches a
  terminal, a log line or a report.

### B.8 Zero-Jargon Presentation Invariant

- Primary surfaces use only the five truthful state words: `Watching Live`, `Ready to Check`,
  `Action Needed`, `Needs Quick Setup`, `Not Checked Yet`.
- `Protected` is never a status badge. A badge requires evidence, and stale evidence renders as stale.
- Rule IDs, signal codes, weights, ports, hashes, paths and commands appear only inside an expandable
  **Technical details** drawer.
- A failed check always shows a plain-English cause; the raw error is available underneath in muted
  text, never instead of the explanation.

---

## Section C — Design System Tokens & Public Asset Manifest

### C.1 Semantic Token Contract — `src/lib/constants/theme.ts`

The palette is "Obsidian SOC": dark-first, low-chroma slate surfaces with restrained signal accents,
built for reading long scan tables at night. These are the only permitted hex values in the repository.

| Token | Hex | Role |
| --- | --- | --- |
| `BG_CANVAS` | `#0B0E14` | Page background, the deepest layer |
| `BG_SURFACE` | `#11151F` | Cards, table bodies, panels |
| `BG_ELEVATED` | `#1A2030` | Popovers, sticky headers, selected rows |
| `BORDER_SUBTLE` | `#232A3B` | Default 1px separators and table rules |
| `BORDER_STRONG` | `#39425A` | Focus rings, active tab underline, emphasized edges |
| `TEXT_PRIMARY` | `#E6EAF2` | Headings, primary values, package names |
| `TEXT_SECONDARY` | `#A7B0C0` | Body copy, secondary columns |
| `TEXT_MUTED` | `#8A93A6` | Timestamps, rule ids, help text, disabled states |
| `ACCENT_PRIMARY` | `#4C8DFF` | Primary actions, links, active navigation |
| `STATUS_PASS` | `#3FB950` | Clean scans, live heartbeat, allowed env files |
| `STATUS_WARN` | `#D29922` | Medium risk, advisory findings, stale data |
| `STATUS_BLOCK` | `#F85149` | Blocking findings, refused actions, critical risk |
| `STATUS_INFO` | `#39C5CF` | Informational badges, offline indicators, neutral metrics |

Contract rules:
1. `theme.ts` exports `THEME_TOKENS` `as const` plus individual named exports.
2. No component, CSS module, Tailwind config or test asserts a raw hex string.
3. `STATUS_*` values are the only colors permitted for verdict badges, and each maps to exactly one
   `RiskSeverity` plus `PASS`/`BLOCK` outcome.
4. `TEXT_PRIMARY` and `STATUS_BLOCK` on `BG_SURFACE` clear WCAG AA for normal text; `TEXT_MUTED` is for
   non-essential text.
5. Dark-first: no light theme ships. A light theme is an additive token set, not a runtime inversion.
6. `forced-colors: active` must keep every status distinguishable by border style and text, not colour
   alone.
7. Pass 9 raised `TEXT_MUTED` from `#6C7689` to `#8A93A6`. The old value measured 3.99:1 on
   `BG_SURFACE` and 3.55:1 on `BG_ELEVATED`, below WCAG AA for normal text; the new value measures
   5.91:1 and 5.26:1 and stays visually quieter than `TEXT_SECONDARY`. This is an accessibility
   correction to an existing token, not a new colour.

### C.2 `/public/**` Asset Manifest

Strictly lowercase filenames, no spaces, no uppercase, no extension variants.

| Path | Purpose | Notes |
| --- | --- | --- |
| `/public/favicon.ico` | Browser tab icon | 32x32 multi-size ICO, served from the app root |
| `/public/logo-shield.svg` | Shield mark used in the header and README | Inline-safe SVG, `currentColor`, no scripts or external references |

Only these two assets are declared. Any additional asset requires an amendment to this manifest.

---

## Section D — Contracts: Modules, Findings, CLI, Storage, Routes

### D.1 Module Identifiers and Operational State

```ts
export type GuardModuleId = "slop" | "clip" | "host" | "mail" | "drop";

/**
 * The only five words a primary surface may use for state.
 *
 * Implemented in Pass 8a as a snake_case id plus a frozen label map, so the
 * wording lives in one place and a component cannot invent a sixth word:
 *
 *   watching_live    -> "Watching Live"     (heartbeat fresh)
 *   ready_to_check   -> "Ready to Check"    (can run now, has not run)
 *   action_needed    -> "Action Needed"     (finding awaits a decision)
 *   needs_setup      -> "Needs Quick Setup" (one prerequisite missing)
 *   not_checked_yet  -> "Not Checked Yet"   (no scan, or a stale scan)
 */
export type ModuleOperationalState =
  | "watching_live"
  | "ready_to_check"
  | "action_needed"
  | "needs_setup"
  | "not_checked_yet";

export const MODULE_STATE_LABELS: Readonly<Record<ModuleOperationalState, string>>;

export interface ModuleStatus {
  module: GuardModuleId;
  state: ModuleOperationalState;
  lastCheckedAt: string | null;
  heartbeatAt: string | null;
  freshnessWindowMs: number;
  plainSummary: string;      // zero jargon
  setupHint: string | null;  // zero jargon, names one missing thing
}
```

### D.2 Finding Contract (Pass 8a, extended per module)

One finding shape for all five modules, so correlation and the UI drawer work identically.

```ts
export type FindingSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface Finding {
  id: string;                 // stable, content-derived; no timestamps
  module: GuardModuleId;
  ruleId: string;             // e.g. WG-CLIP-002, SG-SEC-003
  ruleName: string;           // plain English short name
  severity: FindingSeverity;
  title: string;              // zero jargon heading for the card
  summary: string;            // zero jargon, one sentence: what was seen
  recommendedAction: string;  // zero jargon: what to do next
  technicalDetails: {         // rendered only inside Technical details
    detail: string;
    evidence: Record<string, string | number | boolean | null>; // never a raw secret
    references?: readonly string[];
  };
  subject: string;            // package name, file path, URL host, registry path
  blocked: boolean;
  discoveredAt: string;       // ISO 8601, UTC
  location: { file?: string; line?: number; column?: number; url?: string; registryPath?: string } | null;
}

/* Pass 8a implements exactly this shape in `src/lib/core/contracts.ts`; the
   plain fields and the technical drawer are separate by construction. */

export interface Incident {
  id: string;
  module: GuardModuleId | "cross";
  findingIds: string[];
  plainTitle: string;
  severity: FindingSeverity;
  firstSeenAt: string;
  lastSeenAt: string;
  correlationKey: string;     // e.g. shared URL, file hash, package name
}
```

Every finding maps to SARIF 2.1.0 with `ruleId`, `level` derived from severity, `message.text` from
`plainTitle`, and `locations[].physicalLocation`. The mapper is pure and total: an unknown shape yields
an internal-error finding, never a throw.

### D.3 Persistence Contracts

```ts
export interface RuntimeStateFile {
  schemaVersion: "1.0.0";
  pid: number | null;
  port: number | null;
  sessionTokenHash: string | null;  // hash only, never the token
  startedAt: string | null;
  heartbeatAt: string | null;
  moduleStates: Record<GuardModuleId, ModuleOperationalState>;
}

export interface InstallManifestEntry {
  kind: "file" | "directory" | "registry" | "profile-block" | "hook" | "quarantine-move" | "task";
  path: string;                 // absolute for files, canonical for registry
  createdByPass: string;        // e.g. "8b"
  reversible: boolean;
  checksum: string | null;      // sha256 of created content, when the content is ours
  previousValue: string | null; // for a replaced value, so uninstall can restore
}

export interface InstallManifest {
  schemaVersion: "1.0.0";
  product: "WonderGuard";
  installedAt: string;
  entries: InstallManifestEntry[];
}
```

Store locations and ownership:

| Store | Path | Writer | Format |
| --- | --- | --- | --- |
| Machine findings | `%LOCALAPPDATA%\WonderGuard\findings.jsonl` | one process | append-only JSONL |
| Runtime snapshot | `%LOCALAPPDATA%\WonderGuard\runtime-state.json` | launcher / server | atomic rename |
| Install manifest | `%LOCALAPPDATA%\WonderGuard\install-manifest.json` | installer / CLI | atomic rename |
| Baselines | `%LOCALAPPDATA%\WonderGuard\baselines\` | `host` CLI on `accept` | atomic rename |
| Per-repo `slop` state | `<repo>\.wonderguard\` | `slop` scan | atomic rename |
| Legacy per-repo state | `<repo>\.slopguard\audit.json` | read once, then migrated | copy-verify, never delete |

Module 1 interfaces (`SupplyChainScanRecord`, `SecretFinding`, `SecretScanRecord`, `AuditStore`,
`SupplyChainScanReport`, `SecretScanReport`, `BenchmarkSummary`) remain in force exactly as specified in
`PASS_ARCHIVE.md` and the Module 1 pass records; the Pass 8a store adds the new files rather than
rewriting that schema.

### D.4 CLI Surface and Exit Codes

Locked for Pass 8b:

```
wonderguard status [--json]
wonderguard doctor [--json]
wonderguard migrate [--project <dir>] [--dry-run] [--keep-legacy] [--json]
wonderguard uninstall --dry-run [--json]
wonderguard slop check <pkg...> [--offline] [--json]
wonderguard slop audit [--manifest <path>] [--offline] [--json]
wonderguard slop scan-staged [--json]
wonderguard slop install-hook [--force]
wonderguard slop ui [--port <n>] [--open|--no-open]
wonderguard scan-text [--json]            # stdin
wonderguard inspect-url <url> [--json]
wonderguard watch [--module clip|drop]
wonderguard ports [--json]
wonderguard baseline [--accept]
wonderguard check-host [--json]
wonderguard scan <file> [--json]
wonderguard watch-downloads [--quarantine]
wonderguard inspect <file.eml> [--json]
wonderguard doctor [--json]
wonderguard uninstall [--dry-run]
wonderguard demo
```

```ts
export const EXIT_CODES = {
  CLEAN: 0,      // completed, nothing found
  FINDINGS: 1,   // completed, findings crossed the block line
  USAGE: 2,      // bad arguments, missing prerequisite, unreadable input
  INTERNAL: 3,   // unexpected failure; one actionable line on stderr
} as const;
```

`--json` writes one document to `stdout` and nothing else; diagnostics go to `stderr`. `--offline` uses
the deterministic mock and must be byte-identical across runs. `slopguard` remains as a stderr-only
deprecation shim for one release, exiting with the same code. Pass 8b implements this surface in
`src/cli/wonderguard.ts`: Module 1 verbs hang off `wonderguard slop ...`, and `uninstall` is dry-run only
until a later pass adds an explicit confirmation flag. `--sarif` is reserved and refused with exit `2`
while no command produces a findings report.

### D.5 Supply-Chain Scoring and Secret Rules

Unchanged from Module 1 and still authoritative:

```ts
export const RISK_THRESHOLDS = { LOW_MAX: 24, MEDIUM_MAX: 59, HIGH_MAX: 79, CRITICAL_MIN: 80, BLOCK_MIN: 60 } as const;
export const SUPPLY_CHAIN_WEIGHTS = {
  NON_EXISTENT_PACKAGE: 95, DANGEROUS_LIFECYCLE_SCRIPT: 45, TYPOSQUAT_PROXIMITY: 35,
  NEW_PACKAGE_AGE: 25, LOW_WEEKLY_DOWNLOADS: 20, SINGLE_MAINTAINER: 10, MISSING_REPOSITORY: 10,
} as const;
export const BLOCKED_STAGED_FILES = {
  patterns: [".env", ".env.*", "*.pem", "*.key", "*.p12", "*.pfx", "id_rsa", "id_ed25519"],
  allowlist: [".env.example", ".env.sample", ".env.template"],
} as const;
export const ENTROPY_CONFIG = { ENTROPY_MIN_LENGTH: 20, ENTROPY_THRESHOLD_BITS: 3.8, MAX_SCAN_LINE_LENGTH: 4096 } as const;
```

Rules `SG-SEC-001`..`SG-SEC-010` keep their definitions and their `4...4` redaction. `SG-SEC-010`
skips allowlisted dummy shapes and is always capped by `MAX_SCAN_LINE_LENGTH`.

### D.6 Route Map

| Route | Type | Purpose |
| --- | --- | --- |
| `/` | Page | Home: what is waiting right now, five module cards, one next action |
| `/apps` | Page | Apps & Code: packages, projects, agent rules, self-test |
| `/paste` | Page | Copy & Paste: paste box, hidden-character report, URL inspector |
| `/pc` | Page | PC & Startup: listeners, startup baseline, drift |
| `/downloads` | Page | Downloads & Files: scan a file, quarantine list, reversibility |
| `/email` | Page | Email Checker: drop an `.eml`, auth result, link and attachment findings |
| `/status` | Page | Kept: per-project protection status and terminal guard |
| `GET /api/audit` | Route Handler | Current store, `Cache-Control: no-store` |
| `GET /api/status` | Route Handler | `ModuleStatus[]` for the five modules, `no-store` |
| `POST /api/check/:module` | Route Handler | Run one check; session cookie + `Sec-Fetch-Site` required |
| `POST /api/benchmark/run` | Route Handler | 60-fixture self-test, persists a summary |
| `GET /api/project/status` | Route Handler | Project protection facts, `no-store` |
| `POST /api/project/action` | Route Handler | Protect / scan / install hook for one project |
| `POST /api/project/shell-guard` | Route Handler | Terminal guard status / install |
| `GET /healthz?nonce=<n>` | Route Handler | Launcher readiness probe; echoes the nonce only |

`src/proxy.ts` (Next.js 16 convention — the build prints `ƒ Proxy (Middleware)`) enforces, in order:
loopback `Host`, session cookie except for the token exchange and `/healthz`, and
`Sec-Fetch-Site: same-origin` on any non-`GET`. Refusals are `403` with a plain-English body and
`no-store`.

### D.7 TypeScript Presentation Rules

1. A module's internal status type is not an API contract; one explicit mapper per HTTP boundary, as
   Pass 6.5 established with `toSystemTerminalGuardStatus`.
2. A panel that calls `router.refresh()` must adopt refreshed props by value, or it will show
   pre-action values beside post-action messages.
3. Plain-English copy is data, not markup: it is rendered as a React text node and never via
   `dangerouslySetInnerHTML`.
4. Every badge renders from `ModuleOperationalState`; there is no free-text status string in components.
5. A technical value is only ever placed inside `SignalDrawer`/`Technical details`, which is a native
   `<details>` element and works without client JavaScript.

---

## Section E — Live Pass Checkpoint Snapshot

| Field | Value |
| --- | --- |
| Pass | 10 — Module 2 `clip` Copy & Paste Engine & CLI |
| Status | `COMPLETE` |
| Completion date | `2026-12-07` (exact clock is the commit on `main`; the SHA is read from `git log`) |
| Repository root | `C:\Projects\wonderguard` |
| Git state | `7cb30cf` (6.5) → `0138ab2` (7) → `e4e3fb6` (7.5) → `c090614` (7.5 timestamp) → `8c280b4` (8a) → `0524f0b` (8b) → `e307b86` (8c) → `dde9322` (9) → `dbf046e` (10) on `main`; all pushed to `origin/main` |
| Git line-ending config | `core.autocrlf=false`, `core.eol=lf` (local scope) |
| Host | Microsoft Windows 11 Pro, `10.0.26300.0`; Windows PowerShell `5.1.26100.9818`; `pwsh` absent |
| Toolchain | `csc.exe` v4.0.30319 (FileVersion `14.8.10001.0`), C# 5 ceiling; `node.exe` `v24.22.0`; `dotnet.exe` present with **no SDK** |
| Security posture | Smart App Control `VerifiedAndReputablePolicyState=0` (Off); Defender real-time, behaviour monitor and antivirus all `True` |
| Installed skills | `79` folders in `.agents/skills/`, mirrored in `.claude/skills/`, identical hashes |
| Tests | 422 Vitest passing in 27 files (208 Module 1 + 96 Pass 8a + 55 Pass 8b + 10 Pass 8c + 9 Pass 9 + 33 Pass 10 engine + 11 Pass 10 CLI); 82 Playwright passing (42 existing + 40 Pass 9) |
| Accessibility | `@axe-core/playwright` reports 0 critical and 0 serious violations on seven routes, the open palette and the open mobile drawer, at 1440×900 and 375×812 |
| Clipboard engine | 12 rules `WG-CLIP-001`..`012`; 1 MiB input cap, 4096-character line cap, HMAC-SHA-256 dedupe, zero raw clipboard text persisted |
| Port | No HTTP surface in Pass 10; `3018` verified closed. Pass 9's `3017` server was killed in its spec; `3001–3018` all `http=000` |
| Next pass | **Pass 11 — Module 2 `clip` zero-jargon UI, `127.0.0.1:3019`, `LOCKED`** |
| Documents | `PRD.md` v2.0, `ARCHITECTHANDOFF.md` (this file), `HANDOFF.md`, `STATUS.md`, `THREAT_MODEL.md` v1.0, `PASS_ARCHIVE.md` |

**Pass 9 gate evidence:** recorded in `STATUS.md` §9 and repeated verbatim in the Pass 9 execution log
in `HANDOFF.md` §13; Pass 10 evidence is in `STATUS.md` §10 and `HANDOFF.md` §14. Pass 8c evidence stays in `STATUS.md` §8 and `HANDOFF.md` §12; Pass 8b evidence in
`STATUS.md` §7 and `HANDOFF.md` §11; Pass 8a evidence in `STATUS.md` §6 and `HANDOFF.md` §10; Pass 7.5
evidence in `STATUS.md` §5 and `HANDOFF.md` §9; Pass 7 evidence in `STATUS.md` §4 and `HANDOFF.md` §8.

---

## Section F — Module 1 (`slop`) Pass Records, 6.4 and 6.5

Passes 0–6.3 are archived verbatim in `PASS_ARCHIVE.md`. The two most recent Module 1 passes stay here
because their contracts are still load-bearing.

### F.1 Pass 6.4 — Project Status tab and plain-English telemetry

| Module | Responsibility |
| --- | --- |
| `src/lib/project/project-status.ts` | `getProjectsProtectionStatus`; `hookStatus`, `hasAgentGuard`, `lastScanAt`, `packageJsonChangedSinceScan`, `protectionLevel`, `statusHeadline`, `rerunAdvice` |
| `src/lib/dashboard/plain-english.ts` | client-safe `formatProjectScanTime` (UTC) and `describeProjectScan` |
| `src/app/status/page.tsx`, `project-status-view.tsx` | terminal-guard card and one protection card per project |
| `src/components/shell/PrimaryNav.tsx` | five plain-English tabs with `aria-current="page"` |

Contracts worth preserving:
1. `protectionLevel` is derived, never stored; `NEEDS_REFRESH` always carries plain-English reasons.
2. Plain English is additive: every signal code, weight, rule id, score, digest and threshold still
   renders somewhere.
3. `formatProjectScanTime` pins `timeZone: "UTC"` so server render and hydration agree.
4. Pure formatters stay out of modules that import `node:child_process`, or the client bundle breaks.

### F.2 Pass 6.5 — `/status` shell-guard state sync

| Module | Responsibility |
| --- | --- |
| `src/lib/project/project-status.ts` | `toSystemTerminalGuardStatus` — one translator from `ShellNpmGuardStatus` to `SystemTerminalGuardStatus` |
| `src/lib/api/project-handler.ts` | both `install` and `status` branches answer in the canonical shape; `writtenPaths` stays server-side |
| `src/components/dashboard/project-status-view.tsx` | `sameGuardStatus` + render-phase adoption of refreshed props |

Contracts worth preserving:
1. A module's return type is not an API contract; one explicit mapper at the HTTP boundary.
2. `useState(props.x)` is a snapshot; a panel that calls `router.refresh()` must adopt new props.
3. The canonical response equals `getProjectsProtectionStatus().shellGuard` exactly, asserted by test.
4. No test touches the developer's real home directory; unit tests inject a `mkdtemp` home, E2E
   intercepts the route.

---

## Section G — Pass 7: Re-Baseline Delta

Pass 7 changes no application code. It makes the documentation true again after the product grew from
one module to five, and it puts the skills tree under a reproducible hash manifest.

| Area | Change |
| --- | --- |
| Product | `PRD.md` v2.0: Wonder Guard definition, five modules, zero-jargon standard, truthful status words, split storage, `doctor`/uninstall, native launchers, `<nav>` + left rail |
| Threat model | New `THREAT_MODEL.md` v1.0: seven trust boundaries, per-module threats, explicit out-of-scope disclosure, self-protection controls, residual risk register |
| Archive | New `PASS_ARCHIVE.md`: Passes 0–6.3 logs and gate output moved verbatim out of `HANDOFF.md` and `STATUS.md` |
| Roadmap | This document, A.2: 26 passes through Pass 23, with ports, deliverables and wave structure |
| Skills | 3 delta AppSec skills installed (`fp-check`, `supply-chain-risk-auditor`, `variant-analysis`); 79-folder hash manifest + audit in A.3; matrix in A.4 |
| Active window | `STATUS.md` and `HANDOFF.md` keep Passes 6.4, 6.5 and 7 only |

Deviations, recorded rather than hidden:
1. `static-analysis` does not exist as a skill folder in `trailofbits/skills`; the installer selected 3 of
   the 4 requested names and said so on stdout.
2. The hidden-character scan found 8 hits (4 unique) in reference Markdown: a family emoji in a Swift
   example and a documented zero-width-space technique in the skill-scanner's own injection reference.
   No executable script contains one. The gate result is reported as `SKILL_UNICODE_EXECUTABLE_CLEAN`
   with the exact sites listed, never as a bare "clean".

---

## Section H — Pass 7.5: Read-Only Windows 11 Environment Spike

Pass 7.5 exists to replace assumptions about the host with measurements. Passes 8b and 8c both depend on
facts that no document had recorded: whether the in-box compiler still caps at C# 5, whether Smart App
Control is enforcing, whether Defender quarantines a freshly compiled unsigned `winexe`, how expensive a
PowerShell cold start actually is, where the user's PowerShell profile lives on a OneDrive-redirected
machine, and which `node.exe` a launcher would find.

**Method.** One PowerShell script (`-NoProfile -NonInteractive -ExecutionPolicy Bypass -File`), read-only
except for a GUID-named folder under `[System.IO.Path]::GetTempPath()`. The probe source, the compiled
`wg_probe.exe`, both compiler transcripts and the profile dump were written only inside that folder, and
the folder was removed in a `finally` block: `PROBE_TEMP_CLEANED=YES`. No registry write, no service, no
install, no `$PROFILE` write, no Git hook, no Defender exclusion, and nothing written to
`%LOCALAPPDATA%\WonderGuard\` (which does not exist yet).

### H.1 Measured Values (verbatim from the probe)

| Measurement | Value |
| --- | --- |
| Host OS | `Microsoft Windows 11 Pro`, `10.0.26300.0` |
| Windows PowerShell | `5.1.26100.9818`, `Desktop` edition, `C:\WINDOWS\System32\WindowsPowerShell\v1.0\powershell.exe` |
| `pwsh.exe` | absent (`PWSH_PRESENT=NO`) |
| `csc.exe` path | `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`, `CSC_EXISTS=True` |
| `csc.exe` FileVersion | `14.8.10001.0 built by: bd501acdc000004` |
| C# language ceiling | `/langversion:?` → `error CS1617: Invalid option '?' for /langversion; must be ISO-1, ISO-2, 3, 4, 5 or Default` (exit `1`) |
| C# 5 compile | `/nologo /target:winexe /warnaserror /langversion:5` → exit `0`, no stdout, no stderr |
| Compile wall time | `1018 ms` for a 20-line C# 5 `winexe` |
| Output binary | `wg_probe.exe`, `3584` bytes |
| `.NET SDK` | `dotnet.exe` present at `C:\Program Files\dotnet\dotnet.exe`; `dotnet --version` → `No .NET SDKs were found` |
| Smart App Control | key `HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy` exists; `VerifiedAndReputablePolicyState=0` (Off); `SAC_PreviousState=1`; `EmodePolicyRequired=0`; `SkuPolicyRequired=0`; `SAC_EnforcementReason=0` |
| Defender posture | `RealTimeProtectionEnabled=True`, `BehaviorMonitorEnabled=True`, `AntivirusEnabled=True`, `AMServiceEnabled=True`, engine `1.1.26100.4`, signatures `1.463.624.0` (2026-12-06 00:05:04) |
| Tamper protection | `TamperProtection` property **does not exist** on this build; the real field is `IsTamperProtected=True` |
| Defender reaction | SHA-256 before = after = `5C930741080871D18FBDEE5D505AF414EE200100926B163C6E171DF835981D56`; `PROBE_RUN_EXIT=0` inside the 5 s budget; `PROBE_STILL_PRESENT_AFTER_RUN=True` — **not quarantined** |
| PowerShell cold start (5×) | `1010, 1004, 1004, 1003, 1003` ms — min `1003`, median `1004`, max `1010` |
| `$PROFILE.CurrentUserCurrentHost` | `C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1` — `EXISTS=False`, `ONEDRIVE=YES` |
| `$PROFILE.CurrentUserAllHosts` | `C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\profile.ps1` — `EXISTS=False`, `ONEDRIVE=YES` |
| `$PROFILE.AllUsersCurrentHost` | `C:\Windows\System32\WindowsPowerShell\v1.0\Microsoft.PowerShell_profile.ps1` — `EXISTS=False`, not OneDrive |
| `$PROFILE.AllUsersAllHosts` | `C:\Windows\System32\WindowsPowerShell\v1.0\profile.ps1` — `EXISTS=False`, not OneDrive |
| Execution policy | `MachinePolicy Undefined`, `UserPolicy Undefined`, `Process Bypass`, `CurrentUser RemoteSigned`, `LocalMachine Undefined` |
| `node.exe` | `C:\Program Files\nodejs\node.exe`, `v24.22.0` |

Verbatim probe output, unedited:

```text
PS_VERSION=5.1.26100.9818
PS_EDITION=Desktop
CSC_PATH=C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe
CSC_EXISTS=True
CSC_FILE_VERSION=14.8.10001.0 built by: bd501acdc000004
CSC_LANGVERSION_PROBE_EXIT=1
warning CS2008: No source files specified
error CS1617: Invalid option '?' for /langversion; must be ISO-1, ISO-2, 3, 4, 5 or Default
CSC_COMPILE_MS=1018
CSC_COMPILE_EXIT=0
CSC_OUTPUT_EXISTS=True
DOTNET_PRESENT=YES
SAC_POLICY_KEY_EXISTS=True
VERIFIED_AND_REPUTABLE_POLICY_STATE=0
SAC_POLICY_PROPERTIES=EmodePolicyRequired=0; SkuPolicyRequired=0; VerifiedAndReputablePolicyState=0; SAC_PreviousState=1; SAC_EnforcementReason=0
MP_STATUS=OK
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
PS_COLD_START_SAMPLE_1_MS=1010
PS_COLD_START_SAMPLE_2_MS=1004
PS_COLD_START_SAMPLE_3_MS=1004
PS_COLD_START_SAMPLE_4_MS=1003
PS_COLD_START_SAMPLE_5_MS=1003
PS_COLD_START_MIN_MS=1003
PS_COLD_START_MEDIAN_MS=1004
PS_COLD_START_MAX_MS=1010
PROFILE_PATH=C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1 EXISTS=False ONEDRIVE=YES
PROFILE_PATH=C:\Users\leafb\OneDrive\Documents\WindowsPowerShell\profile.ps1 EXISTS=False ONEDRIVE=YES
PROFILE_PATH=C:\Windows\System32\WindowsPowerShell\v1.0\Microsoft.PowerShell_profile.ps1 EXISTS=False ONEDRIVE=NO
PROFILE_PATH=C:\Windows\System32\WindowsPowerShell\v1.0\profile.ps1 EXISTS=False ONEDRIVE=NO
PWSH_PRESENT=NO
        Scope ExecutionPolicy
MachinePolicy       Undefined
   UserPolicy       Undefined
      Process          Bypass
  CurrentUser    RemoteSigned
 LocalMachine       Undefined
NODE_PATH=C:\Program Files\nodejs\node.exe
NODE_VERSION=v24.22.0
PROBE_TEMP_CLEANED=YES
```

Two readings in that block are easy to misread and are therefore annotated here:

1. **`Process Bypass` is the probe's own scope, not the machine's.** The block was produced by a
   `powershell.exe ... -ExecutionPolicy Bypass -File` invocation, so the process scope necessarily reads
   `Bypass`. The persisted, user-controlled policy is `CurrentUser RemoteSigned`, with `LocalMachine`,
   `MachinePolicy` and `UserPolicy` all `Undefined`.
2. **`TamperProtection` is empty because the property is absent, not because it is off.** A follow-up
   query returned `TAMPER_PROP_EXISTS=False`, `IS_TAMPER_PROTECTED_EXISTS=True`,
   `IS_TAMPER_PROTECTED=True`. A `doctor` check that reads `TamperProtection` would report a false
   "unknown" on this build.

### H.2 Architectural Consequences

**For Pass 8b — `wonderguard doctor`, the profile guard and migration.**

| Measurement | Consequence |
| --- | --- |
| Both user profiles are under `OneDrive\Documents\WindowsPowerShell` and neither exists | `doctor` must resolve `$PROFILE.CurrentUserCurrentHost` at runtime rather than assume `%USERPROFILE%\Documents`. Adding a guard block must create the directory and file if absent, and must record both in `install-manifest.json` as `file` entries so `uninstall --dry-run` can undo exactly that |
| `ONEDRIVE=YES` on both user profiles | A profile inside a synced folder can be unavailable on demand-offline, can be locked during sync, and can be rewritten by another machine. The guard block must be an idempotent, sentinel-delimited block written with the same `EPERM`/`EBUSY` backoff as every other store, and a failed write must surface as `Needs Quick Setup` with the OneDrive path named — never as success. `doctor` reports the redirection as a fact, not a warning |
| `CurrentUser RemoteSigned`, everything else `Undefined` | `RemoteSigned` runs local unsigned scripts and blocks downloaded ones. Any helper script Wonder Guard ships must be written locally (so it is not MOTW-tagged), and `doctor` must report the effective policy per scope and whether a helper script would actually run. Do not set or relax policy from the product; report it |
| PowerShell cold start ≈ `1004 ms` median | A guard implemented as "ask PowerShell on every shell start" adds a full second to every terminal window. The npm guard must stay a shell function with no PowerShell round trip on the hot path, and any status read that does need PowerShell must be cached in `runtime-state.json` with a freshness window |
| `node.exe` at an absolute path, `v24.22.0` | The launcher spawns `C:\Program Files\nodejs\node.exe` resolved by absolute path (or by an explicit, validated lookup), never through a shell, and `doctor` reports the resolved path plus version. A missing or older `node.exe` is a `Needs Quick Setup` row |
| `dotnet.exe` present with **no SDK** | Nothing in the product may depend on `dotnet build`, `dotnet publish` or an SDK-style project. `doctor` must not treat the presence of `dotnet.exe` as a usable toolchain |

**For Pass 8c — `WonderGuard.exe` and `wg-helper.exe`.**

| Measurement | Consequence |
| --- | --- |
| `/langversion:?` lists `ISO-1, ISO-2, 3, 4, 5 or Default` | C# 5 is the hard ceiling of the in-box compiler on this host. The B.6 rule (no `async`/`await`, no interpolation, no `?.`, no expression-bodied members, no `nameof`) is enforced by the toolchain, not just by review: `/langversion:5` fails the build on any of them |
| Compile exit `0` with `/nologo /target:winexe /warnaserror /langversion:5` | These are the exact build flags for both binaries. `/warnaserror` stays: a warning in a launcher is a defect. Build time ≈ `1 s` per binary, so a from-source build in CI or on first run is cheap |
| `wg_probe.exe` = `3584` bytes, ran exit `0`, hash unchanged, still present after 1.5 s | A small locally compiled unsigned `winexe` was neither blocked nor quarantined on this host, with real-time protection and behaviour monitoring on. This is one sample on one machine — it is evidence that the build-and-run loop works here, not a guarantee for a launcher that opens sockets, starts a child process and writes a JSONL store |
| Smart App Control `VerifiedAndReputablePolicyState=0` | SAC is Off on this host, so no reputation prompt was exercised. A machine with SAC in Enforcement (`1`) may block an unsigned, low-reputation launcher outright. The install path must therefore degrade with a plain-English `Needs Quick Setup`/`Action Needed` message naming Smart App Control, rather than a silent failure to start — and Pass 8c cannot claim SAC compatibility from this spike |
| `IsTamperProtected=True` | Defender's own settings are protected. The product must never attempt to change Defender configuration, add exclusions or disable a feature; the threat model already forbids it, and on this host it would fail anyway |
| `pwsh` absent | The launcher and helper target Windows PowerShell 5.1 and the .NET Framework compiler only. No PowerShell 7 syntax (`??`, `?:`, `-Parallel`) in any shipped script |

### H.3 What This Spike Does Not Establish

1. **No SAC-enforcement behaviour was observed.** SAC is Off here; a machine in Enforcement or Evaluation
   may block the launcher. Pass 8c must state this and handle the failure explicitly.
2. **One Defender sample, one moment.** A single 3.5 KB unsigned `winexe` was not quarantined. A launcher
   that starts a child server, binds a socket and writes into `%LOCALAPPDATA%` is a different behaviour
   profile and was deliberately not built in a read-only pass.
3. **No PowerShell profile was written.** The `OneDrive` handling above is a design consequence of a path
   and an existence flag, not a tested write. Pass 8b must test the write against a `mkdtemp` home, never
   the real profile.
4. **Cold start measured with `-NoProfile` only.** A profile-hosted machine will be slower; the `1004 ms`
   figure is the floor, not the typical case.
5. **Nothing was measured under elevation.** The product never asks for elevation, and the probe did not
   run elevated.

---

## Section I — Pass 8a: Core Contracts & Security Kernels

Pass 8a builds the shared foundation every later module stands on. It adds no route, no page and no CLI
verb: everything here is a kernel with tests, plus one proxy upgrade that is a passthrough unless a
launcher supplies a token.

### I.1 Modules

| File | Responsibility | Test file |
| --- | --- | --- |
| `src/lib/core/contracts.ts` | `GuardModuleId`, `ALL_GUARD_MODULES`, `ModuleOperationalState`, frozen `MODULE_STATE_LABELS`, `MODULE_PLAIN_METADATA`, `Finding`, `Incident`, `InstallManifest(Entry)`, `RuntimeStateFile` | `tests/unit/core/contracts-sarif.test.ts` |
| `src/lib/core/sarif.ts` | `findingsToSarif` — SARIF 2.1.0, rules deduplicated and sorted by id, level from severity, plain `summary` as `message.text`, fingerprints from the finding id | same |
| `src/lib/core/store.ts` | `getWonderGuardHomeDir`, `getWonderGuardPaths`, `appendModuleEvent`, `readModuleEvents`, snapshot read/write, `atomicWriteJson` | `tests/unit/core/store.test.ts` |
| `src/lib/core/terminal-sanitizer.ts` | `sanitizeTerminalText`, `safeWriteStdout`, `safeWriteStderr` | `tests/unit/core/security-kernels.test.ts` |
| `src/lib/core/path-canonicalizer.ts` | `canonicalizeContainmentPath`, typed `PathContainmentError` | same |
| `src/lib/core/resource-limits.ts` | frozen `RESOURCE_LIMITS`, `assertWithinByteLimit`, `truncateForRegex`, `utf8ByteLength` | same |
| `src/lib/core/safe-spawn.ts` | `safeExecFile`, `scrubEnvironment`, `DANGEROUS_ENV_VARS` | same |
| `src/lib/core/worker-runner.ts` | `runBoundedTask`, `WorkerTimeoutError`, `WorkerExitedError` | same |
| `src/lib/core/session-guard.ts` | `evaluateSessionRequest`, `tokensMatch`, `buildSessionCookie`, locked cookie/param/header names | `tests/unit/core/session-guard.test.ts` |
| `src/proxy.ts` | loopback `Host` guard, then the session decision: `302` + cookie on `?t=`, `403` otherwise, `/api/health` nonce route | `tests/unit/core/session-guard.test.ts` + the existing 42 Playwright cases |

### I.2 Invariants These Kernels Now Enforce

1. **No raw terminal write in new code.** `eslint.config.mjs` adds `no-restricted-syntax` over
   `src/lib/core/**`, `src/lib/modules/**` and `src/cli/**`, with `src/lib/core/terminal-sanitizer.ts` as
   the only exemption. Module 1's CLI was routed through `safeWriteStdout`/`safeWriteStderr` in this pass,
   so the rule is green from day one rather than deferred.
2. **Nothing that escapes a root is opened.** Traversal, absolute escapes, drive-relative paths, reserved
   device names (`CON`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`, with or without extensions), null bytes and
   NTFS alternate data streams are refused before any file call; symlinked escapes are caught by
   `realpathSync.native` on the longest existing ancestor.
3. **Every child is shell-free and scrubbed.** `safeExecFile` passes an argument array with `shell: false`,
   removes `NODE_OPTIONS`, `NODE_INSPECT`, `LD_PRELOAD`, `LD_LIBRARY_PATH`, `DYLD_INSERT_LIBRARIES` and
   `ELECTRON_RUN_AS_NODE`, and bounds every call at 10 s / 2 MiB.
4. **A hostile parser can be stopped.** `runBoundedTask` terminates its worker on timeout and rejects
   with `WorkerTimeoutError`; nothing is left running.
5. **One writer, append-only, atomically replaced.** `events/<module>.jsonl` is `O_APPEND`, rotates at
   5 MiB before the crossing write and keeps exactly three archives; snapshots are written to a
   PID+random temp file and renamed with the 10/25/60/150 ms Windows backoff, then removed if the rename
   never succeeds.
6. **A local web page cannot drive the dashboard.** With `WONDERGUARD_SESSION_TOKEN` set, `?t=` is
   exchanged (constant-time comparison) for `wg_session` with `Path=/; HttpOnly; SameSite=Strict`, and
   mutating requests must be `same-origin` or `none`. Without the variable, the guard is a passthrough and
   Module 1 behaviour is byte-for-byte unchanged — which is why the 42 E2E cases still pass.

### I.3 Measured Result

```text
npx tsc --noEmit   → exit 0
npm run lint       → exit 0   (new no-restricted-syntax rule active)
npx vitest run     → 19 files, 304 tests passed (208 Module 1 + 96 Pass 8a)
npm run build      → exit 0   (ƒ Proxy (Middleware))
npx playwright test→ 42 passed (16.8s)
```

Production smoke on `127.0.0.1:3014`: `/` = `200` and `/status` = `200` with no token configured; with
`WONDERGUARD_SESSION_TOKEN` set, `/` = `403`, `/?t=<token>` = `302` with
`set-cookie: wg_session=<token>; Path=/; HttpOnly; SameSite=Strict`, `location: /`, the cookie request =
`200`, a wrong `?t=` = `403` and a forged cookie = `403`, and `/api/health` answers
`{"ok":true,"nonce":""}` without a cookie.

### I.4 Decisions and Deviations Recorded

1. **Section D was corrected, not the code.** `Finding` now carries `title`, `summary`,
   `recommendedAction` and a nested `technicalDetails { detail, evidence }`, and
   `ModuleOperationalState` is a snake_case id with a frozen label map. D.1 and D.2 were amended to match
   what shipped, because two conflicting contract documents is worse than one amended one.
2. **8-bit CSI is stripped as a sequence, not as a lone byte.** `0x9B` starts a real CSI sequence, so
   `0x9B 31 6D` disappears entirely instead of leaving `1m` on screen. A consequence, recorded honestly:
   a stray `0x9B` immediately followed by a printable character consumes that character too.
3. **The kernels take a loose environment map.** Next.js augments `NodeJS.ProcessEnv` so `NODE_ENV` is
   required; the guards accept `Readonly<Record<string, string | undefined>>` instead, which is what they
   actually read.
4. **`fast-check@4.11.0` was added as a devDependency.** The property tests are the reason: the sanitizer
   is fuzzed over arbitrary UTF-16 code units, not just hand-picked strings.
5. **Module 1's CLI writes were refactored, not exempted.** Thirteen direct `process.stdout.write` /
   `process.stderr.write` calls now go through the sanitizers. `safeWrite*` still calls the same stream, so
   the CLI tests and the captured output are unchanged.

### I.5 What Pass 8a Deliberately Does Not Do

- No `wonderguard` command, no argument parser, no exit-code plumbing — that is Pass 8b.
- No `doctor`, no `install-manifest.json` writer and no `.slopguard/` migration — Pass 8b.
- No page, component or route change: the five state words exist as contracts, and Pass 9 renders them.
- No E2E case for the token flow. It is covered by 21 unit cases over the pure decision function plus the
  production curl smoke; a Playwright run with a token would need its own server boot, and Pass 8b owns
  the launcher that sets that variable in the first place.

---

## Section J — Pass 8b: Unified CLI, Migration, `doctor`, Install Manifest

Pass 8b turns the shared kernels into one command a person can run, adds the reversible install record
and the copy-verify move off `.slopguard/`, and makes `README.md` describe the build that exists. It adds
no page, component, route or middleware change.

### J.1 Modules

| File | Responsibility | Test file |
| --- | --- | --- |
| `src/lib/core/migration.ts` | `migrateLegacySlopguardDir`, `MigrationResult`, `ensureMigratedDirIgnored` — dry-run list with bytes and SHA-256, copy-verify every file, remove the legacy folder only on a full match, idempotent `already_migrated`, LF `.gitignore` entry | `tests/unit/core/migration.test.ts` |
| `src/lib/core/install-manifest.ts` | `getInstallManifestPath`, `readInstallManifest`, `recordManifestEntry`, `removeManifestEntry`, `buildManifestEntryId`, `buildUninstallPlan` — atomic writes, dedupe by `kind:path`, sorted deterministic plan | `tests/unit/core/install-manifest.test.ts` |
| `src/lib/core/doctor.ts` | `runDoctorDiagnostics`, `DoctorProbeRunner`, `collectHostFacts`, `buildDoctorReport`, and the Defender / Smart App Control / profile / execution-policy parsers | `tests/unit/core/doctor.test.ts` |
| `src/cli/wonderguard.ts` | `runWonderGuardCli`, `status`, `doctor`, `migrate`, `uninstall --dry-run`, `slop` forwarding, `--json`, `--help`, `--version`, exit `0/1/2/3` | `tests/unit/cli/wonderguard-cli.test.ts` |
| `src/cli/entrypoint.ts` | `isDirectExecution`, shared so importing a CLI never starts it | covered by both CLI suites |
| `src/cli/index.ts` | `runSlopguardCli` export, `SLOPGUARD_DEPRECATION_NOTE`, direct-execution guard | `tests/unit/cli/wonderguard-cli.test.ts` + `supply-chain-cli.test.ts` |
| `src/lib/core/store.ts` | `getWonderGuardHomeDir(env?)` accepts an explicit environment map; existing callers unchanged | `tests/unit/core/store.test.ts` still green |
| `package.json` | `bin.wonderguard` alongside `bin.slopguard` | — |

### J.2 Invariants This Pass Enforces

1. **A migration never trades an only copy for a hope.** Every file is copied, re-read and compared by
   SHA-256 and byte length. A single mismatch returns `hash_mismatch`, leaves `.slopguard/` untouched and
   exits `1`.
2. **A dry run is read-only.** `migrate --dry-run` does not create `.wonderguard/` and does not touch
   `.gitignore`.
3. **`doctor` never changes the machine.** It creates no folder, writes no registry value, changes no
   execution policy and never writes a PowerShell profile. A missing store folder is checked against its
   nearest existing parent with `accessSync`, not by creating it.
4. **`IsTamperProtected` is the field; `TamperProtection` does not exist.** The parser accepts the probe key
   and the raw PowerShell property spelling, and deliberately has no alias for the absent field.
5. **`uninstall` cannot delete.** The only implemented path prints `buildUninstallPlan`; without
   `--dry-run` it still prints the plan, says `Nothing was removed`, and exits `2`.
6. **The manifest is reversible by construction.** Every entry carries `kind`, `path`, `reversible`,
   `checksum` and `previousValue`, and the plan is sorted by id so two runs are identical.
7. **Terminal output still goes through the sanitizer.** The `no-restricted-syntax` rule covers
   `src/cli/**`; `wonderguard.ts` writes only through `safeWriteStdout` / `safeWriteStderr`.
8. **One `README.md` describes one build.** The standing rule in A.5 and `HANDOFF.md` §2 makes README sync
   part of every pass commit through Pass 23.

### J.3 Measured Result

```text
npx tsc --noEmit   → exit 0
npm run lint       → exit 0
npx vitest run     → 23 files, 359 passed (208 Module 1 + 96 Pass 8a + 55 Pass 8b)
npm run build      → exit 0 (ƒ Proxy (Middleware))
npx playwright test→ 42 passed (16.9s)
```

CLI smoke, with `WONDERGUARD_HOME` pointed at a temporary folder: `doctor` exit `0` with seven `Fine`
rows; `status` exit `0` with `Apps & Code` at `Ready to Check`; `uninstall --dry-run` exit `0` with
`Nothing was removed.`; `migrate --project . --dry-run` exit `0` listing one 68703-byte file. The real
`%LOCALAPPDATA%\WonderGuard` still does not exist, and `3001`–`3015` all report `http=000`.

### J.4 Decisions and Deviations Recorded

1. **`InstallManifestEntry` has no id, so ids are derived.** `buildManifestEntryId` returns
   `kind:path`; the frozen Pass 8a contract was not amended and no hidden field was persisted.
2. **`doctor` reads the raw property names too.** The first green run proved the parser only understood
   the probe's uppercase keys; it now matches either spelling, which is what made the Pass 7.5 verbatim
   output usable in a test.
3. **Two pre-existing CLI assertions were tightened.** The mandated `slopguard` note occupies the first
   stderr line, so `supply-chain-cli.test.ts` now asserts that exact note instead of an empty stream.
4. **Pass 6.4 rotated to `PASS_ARCHIVE.md` verbatim**, as the `HANDOFF.md` header promised when 8b landed.
5. **`--sarif` is refused with exit `2`.** No 8b command produces findings, and a flag that silently does
   nothing would be a false promise.
6. **`README.md` was rewritten, not patched.** It now leads with the five shields, the everyday commands,
   the privacy limits and the measured build status, and keeps the benchmark markers the bench writer
   depends on.

### J.5 What Pass 8b Deliberately Does Not Do

- No real uninstall, no confirmation flag and no removal code path.
- No PowerShell profile write or guard block; `doctor` only reports the profile it finds.
- No native launcher, Job Object, Mutex or browser launch — Pass 8c.
- No SARIF output from any command; the mapper exists from Pass 8a, the CLI surface does not use it yet.
- No page or route change: `src/app/**`, `src/components/**` and `src/proxy.ts` are untouched.

---

## Section K — Pass 8c: Native C# 5 `WonderGuard.exe` Launcher & `wg-helper.exe`

### K.1 Delivered Modules

| Path | Responsibility |
| --- | --- |
| `native/WonderGuard.cs` | Launcher. Parses `--port`, `--no-open`, `--app-dir`, `--help`; holds `Local\WonderGuard_SingleInstance`; creates a Job Object with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` (`0x2000`); spawns `node.exe next start -H 127.0.0.1 -p <port>` with a 32-byte `RNGCryptoServiceProvider` token; writes `runtime-state.json` atomically with only the token's SHA-256 hash; polls `/api/health?nonce=…` for 25 s; opens `?t=<token>` unless `--no-open`; waits on the child so the job stays alive |
| `native/WgHelper.cs` | Read-only helper. `streams` uses `FindFirstStreamW`/`FindNextStreamW` and reads `:Zone.Identifier` through `CreateFileW`; `verify-trust` uses `WinVerifyTrust` with a `CryptCATAdmin*` catalog fallback; `sockets` reads `GetExtendedTcpTable`/`GetExtendedUdpTable` with owning PIDs; `clipboard-once`/`clipboard-watch` use a message-only window plus `AddClipboardFormatListener` and refuse to read text when an exclusion format is present |
| `src/lib/native/native-bridge.ts` | `CSC_PATH`, source/bin paths, `compileNativeBinaries()` (strict compile, SHA-256 digests), `runNativeHelper()`, `inspectFileStreams()`, `verifyFileTrust()`, `listLocalSockets()`. Every process goes through `safeExecFile` with `shell: false` |
| `src/lib/native/build-native.ts` | `npm run build:native`: compiles both sources, prints paths and digests through `safeWriteStdout`, exits `3` on failure |
| `tests/unit/native/native-binaries.test.ts` | Ten real Windows integration tests: strict compile, ADS/MOTW, both trust verdicts, sockets, clipboard, and the full launcher lifecycle on `127.0.0.1:3016` |
| `package.json`, `.gitignore` | `build:native` script; `native/bin/*.exe` ignored while both `.cs` sources stay tracked |

### K.2 Invariants Pass 8c Preserves or Adds

1. **C# 5 is a hard ceiling.** Both files compile with the in-box `csc.exe` under `/nologo
   /warnaserror /langversion:5`. No `async`/`await`, interpolation, `?.`, expression-bodied member,
   `nameof`, tuple, or NuGet reference. `dotnet.exe` still has no SDK and is not used.
2. **No shell, ever.** The compiler and both binaries run through `safeExecFile` with an argument array,
   `shell: false`, a scrubbed environment and a bounded timeout.
3. **The raw launch token is never persisted.** `runtime-state.json` carries `sessionTokenHash` (64 hex
   characters) and no `WONDERGUARD_SESSION_TOKEN`; the token exists only in the child's environment and
   the one browser URL.
4. **The server cannot outlive the launcher.** The child is assigned to a Job Object with
   `KILL_ON_JOB_CLOSE`, so even `taskkill /F /PID` on the launcher leaves `127.0.0.1:3016` at `http=000`.
5. **One copy per session.** The named Mutex makes a second launch read the recorded port and exit `0`
   without a second server.
6. **Excluded clipboard text is never read.** The exclusion formats are checked before
   `CF_UNICODETEXT`, and an excluded answer reports `skipped: true` with a reason.
7. **State writes stay atomic.** Temp file plus `File.Replace`/`File.Move` with bounded retry, as in
   the TypeScript store.
8. **Build artifacts stay out of git; sources stay in.** A compiled `.exe` is reproducible from tracked
   `.cs`, so only the sources, bridge, script and tests are versioned.

### K.3 Measured Evidence

```text
npm run build:native           → 0   (both sources, /warnaserror /langversion:5)
npx tsc --noEmit               → 0
npm run lint                   → 0   (--max-warnings=0)
npm run build                  → 0   (ƒ Proxy (Middleware))
npx vitest run                 → 369 passed (24 files)
npx playwright test            → 42 passed (19.1s)
```

Real binary checks: `streams` reported `motw.present=true`, `zoneId=3`, `hostUrl=https://example.invalid/payload.zip`;
`verify-trust C:\Windows\System32\notepad.exe` returned `trusted` exit `0`; a copied unsigned helper
returned `unsigned` exit `1`; `sockets` returned a non-empty listener list; `clipboard-once` returned
valid JSON. The lifecycle test proved the nonce health answer, the hash-only state file, the second
instance exiting `0`, and teardown to `http=000` on `127.0.0.1:3016`.

### K.4 Decisions, Deviations and Corrections

1. **A catalog fallback was required.** The first green-capable build reported `notepad.exe` as
   `unsigned` (`0x800B0100`), because `WinVerifyTrust` with `WTD_CHOICE_FILE` checks only an embedded
   signature. `CryptCATAdminAcquireContext` → `CryptCATAdminCalcHashFromFileHandle` →
   `CryptCATAdminEnumCatalogFromHash` → `CryptCATCatalogInfoFromContext` now supplies a catalog check,
   and the file verdict is reused when no catalog exists.
2. **Alternate streams are read through `CreateFileW`.** `File.Exists` returns false for an ADS path and
   `File.ReadAllLines` rejects its colon, so both were replaced with a direct Win32 open. A test that
   passed nothing would have hidden this.
3. **One lifecycle assertion was corrected, not weakened.** `/` correctly answers `403` while a launch
   token is active; the test now asserts health `200` and `/` `403`, which proves a single live server
   rather than assuming an unguarded page.
4. **`csc.exe` splits a forward-slash source path.** `native/WgHelper.cs` was read as `WgHelper.cs` in the
   repository root; the bridge passes native Windows paths in an argument array and is unaffected.
5. **Compile errors fixed at source:** `ReadRecordedPort` was declared `string` while returning an `int`,
   and `OpenClipboard` was declared as `IntPtr` instead of `bool`. `ShowHelp` was also missing from
   `LauncherOptions`.
6. **Helper JSON is hand-built.** `System.Text.Json` does not exist on .NET Framework 4, so one escaping
   writer produces every answer.

### K.5 What Pass 8c Deliberately Does Not Do

- No installer, no code-signing certificate and no Smart App Control enforcement test; this host reports
  Smart App Control Off, so the failure message is unexercised on an enforcing machine.
- No page, route, component or proxy change; the launcher only starts what Passes 1–8b already built.
- No automated `clipboard-watch` case: it needs a second process to change the clipboard, so only
  `clipboard-once` and the exclusion rule are tested here.
- No raw clipboard text is stored, logged or written to the manifest.
- No browser launch is exercised in tests; every automated run passes `--no-open`.

---

## Section L — Pass 9: Zero-Jargon Command Centre, `Ctrl+K` Palette, Axe Gates

### L.1 Delivered Modules

| Path | Responsibility |
| --- | --- |
| `src/lib/dashboard/module-status.ts` | `getAllModuleStatuses`, `getModuleStatus`, `runModuleQuickCheck`, `nextRecommendedAction`, `moduleHref`; canonical order; truthful `slop` evidence from `.slopguard/audit.json`; recorded `runtime-state.json` states for the other four |
| `src/lib/core/contracts.ts` | Adds the `ModuleStatus` interface from D.1 (it was specified but not yet implemented) |
| `src/app/api/status/route.ts` | `GET /api/status`: five statuses, `Cache-Control: no-store`, loopback-only |
| `src/app/api/check/[module]/route.ts` | `POST /api/check/:module`: loopback + same-origin, unknown module `400`, `no-store` |
| `src/components/shell/PrimaryNav.tsx` | Semantic `<nav aria-label="Primary">` with six shield links, `aria-current`, a second compact tools group, the palette trigger, and the narrow-screen menu button (`aria-expanded`/`aria-controls`) |
| `src/components/shell/SubViewRail.tsx` | `<aside aria-label="Section views">` contextual to the active shield, collapse toggle persisted under `wonderguard.rail.collapsed.v1`, hidden below `1024px` |
| `src/components/shell/CommandPalette.tsx` | `Ctrl+K`/`Meta+K`, combobox input, arrow keys, Enter, Escape, focus restoration, six screens + four tools + two quick actions |
| `src/components/shell/TechnicalDetailsDrawer.tsx` | Native `<details>`/`<summary>` named `Technical details`; works without JavaScript |
| `src/components/shell/ModuleStateBadge.tsx` | The five words only, with a state attribute used by the forced-colours rules |
| `src/components/command-centre/**` | Home answer banner, five status cards, shared shield page, quick-check button |
| `src/app/page.tsx`, `src/app/{apps,paste,pc,downloads,email}/page.tsx` | Command centre home and the five shield screens; `/supply-chain`, `/secrets`, `/benchmark`, `/status` stay intact inside the same shell |
| `src/app/globals.css` | `@media (forced-colors: active)` rules: per-state border styles, highlighted `aria-current`, focus ring, dialog and rail borders |
| `tests/unit/dashboard/command-centre.test.ts` | Nine tests: order/labels, runtime override, blocked/fresh/stale evidence, unknown module, a real offline slop check, both API routes, static hygiene |
| `tests/e2e/command-centre.spec.ts` | Forty tests: navigation, rail, drawer, palette, zero-jargon, axe on seven routes plus palette/drawer, forced colours, on its own `127.0.0.1:3017` server |

### L.2 Invariants Pass 9 Preserves or Adds

1. **Only five state words.** Every badge renders `MODULE_STATE_LABELS[state]`; `Protected` is never a badge.
2. **Technical values stay in the drawer.** Module ids, state codes, timestamps and freshness windows appear only inside `Technical details`.
3. **Plain English is a text node.** No component uses `dangerouslySetInnerHTML`; the static-hygiene test enforces it.
4. **Zero inline hex.** The only hex values in `src/` are in `theme.ts`; the hygiene test scans every `.tsx`, `.ts` and `.css` under `src/components` and `src/app`.
5. **Colour is never the only signal.** Every badge carries its text label; forced-colours mode adds a distinct border style per state.
6. **The APIs are read-only and local.** Both routes are loopback-only, mutations also require same-origin, every answer is `no-store`, and neither accepts a path, port or root from the client.
7. **Unknown input is a caller error.** An unknown shield id is `400` with a plain sentence, never a silent default.
8. **Evidence over optimism.** A stale `slop` scan is `not_checked_yet`; a blocked finding is `action_needed`; the four unbuilt engines are `not_checked_yet` with a plain setup hint.
9. **The palette and drawer are keyboard-complete.** Escape closes both, arrows move, Enter chooses, focus returns to the trigger.

### L.3 Measured Evidence

```text
npx tsc --noEmit     → 0
npm run lint         → 0   (--max-warnings=0)
npm run build:native → 0
npm run build        → 0
npx vitest run       → 25 files, 378 tests passed
npx playwright test  → 82 passed (42 existing + 40 new)
```

Axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) reported **0 critical and 0 serious** violations on `/`,
`/apps`, `/paste`, `/pc`, `/downloads`, `/email` and `/status`, and with the palette and mobile drawer
open, at both configured viewports. Forced-colours emulation measured the five badge border styles
(`double`, `dashed`, `solid`, `dotted`, `dashed`) and a visible `aria-current` outline.

### L.4 Decisions, Deviations and Corrections

1. **`TEXT_MUTED` moved from `#6C7689` to `#8A93A6`.** Axe flagged 41 serious colour-contrast nodes on
   the legacy pages: the old muted value measured 3.99:1 on `BG_SURFACE` and 3.55:1 on `BG_ELEVATED`.
   The new value measures 5.91:1 and 5.26:1. Section C.1 and rule C.7 record it. No other token changed.
2. **The earlier tool tabs stay.** `Overview`, `App Packages`, `Passwords & Secrets`, `Self-Test` and
   `Project Status` remain reachable as a compact second group inside the same `<nav>`, because the
   existing 42 Playwright tests and the working one-click flows depend on them. The six shields are the
   primary row; the tools are labelled as tools.
3. **The home page keeps its protection tools.** The command centre answer comes first, and the existing
   `Quick Protect` and `Your Safety Summary` sections follow under a labelled region. `PostureDashboard`
   gained `hideHeader` so the page still has exactly one `<h1>Overview</h1>`.
4. **The Pass 9 server is owned by its spec.** `playwright.config.ts` still builds and serves the
   existing suite on `3011`; the new spec spawns `next start` on `3017` in `beforeAll`, waits for
   `/api/status`, and kills the tree in `afterAll` before removing its temporary `WONDERGUARD_HOME`.
   That keeps all 42 existing tests untouched and still exercises the pass port.
5. **A fresh clean `slop` scan is `ready_to_check`, not `watching_live`.** No background watcher exists,
   so claiming a live heartbeat would be false. `watching_live` is used only when `runtime-state.json`
   records it.
6. **The quick check runs the real offline audit** for `slop` and records it in the project's
   `.slopguard/audit.json`; the four unbuilt shields answer with their current `not_checked_yet` status
   and change nothing.
7. **One transient native-test timeout was environmental.** A stale `WonderGuard.exe` from an earlier
   run held `Local\WonderGuard_SingleInstance`; the new launcher exited through the mutex and the test
   waited on the wrong port. The process tree was cleared and the native suite passed twice. No native
   source changed in this pass.

### L.5 What Pass 9 Deliberately Does Not Do

- No Wave 2 detection engine: `clip`, `host`, `drop` and `mail` remain truthful `not_checked_yet`.
- No URL inspector, paste box or file upload; those belong to Passes 10–21.
- No light theme and no new palette beyond the muted accessibility correction.
- No background polling or live push; every page reads the current state on request.
- No client-supplied project path, port or root reaches either new API route.

---

## Section M — Pass 10: Module 2 `clip` Copy & Paste Engine & CLI

### M.1 Delivered Modules

| Path | Responsibility |
| --- | --- |
| `src/lib/modules/clip/clip-rules.ts` | The twelve plain-English rule identities `WG-CLIP-001`..`012`: name, title, one-sentence summary, next step and default severity |
| `src/lib/modules/clip/finding-factory.ts` | `createClipFinding`: one `Finding` shape, stable content-derived id, plain copy from the catalogue, technical evidence in the drawer only |
| `src/lib/modules/clip/text-scanner.ts` | `scanClipboardText`, `ClipInputTooLargeError`, `MAX_CLIP_SCAN_BYTES` (1 MiB), `MAX_SCAN_LINE_LENGTH` (4096), `MAX_CLIP_FINDINGS` (200); zero-width/bidi/Tag/ANSI normaliser, ClickFix lures, decoded `-EncodedCommand`, backtick/caret and `FromBase64String` stagers, embedded-secret warning |
| `src/lib/modules/clip/url-inspector.ts` | `inspectClipboardUrl`, `InvalidUrlError`; WHATWG parsing; rules 008–012 for schemes, userinfo spoofing, punycode/mixed script, OAuth/device-code lures, raw IP and program downloads; credential query redaction |
| `src/lib/modules/clip/watch.ts` | `ClipboardDedupeCache` (32-byte per-instance HMAC key, 30 s window, 256 entries, digests only) and `runClipboardWatch` (injectable poller, `skipped` respected, sanitized `events/clip.jsonl` records when `homeDir` is given) |
| `src/lib/secrets/rules.ts` | `redactSecretsInText`: bounded in-place masking built from the existing SG-SEC rules, so `normalizedText` cannot carry a raw secret |
| `src/lib/core/store.ts` | `getWonderGuardPaths(env?)`, `appendModuleEvent(..., env?)`, `readModuleEvents(moduleId, env?)`; additive, existing callers unchanged |
| `src/cli/wonderguard.ts` | `scan-text [--json]`, `inspect-url <url> [--json]`, `watch --module clip [--once] [--duration-ms ms] [--json]`; injected stdin and poller; exit `0/1/2/3` |
| `tests/unit/modules/clip-engine.test.ts` | 33 tests: four hidden-character classes, ClickFix, encoded/backtick/caret/char-code stagers, secret redaction, URL rules 008–012, dedupe window/bounds/privacy, watch persistence |
| `tests/unit/cli/wonderguard-clip-cli.test.ts` | 11 tests: the three verbs, their exit codes, a secret-free plain output, malformed input and an unsupported module |

### M.2 Invariants Pass 10 Preserves or Adds

1. **No secret leaves the scanner.** `redactSecret` is the only renderer; `normalizedText`, every evidence field and every persisted event are asserted free of the raw value by test and by property test.
2. **Raw clipboard text is never written.** `ClipboardDedupeCache` stores keyed HMAC digests only; `events/clip.jsonl` receives rule id, severity, title, subject, summary and finding id.
3. **ReDoS and size are bounded.** Input is refused over 1 MiB before any rule runs; each line is truncated to 4096 characters first; OSC/DCS bodies are capped; encoded payloads are capped before decoding.
4. **Hidden characters are reported, not silently normalised away.** Each class has its own rule, its own count and its own enumerated code points.
5. **Zero jargon on the primary surface.** `scan-text` plain output prints title, summary and next step; rule ids, schemes, parameters and previews live in `--json`/`technicalDetails`.
6. **The URL inspector is offline and deterministic.** WHATWG parsing only: no DNS, no HTTP, no reputation lookup, no clock-dependent verdict.
7. **The watcher respects the password manager.** `skipped: true` reads nothing, records nothing and invents no finding.
8. **Dedupe is keyed, not content-addressed.** A fresh `crypto.randomBytes(32)` key per instance prevents a precomputed digest table from matching observed clipboard content.

### M.3 Measured Evidence

```text
npx tsc --noEmit     → 0
npm run lint         → 0   (--max-warnings=0)
npm run build:native → 0
npm run build        → 0
npx vitest run       → 27 files, 422 tests passed
npx playwright test  → 82 passed (no E2E change in this pass)
```

CLI smoke, isolated `WONDERGUARD_HOME`, real stdin: `hello world` → exit `0`, "No problems found";
`mshta https://evil.example/x.hta` → exit `1`, `WG-CLIP-005`; `inspect-url
https://github.com/vercel/next.js` → exit `0`; `inspect-url
https://accounts.google.com@evil.example/login` → exit `1`, `WG-CLIP-009`; empty stdin → exit `2`.

### M.4 Decisions and Deviations Recorded

1. **`normalizedText` is redacted, not merely normalised.** The contract exposes the normalised text in
   JSON; returning it unchanged would put a pasted token on stdout. `redactSecretsInText` masks every
   secret-shaped value before the string leaves the scanner, which is why the canary property test can
   assert the literal is absent from the whole result.
2. **The cache serialises its configuration, never its contents.** `JSON.stringify(cache)` returns
   `{"windowMs":30000,"maxEntries":256}`; the digest map is a private field. The privacy assertion was
   corrected during the red-green cycle from an over-strict `"{}"` to "no payload text anywhere".
3. **The URL brand check requires punycode or mixed script.** A first version flagged any host containing
   a brand word, which marked `github.com` itself. The rule now fires only on an encoded or mixed-script
   host; the brand match is evidence, not the trigger.
4. **`watch` without `--once` polls for 60 s, not forever.** There is no daemon and no always-on
   clipboard history; `--duration-ms` bounds a manual session and `--once` is what scripts use.
5. **The watcher is injectable.** `ClipboardPoller` and the millisecond clock are seams for tests; the
   production default runs `wg-helper.exe clipboard-once` through `safeExecFile` with `shell: false`.
6. **Finding severities follow the shipped code, not the uppercase sketch in D.2.** `FindingSeverity` is
   lowercase in `contracts.ts`; `clip` uses it unchanged rather than adding a second vocabulary.
7. **One native test timed out once for the documented environmental reason.** A stale
   `WonderGuard.exe` (PID 376) held `Local\WonderGuard_SingleInstance`; its process tree was cleared and
   the native suite passed. No native source changed.

### M.5 What Pass 10 Deliberately Does Not Do

- No `/paste` UI, paste box or route change; Pass 11 renders what this engine already returns.
- No background service, startup entry or clipboard history.
- No DNS, HTTP, redirect unwrapping or reputation lookup in the URL inspector.
- No quarantine, deletion or execution of clipboard content, ever.
- No SARIF output; `--sarif` remains a reserved usage error.
