import { describe, expect, it } from "vitest";

import { ENTROPY_CONFIG } from "@/lib/constants/security";
import { scanStagedDiffContent } from "@/lib/secrets/diff-parser";
import { calculateShannonEntropy, isDummySecretValue } from "@/lib/secrets/entropy";
import { runStagedSecretScan } from "@/lib/secrets/git-gatekeeper";
import { evaluateSecretRules } from "@/lib/secrets/rules";
import { evaluateStagedFilePath } from "@/lib/secrets/staged-file-policy";
import type { SecretRuleId } from "@/types/slopguard";

const AWS_KEY_ID = "AKIAIOSFODNN7EXAMPL3";
const AWS_SECRET = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY";
const GITHUB_TOKEN = "ghp_9f8e7d6c5b4a39281706f5e4d3c2b1a0987654";
const ANTHROPIC_KEY = "sk-ant-api03-QZ8r2LmN4pXw7YtB6vC1dE5fG0hJ3k";
const DATABASE_URI = "postgres://admin:hunter2pass@db.internal:5432/app";
const STRIPE_KEY = "sk_live_4eC39HqLyjWDarjtT1zdp7dc";
const GCP_KEY = `AIza${"a".repeat(35)}`;
const SLACK_TOKEN = "xoxb-1234567890-abcdefghij";
const JWT =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const HIGH_ENTROPY_PASSWORD = "Zx9Qm2Lp7Rt4Vw8Yb6Nc3Kd5";

function ruleIds(line: string): SecretRuleId[] {
  return evaluateSecretRules(line).map((match) => match.ruleId);
}

describe("evaluateSecretRules — positives", () => {
  it("SG-SEC-001 detects private key blocks", () => {
    for (const header of ["RSA", "EC", "OPENSSH", "DSA", "PGP", "PRIVATE"]) {
      expect(ruleIds(`-----BEGIN ${header} PRIVATE KEY-----`)).toContain("SG-SEC-001");
    }
  });

  it("SG-SEC-002 detects AWS key ids and secret assignments", () => {
    expect(ruleIds(`AWS_ACCESS_KEY_ID=${AWS_KEY_ID}`)).toContain("SG-SEC-002");
    expect(ruleIds(`aws_secret_access_key = ${AWS_SECRET}`)).toContain("SG-SEC-002");
    expect(ruleIds("ASIAIOSFODNN7EXAMPL3")).toContain("SG-SEC-002");
  });

  it("SG-SEC-003 detects GitHub token prefixes", () => {
    for (const token of [GITHUB_TOKEN, "gho_abcdefghijklmnop1234", "github_pat_abcdefghijklmnop1234"]) {
      expect(ruleIds(`token: ${token}`)).toContain("SG-SEC-003");
    }
  });

  it("SG-SEC-004 detects AI provider keys", () => {
    expect(ruleIds(`ANTHROPIC_API_KEY=${ANTHROPIC_KEY}`)).toContain("SG-SEC-004");
    expect(ruleIds(`key=sk-proj-AbCdEfGhIjKlMnOpQrStUv`)).toContain("SG-SEC-004");
  });

  it("SG-SEC-005 detects credentials in database and redis URIs", () => {
    for (const uri of [
      DATABASE_URI,
      "postgresql://user:password123@host/db",
      "mysql://root:toor@127.0.0.1:3306/app",
      "mongodb://user:secret@cluster.example",
      "mongodb+srv://user:secret@cluster.example",
      "redis://default:secret@cache:6379",
      "rediss://default:secret@cache:6380",
    ]) {
      expect(ruleIds(`DATABASE_URL=${uri}`)).toContain("SG-SEC-005");
    }
  });

  it("SG-SEC-006 detects Stripe keys", () => {
    expect(ruleIds(`STRIPE=${STRIPE_KEY}`)).toContain("SG-SEC-006");
    expect(ruleIds("rk_live_4eC39HqLyjWDarjtT1zdp7dc")).toContain("SG-SEC-006");
    expect(ruleIds("whsec_4eC39HqLyjWDarjtT1zdp7dc")).toContain("SG-SEC-006");
  });

  it("SG-SEC-007 detects GCP keys and service-account markers", () => {
    expect(ruleIds(`GOOGLE_API_KEY=${GCP_KEY}`)).toContain("SG-SEC-007");
    expect(ruleIds('  "type": "service_account",')).toContain("SG-SEC-007");
  });

  it("SG-SEC-008 detects Slack tokens", () => {
    for (const token of [SLACK_TOKEN, "xoxp-1234567890-abcdefghij", "xoxs-1234567890-abcdefghij"]) {
      expect(ruleIds(`SLACK=${token}`)).toContain("SG-SEC-008");
    }
  });

  it("SG-SEC-009 detects JWTs", () => {
    expect(ruleIds(`Authorization: Bearer ${JWT}`)).toContain("SG-SEC-009");
  });

  it("SG-SEC-010 detects a high-entropy assignment", () => {
    const matches = evaluateSecretRules(`DB_PASSWORD=${HIGH_ENTROPY_PASSWORD}`);
    const finding = matches.find((match) => match.ruleId === "SG-SEC-010");

    expect(finding).toBeDefined();
    expect(finding?.entropyBits).toBeGreaterThanOrEqual(ENTROPY_CONFIG.ENTROPY_THRESHOLD_BITS);
  });
});

