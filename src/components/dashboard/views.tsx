import Link from "next/link";
import type { ReactNode } from "react";

import { Badge } from "@/components/dashboard/badge";
import { BenchmarkRunner } from "@/components/dashboard/benchmark-runner";
import { DataTable } from "@/components/dashboard/data-table";
import { Metrics } from "@/components/dashboard/metrics";
import { ProjectLauncher } from "@/components/dashboard/project-launcher";
import { SignalDrawer } from "@/components/dashboard/signal-drawer";
import {
  buildBenchmarkView,
  buildPostureView,
  buildSecretFindingRows,
  buildSupplyChainRows,
} from "@/lib/dashboard/audit-view";
import type { AuditStore } from "@/types/slopguard";

const QUICK_START = [
  { command: "npx slopguard check react", purpose: "Score one package before installing it" },
  { command: "npx slopguard audit", purpose: "Score every dependency in package.json" },
  { command: "npx slopguard scan-staged", purpose: "Scan the staged diff for secrets" },
  { command: "npx slopguard install-hook", purpose: "Block commits that leak credentials" },
] as const;

interface PageHeaderProps {
  title: string;
  description: string;
}

function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <div className="min-w-0">
      <h1 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary">{description}</p>
    </div>
  );
}

function Section({
  title,
  description,
  children,
  ariaLabel,
}: {
  title: string;
  description: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <section aria-label={ariaLabel} className="min-w-0 rounded-lg border border-subtle bg-surface">
      <header className="min-w-0 border-b border-subtle px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide text-primary">{title}</h2>
        <p className="mt-1 text-xs text-muted">{description}</p>
      </header>
      <div className="min-w-0 px-4 py-4">{children}</div>
    </section>
  );
}

const TECHNICAL_LINKS = [
  { href: "/supply-chain", label: "Supply-chain inspector" },
  { href: "/secrets", label: "Secret gatekeeper log" },
  { href: "/benchmark", label: "Red-team benchmark" },
] as const;

function EmptyState({ title, body }: { title: string; body: ReactNode }) {
  return (
    <div className="min-w-0 text-sm leading-relaxed text-secondary">
      <p className="text-primary">{title}</p>
      <p className="mt-2">{body}</p>
    </div>
  );
}

