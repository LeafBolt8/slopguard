/**
 * SARIF 2.1.0 export.
 *
 * Pure and total: any finding list produces a valid log, the rule table is
 * sorted by id so two runs of the same findings are byte-identical, and the
 * result message is the plain-English summary rather than a raw rule dump.
 */

import type { Finding, FindingSeverity, GuardModuleId } from "@/lib/core/contracts";

export const SARIF_VERSION = "2.1.0";
export const SARIF_SCHEMA_URL = "https://json.schemastore.org/sarif-2.1.0.json";
export const SARIF_TOOL_NAME = "WonderGuard";
export const DEFAULT_TOOL_VERSION = "0.1.0";

export type SarifLevel = "error" | "warning" | "note";

export interface SarifRule {
  readonly id: string;
  readonly name: string;
  readonly shortDescription: { readonly text: string };
  readonly defaultConfiguration: { readonly level: SarifLevel };
}

export interface SarifRegion {
  readonly startLine: number;
}

export interface SarifArtifactLocation {
  readonly uri: string;
}

export interface SarifPhysicalLocation {
  readonly artifactLocation: SarifArtifactLocation;
  readonly region?: SarifRegion;
}

export interface SarifLocation {
  readonly physicalLocation: SarifPhysicalLocation;
}

export interface SarifResult {
  readonly ruleId: string;
  readonly ruleIndex: number;
  readonly level: SarifLevel;
  readonly message: { readonly text: string };
  readonly locations?: readonly SarifLocation[];
  readonly partialFingerprints: Readonly<Record<string, string>>;
  readonly properties: {
    readonly module: GuardModuleId;
    readonly severity: FindingSeverity;
    readonly blocked: boolean;
  };
}

export interface SarifRun {
  readonly tool: {
    readonly driver: {
      readonly name: string;
      readonly version: string;
      readonly informationUri: string;
      readonly rules: readonly SarifRule[];
    };
  };
  readonly results: readonly SarifResult[];
}

export interface SarifLog {
  readonly $schema: string;
  readonly version: string;
  readonly runs: readonly SarifRun[];
}

export const SARIF_FINGERPRINT_KEY = "wonderGuardFindingId/v1";

const LEVEL_BY_SEVERITY: Readonly<Record<FindingSeverity, SarifLevel>> = Object.freeze({
  critical: "error",
  high: "error",
  medium: "warning",
  low: "note",
  info: "note",
});

function levelFor(severity: FindingSeverity): SarifLevel {
  return LEVEL_BY_SEVERITY[severity];
}

function locationFor(finding: Finding): readonly SarifLocation[] | undefined {
  const location = finding.location;

  if (location === null) {
    return undefined;
  }

  const region =
    typeof location.line === "number" && location.line > 0
      ? { startLine: location.line }
      : undefined;

  if (typeof location.file === "string" && location.file.length > 0) {
    return [
      {
        physicalLocation: {
          artifactLocation: { uri: location.file },
          ...(region === undefined ? {} : { region }),
        },
      },
    ];
  }

  if (typeof location.url === "string" && location.url.length > 0) {
    return [{ physicalLocation: { artifactLocation: { uri: location.url } } }];
  }

  return undefined;
}

/** One rule per rule id, sorted by id, so the table never depends on input order. */
function buildRules(findings: readonly Finding[]): readonly SarifRule[] {
  const byId = new Map<string, SarifRule>();

  for (const finding of findings) {
    if (byId.has(finding.ruleId)) {
      continue;
    }

    byId.set(
      finding.ruleId,
      Object.freeze({
        id: finding.ruleId,
        name: finding.ruleName,
        shortDescription: { text: finding.summary },
        defaultConfiguration: { level: levelFor(finding.severity) },
      }),
    );
  }

  return [...byId.values()].sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
}

/**
 * Map findings to a deterministic SARIF 2.1.0 log.
 *
 * Results keep the caller's order (a scan's own ordering is meaningful);
 * only the rule table is sorted, so the same findings always serialize the same.
 */
export function findingsToSarif(findings: readonly Finding[], toolVersion: string = DEFAULT_TOOL_VERSION): SarifLog {
  const rules = buildRules(findings);
  const ruleIndexById = new Map(rules.map((rule, index) => [rule.id, index]));

  const results: readonly SarifResult[] = findings.map((finding) => {
    const locations = locationFor(finding);

    return Object.freeze({
      ruleId: finding.ruleId,
      ruleIndex: ruleIndexById.get(finding.ruleId) ?? 0,
      level: levelFor(finding.severity),
      message: { text: finding.summary },
      ...(locations === undefined ? {} : { locations }),
      partialFingerprints: { [SARIF_FINGERPRINT_KEY]: finding.id },
      properties: {
        module: finding.module,
        severity: finding.severity,
        blocked: finding.blocked,
      },
    });
  });

  return Object.freeze({
    $schema: SARIF_SCHEMA_URL,
    version: SARIF_VERSION,
    runs: [
      Object.freeze({
        tool: {
          driver: {
            name: SARIF_TOOL_NAME,
            version: toolVersion,
            informationUri: "https://github.com/LeafBolt8/slopguard",
            rules,
          },
        },
        results,
      }),
    ],
  });
}
