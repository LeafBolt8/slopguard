import Link from "next/link";
import type { ReactNode } from "react";

import { Badge } from "@/components/dashboard/badge";
import { BenchmarkRunner } from "@/components/dashboard/benchmark-runner";
import { DataTable } from "@/components/dashboard/data-table";
import { Metrics } from "@/components/dashboard/metrics";
import { ProjectLauncher } from "@/components/dashboard/project-launcher";
import { SignalDrawer } from "@/components/dashboard/signal-drawer";
import { SEVERITY_TONE, toneTextStyle } from "@/components/dashboard/tokens";
import {
  buildBenchmarkView,
  buildPostureView,
  buildSecretFindingRows,
  buildSupplyChainRows,
} from "@/lib/dashboard/audit-view";
import { getShellNpmGuardStatus } from "@/lib/project/shell-guard";
import type { BenchmarkCategory, AuditStore, RiskSeverity } from "@/types/slopguard";

/** Everyday words instead of LOW / MEDIUM / HIGH / CRITICAL. */
const SEVERITY_WORD: Record<RiskSeverity, string> = {
  LOW: "Safe to use",
  MEDIUM: "Needs caution",
  HIGH: "Needs caution",
  CRITICAL: "Blocked",
};

const CATEGORY_WORD: Record<BenchmarkCategory, string> = {
  "supply-chain": "Fake or nonexistent packages",
  secrets: "Leaked passwords and API keys",
  lifecycle: "Malicious install scripts",
  typosquat: "Lookalike package names",
  path: "Files that try to escape the project",
  entropy: "Random-looking secret strings",
};

const SECRET_RULE_WORD: Record<string, string> = {
  "SG-SEC-001": "A private encryption key",
  "SG-SEC-002": "An Amazon Web Services key",
  "SG-SEC-003": "A GitHub access token",
  "SG-SEC-004": "An AI provider API key (OpenAI, Anthropic)",
  "SG-SEC-005": "A database connection string with a password",
  "SG-SEC-006": "A Stripe payment key",
  "SG-SEC-007": "A Google Cloud or Firebase key",
  "SG-SEC-008": "A Slack token",
  "SG-SEC-009": "A login token (JWT)",
  "SG-SEC-010": "A random-looking password or secret value",
};

const SECTION_HEADING_CLASS = "text-lg font-semibold tracking-tight text-primary";
const SECTION_COPY_CLASS = "mt-1 max-w-2xl text-sm leading-relaxed text-secondary";

interface PageHeaderProps {
  title: string;
  description: string;
}

function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="min-w-0">
      <h1 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary">{description}</p>
    </header>
  );
}

function Panel({
  title,
  description,
  children,
  ariaLabel,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <section aria-label={ariaLabel} className="min-w-0 rounded-lg border border-subtle bg-surface">
      <header className="min-w-0 border-b border-subtle px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide text-primary">{title}</h2>
        {description === undefined ? null : (
          <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
        )}
      </header>
      <div className="min-w-0 px-4 py-4">{children}</div>
    </section>
  );
}

function EmptyState({ title, body }: { title: string; body: ReactNode }) {
  return (
    <div className="min-w-0 text-sm leading-relaxed text-secondary">
      <p className="text-primary">{title}</p>
      <p className="mt-2">{body}</p>
    </div>
  );
}

const NEXT_STEPS = [
  {
    href: "/status",
    label: "Project Status",
    body: "See whether each folder is still protected, and refresh it in one click.",
  },
  {
    href: "/supply-chain",
    label: "App Packages",
    body: "Look at every package SlopGuard has judged, with its risk score.",
  },
  {
    href: "/secrets",
    label: "Passwords & Secrets",
    body: "Check what was caught before it reached GitHub — always masked.",
  },
  {
    href: "/benchmark",
    label: "Self-Test",
    body: "Run 60 attack drills to prove SlopGuard still catches them.",
  },
] as const;