/** `/` — posture across supply chain, secrets and the benchmark. */
export function PostureDashboard({ store }: { store: AuditStore }) {
  const view = buildPostureView(store);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Posture Overview"
        description="Everything on this page comes from the local audit file. Nothing is uploaded, and no scan ever leaves this machine."
      />

      <Section
        ariaLabel="Simple 3-Step Protection"
        title="Simple 3-Step Protection"
        description="No coding knowledge needed: pick your project folder, click one button, then read a plain-English result."
      >
        <ProjectLauncher />
      </Section>

      <section
        aria-label="Technical Security Telemetry"
        className="flex min-w-0 flex-col gap-4 border-t border-strong pt-6"
      >
        <header className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-primary">
            Technical Security Telemetry (Advanced)
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
            Rule ids, signal weights and clamped scores for every scan recorded on this machine.
          </p>
        </header>

      <Metrics>
        <Metrics.Item
          label="Blocked packages"
          value={view.blockedPackages}
          hint="Dependencies that crossed the policy block threshold."
          tone={view.blockedPackages > 0 ? "block" : "pass"}
        />
        <Metrics.Item
          label="Blocked commits"
          value={view.blockedCommits}
          hint="Staged changes stopped by the secret gatekeeper."
          tone={view.blockedCommits > 0 ? "block" : "pass"}
        />
        <Metrics.Item
          label="Benchmark pass rate"
          value={view.passRateLabel}
          hint="Most recent adversarial fixture run."
          tone="info"
        />
        <Metrics.Item
          label="Records stored"
          value={view.totalRecords}
          hint="Supply-chain and secret scan records retained locally."
        />
      </Metrics>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title="Latest activity" description="The most recent scan for each surface, newest first.">
          {view.hasActivity ? (
            <ul className="flex flex-col gap-3 text-sm text-secondary">
              {view.latestSupplyChain.map((scan) => (
                <li key={scan.id} className="flex min-w-0 items-baseline justify-between gap-3">
                  <span className="min-w-0 break-all font-mono text-primary">{scan.packageName}</span>
                  <Badge.Severity severity={scan.severity} />
                </li>
              ))}
              {view.latestSecretScans.map((scan) => (
                <li key={scan.id} className="flex min-w-0 items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words text-primary">
                    {scan.findings.length} finding(s) in staged set
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted">
                    {scan.stagedFileCount} file(s)
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No scans recorded yet."
              body="A clean posture is the honest starting state. Run a scan from the CLI and the result appears here immediately."
            />
          )}
        </Section>

        <Section title="CLI quick start" description="Four commands cover the whole workflow.">
          <ul className="flex flex-col gap-3">
            {QUICK_START.map((item) => (
              <li key={item.command} className="min-w-0">
                <code className="block overflow-x-auto rounded-md border border-subtle bg-elevated px-3 py-2 font-mono text-xs text-accent">
                  {item.command}
                </code>
                <p className="mt-1 text-xs text-muted">{item.purpose}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>

        <nav aria-label="Technical detail pages" className="flex min-w-0 flex-wrap gap-2">
          {TECHNICAL_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md border border-subtle px-3 py-1.5 text-sm text-secondary hover:bg-elevated hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </section>
    </div>
  );
}

/** `/supply-chain` — every scored dependency with its signal breakdown. */
export function SupplyChainInspector({ store }: { store: AuditStore }) {
  const rows = buildSupplyChainRows(store);
  const blocked = rows.filter((row) => row.blocked).length;
  const critical = rows.filter((row) => row.severity === "CRITICAL").length;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Supply-Chain Inspector"
        description="Every scored dependency, with the signals that produced the score. A package that does not exist on the registry is the strongest slopsquatting signal."
      />

      <Metrics>
        <Metrics.Item label="Packages scored" value={rows.length} hint="Records retained locally." />
        <Metrics.Item
          label="Blocked"
          value={blocked}
          hint="Score at or above the block threshold."
          tone={blocked > 0 ? "block" : "pass"}
        />
        <Metrics.Item
          label="Critical"
          value={critical}
          hint="Nonexistent or otherwise unsafe to install."
          tone={critical > 0 ? "block" : "neutral"}
        />
      </Metrics>

      <Section title="Scored packages" description="Newest scan first. Scores are clamped to 0-100.">
        {rows.length === 0 ? (
          <EmptyState
            title="No packages scored yet."
            body={
              <>
                Run <code className="font-mono text-accent">npx slopguard audit</code> against a
                manifest to populate this table.
              </>
            }
          />
        ) : (
          <DataTable.Root label="Scored packages">
            <DataTable.Head
              columns={["Package", "Version", "Score", "Severity", "State", "Typosquat", "Signals"]}
            />
            <DataTable.Body>
              {rows.map((row) => (
                <DataTable.Row key={row.id}>
                  <DataTable.Cell mono className="max-w-[15rem] break-all text-primary">
                    {row.packageName}
                  </DataTable.Cell>
                  <DataTable.Cell mono className="text-xs text-secondary">
                    {row.version ?? "—"}
                  </DataTable.Cell>
                  <DataTable.Cell mono numeric className="text-secondary">
                    {row.score}
                  </DataTable.Cell>
                  <DataTable.Cell>
                    <Badge.Severity severity={row.severity} />
                  </DataTable.Cell>
                  <DataTable.Cell>
                    <Badge.Blocked blocked={row.blocked} />
                  </DataTable.Cell>
                  <DataTable.Cell mono className="text-xs text-muted">
                    {row.typosquatTarget === null
                      ? "—"
                      : `${row.typosquatTarget} (±${row.levenshteinDistance ?? 0})`}
                  </DataTable.Cell>
                  <DataTable.Cell className="min-w-[10rem]">
                    <SignalDrawer signals={row.signals} />
                  </DataTable.Cell>
                </DataTable.Row>
              ))}
            </DataTable.Body>
          </DataTable.Root>
        )}
      </Section>
    </div>
  );
}

/** `/secrets` — redacted findings only. */
export function SecretGatekeeperLog({ store }: { store: AuditStore }) {
  const rows = buildSecretFindingRows(store);
  const blockedCommits = store.secretScans.filter((scan) => scan.blocked).length;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Secret Gatekeeper Log"
        description="Findings from staged commits, shown with the first four and last four characters only. The raw value is never stored, printed or rendered."
      />

      <Metrics>
        <Metrics.Item
          label="Scans recorded"
          value={store.secretScans.length}
          hint="Staged scans retained locally."
        />
        <Metrics.Item
          label="Blocked commits"
          value={blockedCommits}
          hint="Commits stopped before they were written."
          tone={blockedCommits > 0 ? "block" : "pass"}
        />
        <Metrics.Item label="Findings" value={rows.length} hint="Rule matches in redacted form." />
      </Metrics>

      <Section title="Redacted findings" description="Every preview is produced by redactSecret.">
        {rows.length === 0 ? (
          <EmptyState
            title="No secret findings recorded."
            body={
              <>
                Run <code className="font-mono text-accent">npx slopguard scan-staged</code> with a
                change staged to check the gate.
              </>
            }
          />
        ) : (
          <DataTable.Root label="Redacted secret findings">
            <DataTable.Head columns={["Rule", "Name", "File", "Line", "Preview", "Entropy"]} />
            <DataTable.Body>
              {rows.map((row) => (
                <DataTable.Row key={row.key}>
                  <DataTable.Cell mono className="whitespace-nowrap text-xs text-block">
                    {row.ruleId}
                  </DataTable.Cell>
                  <DataTable.Cell className="text-xs text-secondary">{row.ruleName}</DataTable.Cell>
                  <DataTable.Cell mono className="max-w-[12rem] break-all text-xs text-primary">
                    {row.file}
                  </DataTable.Cell>
                  <DataTable.Cell mono numeric className="text-xs text-secondary">
                    {row.line}
                  </DataTable.Cell>
                  <DataTable.Cell mono className="whitespace-nowrap text-xs text-muted">
                    {row.preview}
                  </DataTable.Cell>
                  <DataTable.Cell mono numeric className="text-xs text-muted">
                    {row.entropyBits === null ? "—" : row.entropyBits.toFixed(1)}
                  </DataTable.Cell>
                </DataTable.Row>
              ))}
            </DataTable.Body>
          </DataTable.Root>
        )}
      </Section>
    </div>
  );
}

/** `/benchmark` — server posture plus the interactive runner. */
export function BenchmarkDashboard({ store }: { store: AuditStore }) {
  const view = buildBenchmarkView(store);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Red-Team Benchmark Runner"
        description="A deterministic adversarial suite: malicious lifecycle scripts, typosquatted names, nonexistent packages and staged credentials. Two consecutive runs must agree exactly."
      />

      <Metrics>
        <Metrics.Item
          label="Pass rate"
          value={view.passRateLabel}
          hint="Fixtures whose verdict matched expectations."
          tone="info"
        />
        <Metrics.Item
          label="Fixtures"
          value={view.fixtureCount}
          hint="Total adversarial cases in the last run."
        />
        <Metrics.Item
          label="False negatives"
          value={view.falseNegatives}
          hint="Attacks the suite failed to block."
          tone={view.falseNegatives > 0 ? "block" : "pass"}
        />
        <Metrics.Item
          label="p95 latency"
          value={view.p95Label}
          hint="In-process detector latency over the corpus."
          tone="info"
        />
        <Metrics.Item
          label="Runs stored"
          value={view.runCount}
          hint="Most recent 20 runs are retained."
        />
      </Metrics>

      <section className="min-w-0 rounded-lg border border-subtle bg-surface">
        <header className="min-w-0 border-b border-subtle px-4 py-3">
          <h2 className="text-sm font-semibold tracking-wide text-primary">Reproducibility</h2>
          <p className="mt-1 text-xs text-muted">
            Two consecutive runs must agree on these digests. Latency is excluded from both.
          </p>
        </header>
        <div className="min-w-0 px-4 py-4">
          {view.latest === null ? (
            <p className="text-sm leading-relaxed text-secondary">
              No run recorded yet. The corpus digest appears here on the first run.
            </p>
          ) : (
            <dl className="grid min-w-0 grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted">Corpus digest</dt>
                <dd className="mt-1 break-all font-mono text-xs text-primary">
                  {view.corpusDigest}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted">Verdict digest</dt>
                <dd className="mt-1 break-all font-mono text-xs text-primary">
                  {view.verdictDigest}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted">Samples</dt>
                <dd className="mt-1 font-mono text-xs tabular-nums text-secondary">
                  {view.sampleCount}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      <section className="min-w-0 rounded-lg border border-subtle bg-surface">
        <header className="min-w-0 border-b border-subtle px-4 py-3">
          <h2 className="text-sm font-semibold tracking-wide text-primary">Category breakdown</h2>
          <p className="mt-1 text-xs text-muted">
            10 fixtures per category, each calling the real detector.
          </p>
        </header>
        <div className="min-w-0 px-4 py-4">
          {view.categoryBreakdown.length === 0 ? (
            <p className="text-sm leading-relaxed text-secondary">
              No breakdown recorded yet. Every category appears after a run.
            </p>
          ) : (
            <DataTable.Root label="Benchmark category breakdown">
              <DataTable.Head
                columns={["Category", "Fixtures", "Passed", "False negatives", "Pass rate"]}
              />
              <DataTable.Body>
                {view.categoryBreakdown.map((entry) => (
                  <DataTable.Row key={entry.category}>
                    <DataTable.Cell className="text-primary">{entry.category}</DataTable.Cell>
                    <DataTable.Cell mono numeric className="text-secondary">
                      {entry.total}
                    </DataTable.Cell>
                    <DataTable.Cell mono numeric className="text-secondary">
                      {entry.passed}
                    </DataTable.Cell>
                    <DataTable.Cell mono numeric className="text-warn">
                      {entry.falseNegatives}
                    </DataTable.Cell>
                    <DataTable.Cell mono numeric className="text-muted">
                      {entry.passRatePct.toFixed(1)}%
                    </DataTable.Cell>
                  </DataTable.Row>
                ))}
              </DataTable.Body>
            </DataTable.Root>
          )}
        </div>
      </section>

      <BenchmarkRunner initialSummary={view.latest} />
    </div>
  );
}