describe("evaluateSecretRules — negatives", () => {
  it("ignores short prefixes and unrelated text", () => {
    const lines = [
      "-----BEGIN PUBLIC KEY-----",
      "AWS_ACCESS_KEY_ID=short",
      "ghp_short",
      "sk-short",
      "postgres://localhost:5432/app",
      "sk_live_short",
      "AIzaShort",
      "xoxb-short",
      "eyJshort.eyJshort.eyJshort",
      "const password = 42;",
      "the quick brown fox jumps over the lazy dog",
    ];

    for (const line of lines) {
      expect(ruleIds(line), line).toEqual([]);
    }
  });

  it("ignores a low-entropy assignment", () => {
    expect(ruleIds(`API_KEY=${"a".repeat(40)}`)).toEqual([]);
  });

  it("ignores an assignment shorter than the entropy minimum length", () => {
    expect(ruleIds("API_KEY=Zx9Qm2Lp")).toEqual([]);
  });

  it("ignores documented dummy shapes", () => {
    for (const value of [
      "changeme",
      "your_api_key_here_placeholder_value",
      "<insert-real-secret-value-here>",
      "${PRODUCTION_API_KEY}",
      "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "example-secret-value-1234567890",
      "dummy-secret-value-1234567890",
      "sample-secret-value-1234567890",
      "test_token-1234567890abcdef",
    ]) {
      expect(ruleIds(`API_KEY=${value}`), value).toEqual([]);
    }
  });
});

describe("entropy helpers", () => {
  it("returns zero for empty and single-symbol strings", () => {
    expect(calculateShannonEntropy("")).toBe(0);
    expect(calculateShannonEntropy("a".repeat(500))).toBeCloseTo(0, 10);
  });

  it("computes the expected value for an even distribution", () => {
    expect(calculateShannonEntropy("abcd".repeat(25))).toBeCloseTo(2, 10);
    expect(calculateShannonEntropy("abcdefgh")).toBeCloseTo(3, 10);
  });

  it("clears the threshold for a realistic random-looking secret", () => {
    expect(calculateShannonEntropy(HIGH_ENTROPY_PASSWORD)).toBeGreaterThanOrEqual(3.8);
    expect(calculateShannonEntropy(ANTHROPIC_KEY)).toBeGreaterThanOrEqual(3.8);
  });

  it("classifies dummy shapes", () => {
    for (const dummy of [
      "changeme",
      "dummy",
      "example",
      "sample",
      "your_key",
      "test_token",
      "xxxx",
      "<key>",
      "${API_KEY}",
      "",
    ]) {
      expect(isDummySecretValue(dummy), dummy).toBe(true);
    }

    expect(isDummySecretValue(HIGH_ENTROPY_PASSWORD)).toBe(false);
  });

  it("does not treat a real secret that merely starts with a dummy marker as dummy", () => {
    const anchored = "changemeZx9Qm2Lp7Rt4Vw8";

    expect(isDummySecretValue(anchored)).toBe(false);
    expect(ruleIds(`DB_PASSWORD=${anchored}`)).toContain("SG-SEC-010");
  });
});