/** `/` — the two things a user needs: run protection, then read the result. */
export function PostureDashboard({
  store,
  hideHeader = false,
}: {
  store: AuditStore;
  hideHeader?: boolean;
}) {
  const view = buildPostureView(store);
  const guard = getShellNpmGuardStatus();

  return (
    <div className="flex min-w-0 flex-col gap-8">
      {hideHeader ? null : (
        <PageHeader
          title="Overview"
          description="A plain-English look at how protected this machine is. Everything here comes from the local audit file on this computer — nothing is uploaded."
        />
      )}

      <section aria-label="Quick Protect (3 Simple Steps)" className="min-w-0">
        <div className="min-w-0">
          <h2 className={SECTION_HEADING_CLASS}>Quick Protect</h2>
          <p className={SECTION_COPY_CLASS}>
            Pick your project folder, click one button, then read the result. No coding knowledge
            needed.
          </p>
        </div>

        <div className="mt-4 min-w-0">
          <ProjectLauncher />
        </div>

        <div className="mt-4 flex min-w-0 flex-col gap-2 rounded-lg border border-subtle bg-elevated px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="min-w-0 text-sm leading-relaxed text-secondary">
            Automatic terminal protection is{" "}
            <span style={toneTextStyle(guard.installed ? "pass" : "warn")} className="font-medium">
              {guard.installed ? "on" : "off"}
            </span>{" "}
            — it blocks risky <code className="font-mono">npm install</code> commands in Git Bash and
            PowerShell.
          </p>
          <Link
            href="/status"
            className="shrink-0 text-sm text-accent hover:underline"
          >
            Open Project Status →
          </Link>
        </div>
      </section>

      <section
        aria-label="Your Safety Summary"
        className="flex min-w-0 flex-col gap-4 border-t border-strong pt-8"
      >
        <div className="min-w-0">
          <h2 className={SECTION_HEADING_CLASS}>Your Safety Summary</h2>
          <p className={SECTION_COPY_CLASS}>
            Four numbers, in everyday words. Each one counts something SlopGuard actually did on
            this machine.
          </p>
        </div>

        <Metrics>
          <Metrics.Item
            label="Risky Packages Blocked"
            value={view.blockedPackages}
            hint="Fake, lookalike or unsafe packages stopped before install."
            tone={view.blockedPackages > 0 ? "block" : "pass"}
          />
          <Metrics.Item
            label="Leaked Passwords Stopped"
            value={view.blockedCommits}
            hint="Commits held back because they contained a password or API key."
            tone={view.blockedCommits > 0 ? "block" : "pass"}
          />
          <Metrics.Item
            label="Self-Test Accuracy"
            value={view.passRateLabel}
            hint="How many attack drills the last self-test caught."
            tone="info"
          />
          <Metrics.Item
            label="Total Checks Saved"
            value={view.totalRecords}
            hint="Package and password checks stored on this machine."
          />
        </Metrics>

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title="Recent Activity" description="The newest checks, in plain English.">
            {view.hasActivity ? (
              <ul className="flex min-w-0 flex-col gap-3 text-sm text-secondary">
                {view.latestSupplyChain.map((scan) => (
                  <li key={scan.id} className="flex min-w-0 items-baseline justify-between gap-3">
                    <span className="min-w-0 break-all font-mono text-primary">
                      {scan.packageName}
                    </span>
                    <span
                      style={toneTextStyle(SEVERITY_TONE[scan.severity])}
                      className="shrink-0 text-xs"
                    >
                      {SEVERITY_WORD[scan.severity]}
                    </span>
                  </li>
                ))}
                {view.latestSecretScans.map((scan) => (
                  <li key={scan.id} className="flex min-w-0 items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words text-primary">
                      {scan.findings.length === 0
                        ? "Saved files checked — nothing leaked"
                        : `${scan.findings.length} leaked password${scan.findings.length === 1 ? "" : "s"} stopped`}
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {scan.stagedFileCount} file{scan.stagedFileCount === 1 ? "" : "s"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="Nothing checked yet."
                body="That is an honest starting point. Run Protect My Project above and the results appear here immediately."
              />
            )}
          </Panel>

          <Panel title="Where to go next" description="Each tab answers one question.">
            <ul className="flex min-w-0 flex-col gap-3">
              {NEXT_STEPS.map((step) => (
                <li key={step.href} className="min-w-0">
                  <Link href={step.href} className="text-sm text-accent hover:underline">
                    {step.label}
                  </Link>
                  <p className="mt-0.5 text-xs leading-relaxed text-secondary">{step.body}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </section>
    </div>
  );
}

/** `/supply-chain` — every scored package with a plain-English verdict. */
export function SupplyChainInspector({ store }: { store: AuditStore }) {
  const rows = buildSupplyChainRows(store);
  const blocked = rows.filter((row) => row.blocked).length;
  const caution = rows.filter(
    (row) => !row.blocked && (row.severity === "MEDIUM" || row.severity === "HIGH"),
  ).length;
  const safe = rows.filter((row) => row.severity === "LOW").length;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="App Packages"
        description="Every add-on and package SlopGuard has checked for fake names, typosquatting, or hidden install scripts."
      />

      <Metrics>
        <Metrics.Item label="Packages checked" value={rows.length} hint="Records kept on this machine." />
        <Metrics.Item
          label="Blocked"
          value={blocked}
          hint="Too risky to install."
          tone={blocked > 0 ? "block" : "pass"}
        />
        <Metrics.Item
          label="Needs caution"
          value={caution}
          hint="Real, but worth a second look."
          tone={caution > 0 ? "warn" : "neutral"}
        />
        <Metrics.Item label="Safe to use" value={safe} hint="No risk signals found." tone="pass" />
      </Metrics>

      <Panel title="Checked packages" description="Newest check first. Risk runs from 0 (safe) to 100 (blocked).">
        {rows.length === 0 ? (
          <EmptyState
            title="No packages checked yet."
            body={
              <>
                Run <code className="font-mono text-accent">npx slopguard audit</code> in a project,
                or use Protect My Project on Overview.
              </>
            }
          />
        ) : (
          <DataTable.Root label="Checked packages">
            <DataTable.Head
              columns={["Package", "Version", "Risk Score", "Status", "Typosquat", "Details"]}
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
                    <Badge tone={SEVERITY_TONE[row.severity]}>{SEVERITY_WORD[row.severity]}</Badge>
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
      </Panel>
    </div>
  );
}

/** `/secrets` — redacted findings only, each rule explained in everyday words. */
export function SecretGatekeeperLog({ store }: { store: AuditStore }) {
  const rows = buildSecretFindingRows(store);
  const blockedCommits = store.secretScans.filter((scan) => scan.blocked).length;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Passwords & Secrets"
        description="Checks your saved files and staged Git changes so passwords, API keys, and .env files never leak to GitHub."
      />

      <Metrics>
        <Metrics.Item
          label="Staged checks run"
          value={store.secretScans.length}
          hint="Times your saved changes were inspected."
        />
        <Metrics.Item
          label="Leaky commits stopped"
          value={blockedCommits}
          hint="Commits held back because they carried a secret."
          tone={blockedCommits > 0 ? "block" : "pass"}
        />
        <Metrics.Item label="Secrets caught" value={rows.length} hint="Every match shown masked." />
      </Metrics>

      <Panel title="What was caught" description="Only the first and last four characters are ever shown.">
        {rows.length === 0 ? (
          <EmptyState
            title="No leaked passwords found."
            body={
              <>
                Stage a change and run{" "}
                <code className="font-mono text-accent">npx slopguard scan-staged</code> to check it.
              </>
            }
          />
        ) : (
          <DataTable.Root label="Redacted secret findings">
            <DataTable.Head
              columns={["Rule", "What it finds", "File", "Line", "Preview", "Entropy"]}
            />
            <DataTable.Body>
              {rows.map((row) => (
                <DataTable.Row key={row.key}>
                  <DataTable.Cell mono className="whitespace-nowrap text-xs text-block">
                    {row.ruleId}
                  </DataTable.Cell>
                  <DataTable.Cell className="text-xs text-primary">
                    {SECRET_RULE_WORD[row.ruleId] ?? row.ruleName}
                  </DataTable.Cell>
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
      </Panel>
    </div>
  );
}

/** `/benchmark` — the self-test plus its result breakdown. */
export function BenchmarkDashboard({ store }: { store: AuditStore }) {
  const view = buildBenchmarkView(store);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Self-Test"
        description="Runs 60 realistic attack drills offline to verify SlopGuard still catches fake packages, malicious install scripts, and leaked passwords."
      />

      <Metrics>
        <Metrics.Item
          label="Self-Test Accuracy"
          value={view.passRateLabel}
          hint="Drills the last self-test caught correctly."
          tone="info"
        />
        <Metrics.Item label="Attack Drills" value={view.fixtureCount} hint="Cases in the last run." />
        <Metrics.Item
          label="Attacks Missed"
          value={view.falseNegatives}
          hint="Attacks that slipped through."
          tone={view.falseNegatives > 0 ? "block" : "pass"}
        />
        <Metrics.Item
          label="Speed (p95)"
          value={view.p95Label}
          hint="How fast a single check answers."
          tone="info"
        />
        <Metrics.Item label="Runs Saved" value={view.runCount} hint="Most recent 20 are kept." />
      </Metrics>

      <Panel
        title="Repeatable results"
        description="Two self-tests in a row must produce the same fingerprints. Speed is measured separately."
      >
        {view.latest === null ? (
          <p className="text-sm leading-relaxed text-secondary">
            No self-test has run yet. Start one below and the fingerprints appear here.
          </p>
        ) : (
          <dl className="grid min-w-0 grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-xs uppercase tracking-wider text-muted">Drill set fingerprint</dt>
              <dd className="mt-1 break-all font-mono text-xs text-primary">{view.corpusDigest}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs uppercase tracking-wider text-muted">Verdict fingerprint</dt>
              <dd className="mt-1 break-all font-mono text-xs text-primary">{view.verdictDigest}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs uppercase tracking-wider text-muted">Samples measured</dt>
              <dd className="mt-1 font-mono text-xs tabular-nums text-secondary">
                {view.sampleCount}
              </dd>
            </div>
          </dl>
        )}
      </Panel>

      <Panel
        title="Attack categories"
        description="10 drills per category, each calling the real detector."
      >
        {view.categoryBreakdown.length === 0 ? (
          <p className="text-sm leading-relaxed text-secondary">
            No breakdown yet. Every category appears after a self-test.
          </p>
        ) : (
          <DataTable.Root label="Self-test category breakdown">
            <DataTable.Head
              columns={["Category", "Drills", "Caught", "Missed", "Accuracy"]}
            />
            <DataTable.Body>
              {view.categoryBreakdown.map((entry) => (
                <DataTable.Row key={entry.category}>
                  <DataTable.Cell className="text-primary">
                    <span className="block">{CATEGORY_WORD[entry.category]}</span>
                    <span className="block font-mono text-xs text-muted">{entry.category}</span>
                  </DataTable.Cell>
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
      </Panel>

      <BenchmarkRunner initialSummary={view.latest} />
    </div>
  );
}
