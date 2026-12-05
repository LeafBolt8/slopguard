/**
 * Pure formatting helpers shared by server views and the client status panel.
 *
 * Kept free of `node:` imports on purpose: the Project Status tab is a client
 * component, so anything it imports must be safe for the browser bundle.
 */

import type { ProjectScanSummary } from "@/types/slopguard";

const SCAN_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Deterministic across server and browser, so hydration never mismatches. */
export function formatProjectScanTime(timestamp: string): string {
  const parsed = Date.parse(timestamp);

  if (!Number.isFinite(parsed)) {
    return timestamp;
  }

  return `${SCAN_TIME_FORMATTER.format(parsed)} UTC`;
}

/** One plain-English line summarising the last recorded scan. */
export function describeProjectScan(summary: ProjectScanSummary): string {
  const packages = `${summary.totalPackages} package${summary.totalPackages === 1 ? "" : "s"} checked`;
  const blocked =
    summary.blockedPackages === 0 ? "none blocked" : `${summary.blockedPackages} blocked`;
  const secrets =
    summary.secretFindings === 0
      ? "no leaked passwords"
      : `${summary.secretFindings} leaked password${summary.secretFindings === 1 ? "" : "s"} caught`;

  return `${packages} · ${blocked} · highest risk ${summary.highestScore} · ${secrets}`;
}
