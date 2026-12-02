<p align="center">
  <img src="public/logo-shield.svg" alt="SlopGuard" width="96" height="96" />
</p>

<h1 align="center">SlopGuard</h1>

<p align="center">
  A local-first firewall for AI-assisted development: it scores every package an
  agent wants to install and stops a credential before it reaches a commit.
</p>

---

## Why this exists

AI coding agents invent package names. Sometimes the name is simply wrong, so the
install fails. Sometimes an attacker has registered it first, and the install
succeeds — that is a **slopsquat**. SlopGuard answers two questions before an
install or a commit can hurt you:

1. Does this package name exist, and does it look like something it is not?
2. Does this staged change contain a credential?

Nothing leaves the machine. There is no account, no telemetry, no cloud service.
The dashboard is a local page that reads a local file.

## Threat model

| Threat | What the attacker does | What SlopGuard does |
| --- | --- | --- |
| Slopsquatting | Registers a name an agent just invented | Scores `404` as `95`/`CRITICAL` and blocks it |
| Typosquatting | Registers `recat`, `reactt`, `@evil/reactt` | Edit distance `1..2` from the popular-name corpus |
| Malicious lifecycle | Ships `postinstall: curl … \| bash` | Whole-token script analysis, weighted `45` |
| Staged credential leak | Tricks an agent into committing `.env` | Blocks the filename and scans every added line |

The trust boundary is the terminal: everything from the npm registry, a
`package.json`, a staged diff and a local HTTP request is **untrusted input**. It
never reaches a shell, never shapes a filesystem path, and never reaches the DOM
un-escaped.

```mermaid
flowchart LR
    subgraph Untrusted
        REG[registry.npmjs.org<br/>packument JSON]
        MAN[package.json<br/>BOM / no BOM]
        DIFF[git diff --cached<br/>staged content]
        HTTP[loopback HTTP<br/>Host / Origin]
    end

    subgraph SlopGuard
        CLI[slopguard CLI<br/>check · audit · scan-staged]
        SC[SupplyChainScanner<br/>validate → fetch → score]
        GK[SecretGatekeeper<br/>policy → rules → redact]
        STORE[(.slopguard/audit.json<br/>atomic, capped, schema 1.0.0)]
        UI[slopguard ui<br/>127.0.0.1:3005]
    end

    REG -->|name validated first<br/>redirects refused<br/>body byte-capped| SC
    MAN -->|contained in repo root<br/>size-capped| SC
    DIFF -->|git without a shell<br/>lines truncated| GK
    HTTP -->|loopback host + origin<br/>no path from the client| UI
    SC --> STORE
    GK --> STORE
    STORE --> UI
    CLI --> SC
    CLI --> GK
```

## Quickstart

```bash
npm install
npx slopguard check react            # score one package
npx slopguard audit                  # score every dependency
npx slopguard scan-staged            # scan the staged diff
npx slopguard install-hook           # block leaks at commit time
npx slopguard ui                     # dashboard on http://127.0.0.1:3005
npm run bench -- --write-baseline     # 60-fixture adversarial suite
```

Requirements: Node `>= 22`. npm only — no other package manager is supported.

## CLI reference

| Command | What it does | Exit `0` | Exit `1` | Exit `2` |
| --- | --- | --- | --- | --- |
| `check <pkg...>` | Scores packages by name | nothing blocked | a package is blocked | runtime error |
| `audit` | Scores every manifest dependency | nothing blocked | a package is blocked | runtime error |
| `scan-staged` | Scans the git index | clean | secrets found | runtime error |
| `install-hook` | Writes `.git/hooks/pre-commit` | installed | — | runtime error |
| `ui [--port]` | Serves the local dashboard | server exited cleanly | — | bad port, spawn failure |
| `npm run bench` | Runs the adversarial corpus | suite matched | suite regressed | runtime error |

Flags: `--offline` (deterministic mock registry, no network), `--json` (one JSON
document on stdout, diagnostics on stderr), `--manifest <path>`, `--force`,
`--port <n>`, `-h`.

## Adversarial benchmark

Ten fixtures per category, each calling the real detector. Two consecutive runs must
produce the same corpus and verdict digests; latency is measured separately and
never enters `benchmarks/baseline.json`.

<!-- bench:start -->

| Category | Fixtures | Passed | False negatives | Pass rate |
| --- | --- | --- | --- | --- |
| supply-chain | 10 | 10 | 0 | 100.0% |
| typosquat | 10 | 10 | 0 | 100.0% |
| lifecycle | 10 | 10 | 0 | 100.0% |
| secrets | 10 | 10 | 0 | 100.0% |
| path | 10 | 10 | 0 | 100.0% |
| entropy | 10 | 10 | 0 | 100.0% |

Corpus digest: `14e57fb3eb09` · verdict digest: `06ba859e26bd` · **60/60** fixtures matched.

```text
npm run bench -- --write-baseline
```

<!-- bench:end -->

```bash
npm run bench -- --write-baseline --repeat 2 --assert-identical
```

`--assert-identical` fails if two runs disagree. `--write-baseline` rewrites
`benchmarks/baseline.json` **and** the table above, so the README cannot drift
from the numbers it claims.

## Security guarantees

1. **No shell.** Git is invoked as an argument array with `shell: false`; nothing
   untrusted is ever interpolated into a command.
2. **No path from a client.** `POST /api/benchmark/run` refuses any body key, and
   the scanner resolves a manifest only inside the repository root.
3. **Loopback only.** Pages and APIs refuse a non-loopback `Host`, an opaque
   `Origin: null`, and a foreign `Origin`.
4. **Redaction by construction.** A finding stores `********` (≤ pasting) or
   `4...4`; the raw match is never persisted, logged or rendered.
5. **Bounded work.** Every scanned line is truncated to 4096 characters and every
   registry body to 256 KiB, so a hostile payload cannot exhaust the process.
6. **Atomic state.** `.slopguard/audit.json` is written to a unique temp file and
   renamed, with a bounded retry on Windows `EPERM`/`EBUSY`.
7. **Inert rendering.** Untrusted names are React text nodes; there is no
   `dangerouslySetInnerHTML` anywhere.

## What this does not prove

- The corpus is **author-written**. It demonstrates the detectors' behaviour on
  the attacks we thought of, not the absence of attacks we did not.
- A single malicious lifecycle script on an established package scores `45`, below
  the `60` block line, and therefore **passes**. The signals are reported so a
  reviewer can see it; the policy does not stop it.
- `--offline` scores against a pinned mock registry. Live download counts and
  publish times differ, so live scores can differ from the baseline.
- The threat model is **one machine**. The dashboard assumes `127.0.0.1`; a shared
  host, a reverse proxy or a container network is out of scope.
- SlopGuard is a supply-chain and secret gate, not a sandbox: a package that runs
  its own code at runtime is outside what a static scan can promise.

## License

Private, unpublished. All rights reserved.
