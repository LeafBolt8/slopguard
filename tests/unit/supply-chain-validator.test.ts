import { describe, expect, it } from "vitest";

import {
  MAX_PACKAGE_NAME_LENGTH,
  NPM_REGISTRY_ORIGIN,
  TOP_NPM_CORPUS,
} from "@/lib/constants/security";
import {
  computeLevenshteinDistance,
  findTyposquatMatch,
  stripScope,
} from "@/lib/supply-chain/levenshtein";
import {
  buildRegistryPackageUrl,
  InvalidPackageNameError,
  validatePackageName,
} from "@/lib/supply-chain/package-validator";

describe("validatePackageName", () => {
  it("accepts plain, scoped, and maximum-length names", () => {
    const atLimit = "a".repeat(MAX_PACKAGE_NAME_LENGTH);

    expect(validatePackageName("react")).toEqual({
      valid: true,
      packageName: "react",
      scope: null,
    });
    expect(validatePackageName("@slopguard/core")).toEqual({
      valid: true,
      packageName: "@slopguard/core",
      scope: "slopguard",
    });
    expect(validatePackageName("left-pad").valid).toBe(true);
    expect(validatePackageName("node.js").valid).toBe(true);
    expect(validatePackageName(atLimit).valid).toBe(true);
    expect(validatePackageName("x")).toEqual({ valid: true, packageName: "x", scope: null });
  });

  it("rejects empty, non-string, oversize and uppercase input", () => {
    expect(validatePackageName("").valid).toBe(false);
    expect(validatePackageName(undefined).valid).toBe(false);
    expect(validatePackageName(42).valid).toBe(false);
    expect(validatePackageName("a".repeat(MAX_PACKAGE_NAME_LENGTH + 1)).valid).toBe(false);
    expect(validatePackageName("React").valid).toBe(false);
    expect(validatePackageName("@Scope/pkg").valid).toBe(false);
  });

  it("rejects leading dots and underscores in either segment", () => {
    expect(validatePackageName(".hidden").valid).toBe(false);
    expect(validatePackageName("_private").valid).toBe(false);
    expect(validatePackageName("@scope/.bin").valid).toBe(false);
    expect(validatePackageName("@_scope/pkg").valid).toBe(false);
  });

  it("rejects traversal, separators and encoded payloads", () => {
    for (const hostile of [
      "..",
      "a..b",
      "../etc/passwd",
      "@scope/../../etc",
      "a\\b",
      "a%2fb",
      "a%00b",
      "a b",
      "a\tb",
      "a\nb",
      "a\u0000b",
      "a\u00e9b",
    ]) {
      expect(validatePackageName(hostile).valid, hostile).toBe(false);
    }
  });

  it("rejects malformed scopes and extra slashes", () => {
    for (const hostile of ["@scope/", "@scope/sub/pkg", "/react", "@", "@scope", "scope/pkg"]) {
      expect(validatePackageName(hostile).valid, hostile).toBe(false);
    }
  });

  it("returns a reason alongside every rejection", () => {
    const rejection = validatePackageName("React");

    expect(rejection.valid).toBe(false);

    if (!rejection.valid) {
      expect(rejection.reason.length).toBeGreaterThan(0);
    }
  });
});

describe("buildRegistryPackageUrl", () => {
  it("encodes a scoped name into a single path segment", () => {
    expect(buildRegistryPackageUrl("@slopguard/core")).toBe(
      `${NPM_REGISTRY_ORIGIN}/%40slopguard%2Fcore`,
    );
  });

  it("builds a plain name URL on the canonical origin", () => {
    expect(buildRegistryPackageUrl("react")).toBe(`${NPM_REGISTRY_ORIGIN}/react`);
  });

  it("refuses to build a URL for an invalid name", () => {
    expect(() => buildRegistryPackageUrl("../../etc/passwd")).toThrow(InvalidPackageNameError);
    expect(() => buildRegistryPackageUrl("React")).toThrow(InvalidPackageNameError);
    expect(() => buildRegistryPackageUrl("")).toThrow(InvalidPackageNameError);
  });
});

describe("computeLevenshteinDistance", () => {
  it("matches the canonical examples", () => {
    expect(computeLevenshteinDistance("kitten", "sitting")).toBe(3);
    expect(computeLevenshteinDistance("react", "react")).toBe(0);
    expect(computeLevenshteinDistance("", "abc")).toBe(3);
    expect(computeLevenshteinDistance("abc", "")).toBe(3);
    expect(computeLevenshteinDistance("", "")).toBe(0);
  });

  it("reports single insertions, deletions and substitutions as distance 1", () => {
    expect(computeLevenshteinDistance("reactt", "react")).toBe(1);
    expect(computeLevenshteinDistance("reac", "react")).toBe(1);
    expect(computeLevenshteinDistance("reacx", "react")).toBe(1);
  });

  it("reports a transposition as distance 2", () => {
    expect(computeLevenshteinDistance("recat", "react")).toBe(2);
  });

  it("is symmetric", () => {
    expect(computeLevenshteinDistance("lodashy", "lodash")).toBe(
      computeLevenshteinDistance("lodash", "lodashy"),
    );
  });
});

describe("stripScope", () => {
  it("drops a scope and keeps bare names untouched", () => {
    expect(stripScope("@slopguard/core")).toBe("core");
    expect(stripScope("react")).toBe("react");
    expect(stripScope("@scopeless")).toBe("@scopeless");
  });
});

describe("findTyposquatMatch", () => {
  it("never flags an exact corpus member", () => {
    for (const popular of ["react", "lodash", "typescript", "next"]) {
      expect(findTyposquatMatch(popular)).toBeNull();
    }
  });

  it("flags distance 1", () => {
    expect(findTyposquatMatch("reactt")).toEqual({ target: "react", distance: 1 });
    expect(findTyposquatMatch("lodashh")).toEqual({ target: "lodash", distance: 1 });
  });

  it("flags distance 2", () => {
    expect(findTyposquatMatch("recat")).toEqual({ target: "react", distance: 2 });
  });

  it("compares scoped names by their bare segment", () => {
    expect(findTyposquatMatch("@evil/reactt")).toEqual({ target: "react", distance: 1 });
    expect(findTyposquatMatch("@evil/react")).toBeNull();
  });

  it("ignores names that are further than two edits away", () => {
    expect(findTyposquatMatch("totally-unrelated-package")).toBeNull();
    expect(findTyposquatMatch("")).toBeNull();
  });

  it("accepts an injected corpus and is deterministic", () => {
    expect(findTyposquatMatch("slopgard", ["slopguard"])).toEqual({
      target: "slopguard",
      distance: 1,
    });

    const first = findTyposquatMatch("recat");
    const second = findTyposquatMatch("recat");
    const third = findTyposquatMatch("recat");

    expect(second).toEqual(first);
    expect(third).toEqual(first);
  });

  it("ships a corpus of canonical packages", () => {
    expect(TOP_NPM_CORPUS.length).toBeGreaterThan(50);
    expect(TOP_NPM_CORPUS).toContain("react");
  });
});
