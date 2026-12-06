import { describe, expect, it } from "vitest";

import {
  ALL_GUARD_MODULES,
  MODULE_OPERATIONAL_STATES,
  MODULE_PLAIN_METADATA,
  MODULE_STATE_LABELS,
  type Finding,
  type GuardModuleId,
  type ModuleOperationalState,
} from "@/lib/core/contracts";
import { SARIF_SCHEMA_URL, SARIF_VERSION, findingsToSarif } from "@/lib/core/sarif";

function makeFinding(overrides: Partial<Finding> = {}): Finding {
  return {
    id: "finding-1",
    module: "slop",
    ruleId: "WG-SLOP-001",
    ruleName: "Unknown package",
    severity: "high",
    title: "This package name does not exist",
    summary: "Nobody has published this package, so anything using the name is a stranger.",
    recommendedAction: "Remove it from your list and check the name again.",
    technicalDetails: {
      detail: "registry responded 404 for date-fns-utils",
      evidence: { registryPath: "/date-fns-utils", status: 404 },
    },
    subject: "date-fns-utils",
    blocked: true,
    discoveredAt: "2026-12-06T09:00:00.000Z",
    location: null,
    ...overrides,
  };
}

describe("Guard module contracts", () => {
  it("lists the five modules in product order", () => {
    expect(ALL_GUARD_MODULES).toEqual(["slop", "clip", "host", "mail", "drop"]);
  });

  it("maps every operational state to exactly one plain-English label", () => {
    expect(MODULE_OPERATIONAL_STATES).toEqual([
      "watching_live",
      "ready_to_check",
      "action_needed",
      "needs_setup",
      "not_checked_yet",
    ]);

    const labels: Record<ModuleOperationalState, string> = {
      watching_live: "Watching Live",
      ready_to_check: "Ready to Check",
      action_needed: "Action Needed",
      needs_setup: "Needs Quick Setup",
      not_checked_yet: "Not Checked Yet",
    };

    expect(MODULE_STATE_LABELS).toEqual(labels);
  });

  it("never uses the forbidden word Protected as a status badge", () => {
    for (const state of MODULE_OPERATIONAL_STATES) {
      expect(MODULE_STATE_LABELS[state]).not.toMatch(/protected/i);
    }
  });

  it("publishes a frozen label map so a module cannot invent a sixth word", () => {
    expect(Object.isFrozen(MODULE_STATE_LABELS)).toBe(true);
  });

  it("gives every module a plain title, a one-sentence description and a category", () => {
    expect(Object.keys(MODULE_PLAIN_METADATA).sort()).toEqual([...ALL_GUARD_MODULES].sort());

    for (const moduleId of ALL_GUARD_MODULES) {
      const metadata = MODULE_PLAIN_METADATA[moduleId];

      expect(metadata.title.trim().length).toBeGreaterThan(0);
      expect(metadata.description.trim().length).toBeGreaterThan(0);
      expect(metadata.description.trim().endsWith(".")).toBe(true);
      expect(metadata.description).not.toContain(". ");
      expect(metadata.category.trim().length).toBeGreaterThan(0);
    }
  });

  it("keeps primary metadata free of security jargon", () => {
    const jargon =
      /\b(hash|signature|cve|sarif|mft|authenticode|motw|dns|tls|entropy|api|yara|ioc|heuristic)\b/i;

    for (const moduleId of ALL_GUARD_MODULES) {
      const metadata = MODULE_PLAIN_METADATA[moduleId];

      expect(metadata.title).not.toMatch(jargon);
      expect(metadata.description).not.toMatch(jargon);
    }
  });

  it("carries plain guidance beside technical evidence on every finding", () => {
    const finding = makeFinding();

    expect(finding.summary.length).toBeGreaterThan(0);
    expect(finding.recommendedAction.length).toBeGreaterThan(0);
    expect(finding.technicalDetails.detail).toContain("404");
    expect(finding.technicalDetails.evidence["status"]).toBe(404);
  });

  it("types each module id only from the locked union", () => {
    const modules: GuardModuleId[] = [...ALL_GUARD_MODULES];

    expect(modules).toHaveLength(5);
  });
});