describe("evaluateStagedFilePath", () => {
  it("allows documented template files even though they match a blocked pattern", () => {
    for (const template of [".env.example", ".env.sample", ".env.template", "config/.ENV.EXAMPLE"]) {
      expect(evaluateStagedFilePath(template)).toEqual({
        blocked: false,
        allowedByException: true,
        reason: null,
      });
    }
  });

  it("blocks environment, key and certificate files", () => {
    for (const blocked of [
      ".env",
      ".env.local",
      ".env.production",
      "nested/deep/.env",
      "server.pem",
      "id_rsa",
      "id_ed25519",
      "certs/server.key",
      "identity.p12",
      "bundle.pfx",
      "ID_RSA",
      "Server.PEM",
    ]) {
      const evaluation = evaluateStagedFilePath(blocked);

      expect(evaluation.blocked, blocked).toBe(true);
      expect(evaluation.allowedByException).toBe(false);
      expect(typeof evaluation.reason).toBe("string");
    }
  });

  it("leaves ordinary files alone", () => {
    for (const ordinary of ["README.md", "src/index.ts", "env.ts", ".envrc", "public/key.svg"]) {
      expect(evaluateStagedFilePath(ordinary)).toEqual({
        blocked: false,
        allowedByException: false,
        reason: null,
      });
    }
  });
});

describe("scanStagedDiffContent", () => {
  it("tracks file paths and 1-based line numbers across hunks", () => {
    const diff = [
      "diff --git a/.env b/.env",
      "index 0000000..1111111 100644",
      "--- a/.env",
      "+++ b/.env",
      "@@ -0,0 +1,3 @@",
      "+FIRST=1",
      "+GITHUB_TOKEN=" + GITHUB_TOKEN,
      "+THIRD=3",
    ].join("\n");

    const result = scanStagedDiffContent(diff, [".env"]);

    expect(result.blockedFiles).toEqual([".env"]);
    expect(result.findings.map((finding) => finding.ruleId)).toEqual([
      "SG-SEC-003",
      "SG-SEC-010",
    ]);

    for (const finding of result.findings) {
      expect(finding.file).toBe(".env");
      expect(finding.line).toBe(2);
    }
  });

  it("ignores removed and context lines", () => {
    const diff = [
      "--- a/app.ts",
      "+++ b/app.ts",
      "@@ -4,3 +4,3 @@",
      "-const old = 'ghp_" + "a".repeat(40) + "';",
      "+const clean = 'hello';",
      " context line",
      "-removed",
    ].join("\n");

    expect(scanStagedDiffContent(diff, ["app.ts"]).findings).toEqual([]);
  });

  it("reports a blocked filename even when the diff has no added lines", () => {
    const result = scanStagedDiffContent("", ["certs/server.key"]);

    expect(result.blockedFiles).toEqual(["certs/server.key"]);
    expect(result.findings).toEqual([]);
  });

  it("scans a 200 KB single line in well under 100 ms", () => {
    const payload = `TOKEN=${"A".repeat(200_000)}`;
    const diff = ["--- /dev/null", "+++ b/.env", "@@ -0,0 +1,1 @@", `+${payload}`].join("\n");

    const started = performance.now();
    const result = scanStagedDiffContent(diff, [".env"]);
    const elapsed = performance.now() - started;

    expect(result.truncatedLines).toBeGreaterThanOrEqual(1);
    expect(elapsed).toBeLessThan(100);
  });
});

describe("redaction invariant", () => {
  it("never serializes raw secret material into the scan record", () => {
    const diff = [
      "--- /dev/null",
      "+++ b/.env",
      "@@ -0,0 +1,6 @@",
      `+AWS_SECRET_ACCESS_KEY=${AWS_SECRET}`,
      `+GITHUB_TOKEN=${GITHUB_TOKEN}`,
      `+ANTHROPIC_API_KEY=${ANTHROPIC_KEY}`,
      `+DATABASE_URL=${DATABASE_URI}`,
      `+STRIPE_SECRET=${STRIPE_KEY}`,
      `+DB_PASSWORD=${HIGH_ENTROPY_PASSWORD}`,
    ].join("\n");

    const outcome = runStagedSecretScan({
      repoRoot: process.cwd(),
      gitRunner: (args) => {
        if (args.includes("--is-inside-work-tree")) {
          return "true\n";
        }

        return args.includes("--name-only") ? ".env\n" : diff;
      },
      persist: false,
    });

    const serialized = JSON.stringify(outcome.record);

    expect(outcome.record.findings.length).toBeGreaterThanOrEqual(6);
    expect(outcome.exitCode).toBe(1);

    for (const raw of [
      AWS_SECRET,
      GITHUB_TOKEN,
      ANTHROPIC_KEY,
      DATABASE_URI,
      STRIPE_KEY,
      HIGH_ENTROPY_PASSWORD,
    ]) {
      expect(serialized).not.toContain(raw);
    }

    for (const finding of outcome.record.findings) {
      expect(finding.preview.includes("...") || finding.preview === "********").toBe(true);
    }
  });
});
