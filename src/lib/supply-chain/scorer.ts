/**
 * Supply-chain scoring.
 *
 * Signals are independent and additive; the total is clamped to `[0, 100]` and
 * mapped onto the severity bands in `RISK_THRESHOLDS`. Nothing here reads the
 * clock without an injectable `now`, so `--offline` runs can be replayed to the
 * byte.
 */

import {
  LOW_DOWNLOAD_THRESHOLD,
  MS_PER_DAY,
  NEW_PACKAGE_AGE_DAYS,
  RISK_SCORE_MAX,
  RISK_SCORE_MIN,
  RISK_THRESHOLDS,
  SUPPLY_CHAIN_WEIGHTS,
  TOP_NPM_CORPUS,
} from "@/lib/constants/security";
import type { RegistryPackageMetadata, RiskSeverity, SupplyChainSignal } from "@/types/slopguard";

import { analyzeLifecycleScripts, type LifecycleAnalysis } from "./lifecycle-analyzer";
import { findTyposquatMatch } from "./levenshtein";

export interface SupplyChainScoringOptions {
  /** Reference instant for package age. Defaults to the wall clock. */
  now?: Date;
  /** Corpus to compare against. Defaults to `TOP_NPM_CORPUS`. */
  corpus?: readonly string[];
}

export interface SupplyChainScoreResult {
  score: number;
  severity: RiskSeverity;
  blocked: boolean;
  signals: SupplyChainSignal[];
  lifecycle: LifecycleAnalysis;
  typosquatTarget: string | null;
  levenshteinDistance: number | null;
}

export function clampRiskScore(score: number): number {
  if (!Number.isFinite(score)) {
    return RISK_SCORE_MIN;
  }

  return Math.min(RISK_SCORE_MAX, Math.max(RISK_SCORE_MIN, Math.trunc(score)));
}

export function severityForScore(score: number): RiskSeverity {
  if (score >= RISK_THRESHOLDS.CRITICAL_MIN) {
    return "CRITICAL";
  }

  if (score > RISK_THRESHOLDS.MEDIUM_MAX) {
    return "HIGH";
  }

  if (score > RISK_THRESHOLDS.LOW_MAX) {
    return "MEDIUM";
  }

  return "LOW";
}

/**
 * Whole days since publication, or `null` when the registry did not say.
 * A future-dated publication counts as zero days old — that is a red flag, not
 * a reason to skip the signal.
 */
function packageAgeDays(createdAt: string | null, now: Date): number | null {
  if (createdAt === null) {
    return null;
  }

  const published = Date.parse(createdAt);

  if (Number.isNaN(published)) {
    return null;
  }

  const elapsed = now.getTime() - published;

  if (!Number.isFinite(elapsed)) {
    return null;
  }

  return elapsed < 0 ? 0 : Math.floor(elapsed / MS_PER_DAY);
}

/**
 * Score one package.
 *
 * A non-existent package is reported alone at weight 95: there is no metadata
 * to judge, and the signal is already decisive.
 */
export function scorePackageSupplyChain(
  metadata: RegistryPackageMetadata,
  options: SupplyChainScoringOptions = {},
): SupplyChainScoreResult {
  const now = options.now ?? new Date();
  const corpus = options.corpus ?? TOP_NPM_CORPUS;
  const lifecycle = analyzeLifecycleScripts(metadata.lifecycleScripts);
  const signals: SupplyChainSignal[] = [];

  if (!metadata.exists) {
    signals.push({
      code: "NON_EXISTENT_PACKAGE",
      weight: SUPPLY_CHAIN_WEIGHTS.NON_EXISTENT_PACKAGE,
      detail: "the registry has no record of this package",
    });

    const absentScore = clampRiskScore(SUPPLY_CHAIN_WEIGHTS.NON_EXISTENT_PACKAGE);

    return {
      score: absentScore,
      severity: severityForScore(absentScore),
      blocked: absentScore >= RISK_THRESHOLDS.BLOCK_MIN,
      signals,
      lifecycle,
      typosquatTarget: null,
      levenshteinDistance: null,
    };
  }

  const typosquat = findTyposquatMatch(metadata.name, corpus);

  if (typosquat !== null) {
    signals.push({
      code: "TYPOSQUAT_PROXIMITY",
      weight: SUPPLY_CHAIN_WEIGHTS.TYPOSQUAT_PROXIMITY,
      detail: `edit distance ${typosquat.distance} from ${typosquat.target}`,
    });
  }

  if (lifecycle.dangerous) {
    const locations = lifecycle.findings
      .map((finding) => `${finding.scriptName}:${finding.line} matched ${finding.pattern}`)
      .join("; ");

    signals.push({
      code: "DANGEROUS_LIFECYCLE_SCRIPT",
      weight: SUPPLY_CHAIN_WEIGHTS.DANGEROUS_LIFECYCLE_SCRIPT,
      detail: locations,
    });
  }

  const ageDays = packageAgeDays(metadata.createdAt, now);

  if (ageDays !== null && ageDays < NEW_PACKAGE_AGE_DAYS) {
    signals.push({
      code: "NEW_PACKAGE_AGE",
      weight: SUPPLY_CHAIN_WEIGHTS.NEW_PACKAGE_AGE,
      detail: `published ${ageDays} day(s) before the scan`,
    });
  }

  if (metadata.weeklyDownloads !== null && metadata.weeklyDownloads < LOW_DOWNLOAD_THRESHOLD) {
    signals.push({
      code: "LOW_WEEKLY_DOWNLOADS",
      weight: SUPPLY_CHAIN_WEIGHTS.LOW_WEEKLY_DOWNLOADS,
      detail: `${metadata.weeklyDownloads} weekly download(s)`,
    });
  }

  if (metadata.maintainerCount <= 1) {
    signals.push({
      code: "SINGLE_MAINTAINER",
      weight: SUPPLY_CHAIN_WEIGHTS.SINGLE_MAINTAINER,
      detail: `${metadata.maintainerCount} maintainer(s) on record`,
    });
  }

  if (!metadata.hasRepository) {
    signals.push({
      code: "MISSING_REPOSITORY",
      weight: SUPPLY_CHAIN_WEIGHTS.MISSING_REPOSITORY,
      detail: "the published manifest declares no repository",
    });
  }

  const score = clampRiskScore(signals.reduce((total, signal) => total + signal.weight, 0));

  return {
    score,
    severity: severityForScore(score),
    blocked: score >= RISK_THRESHOLDS.BLOCK_MIN,
    signals,
    lifecycle,
    typosquatTarget: typosquat === null ? null : typosquat.target,
    levenshteinDistance: typosquat === null ? null : typosquat.distance,
  };
}