describe("findingsToSarif", () => {
  it("emits SARIF 2.1.0 with the canonical schema and one run", () => {
    const sarif = findingsToSarif([makeFinding()], "8a.0.0");

    expect(sarif.version).toBe(SARIF_VERSION);
    expect(SARIF_VERSION).toBe("2.1.0");
    expect(sarif.$schema).toBe(SARIF_SCHEMA_URL);
    expect(sarif.runs).toHaveLength(1);
    expect(sarif.runs[0]?.tool.driver.name).toBe("WonderGuard");
    expect(sarif.runs[0]?.tool.driver.version).toBe("8a.0.0");
  });

  it("maps severity to a SARIF level", () => {
    const findings = [
      makeFinding({ id: "a", ruleId: "WG-A", severity: "critical" }),
      makeFinding({ id: "b", ruleId: "WG-B", severity: "high" }),
      makeFinding({ id: "c", ruleId: "WG-C", severity: "medium" }),
      makeFinding({ id: "d", ruleId: "WG-D", severity: "low" }),
      makeFinding({ id: "e", ruleId: "WG-E", severity: "info" }),
    ];

    const results = findingsToSarif(findings).runs[0]?.results ?? [];
    const levelOf = (ruleId: string): string | undefined =>
      results.find((result) => result.ruleId === ruleId)?.level;

    expect(levelOf("WG-A")).toBe("error");
    expect(levelOf("WG-B")).toBe("error");
    expect(levelOf("WG-C")).toBe("warning");
    expect(levelOf("WG-D")).toBe("note");
    expect(levelOf("WG-E")).toBe("note");
  });

  it("deduplicates rules and sorts them by rule id", () => {
    const findings = [
      makeFinding({ id: "1", ruleId: "WG-Z", ruleName: "Zed" }),
      makeFinding({ id: "2", ruleId: "WG-A", ruleName: "Ay" }),
      makeFinding({ id: "3", ruleId: "WG-Z", ruleName: "Zed" }),
    ];

    const rules = findingsToSarif(findings).runs[0]?.tool.driver.rules ?? [];

    expect(rules.map((rule) => rule.id)).toEqual(["WG-A", "WG-Z"]);
    expect(rules).toHaveLength(2);
    expect(findingsToSarif(findings).runs[0]?.results).toHaveLength(3);
  });

  it("uses the plain summary as the result message", () => {
    const finding = makeFinding();
    const result = findingsToSarif([finding]).runs[0]?.results[0];

    expect(result?.message.text).toBe(finding.summary);
    expect(result?.ruleId).toBe(finding.ruleId);
    expect(result?.level).toBe("error");
  });

  it("emits a physical location only when file evidence exists", () => {
    const withFile = makeFinding({
      id: "file",
      location: { file: "src/app/page.tsx", line: 12 },
    });
    const withoutLocation = makeFinding({ id: "none", ruleId: "WG-B", location: null });
    const withUrl = makeFinding({
      id: "url",
      ruleId: "WG-C",
      location: { url: "https://example.test/login" },
    });

    const results = findingsToSarif([withFile, withoutLocation, withUrl]).runs[0]?.results ?? [];
    const byId = (id: string) => results.find((result) => result.partialFingerprints["wonderGuardFindingId/v1"] === id);

    expect(byId("file")?.locations?.[0]?.physicalLocation?.artifactLocation.uri).toBe(
      "src/app/page.tsx",
    );
    expect(byId("file")?.locations?.[0]?.physicalLocation?.region?.startLine).toBe(12);
    expect(byId("none")?.locations).toBeUndefined();
    expect(byId("url")?.locations?.[0]?.physicalLocation?.artifactLocation.uri).toBe(
      "https://example.test/login",
    );
  });

  it("is byte-identical across runs for the same findings", () => {
    const findings = [makeFinding({ id: "x" }), makeFinding({ id: "y", ruleId: "WG-2" })];

    const first = JSON.stringify(findingsToSarif(findings, "1.0.0"));
    const second = JSON.stringify(findingsToSarif(findings, "1.0.0"));

    expect(second).toBe(first);
  });

  it("accepts an empty finding list and still emits a valid log", () => {
    const sarif = findingsToSarif([]);

    expect(sarif.runs[0]?.results).toEqual([]);
    expect(sarif.runs[0]?.tool.driver.rules).toEqual([]);
  });
});
