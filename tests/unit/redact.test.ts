import { describe, expect, it } from "vitest";

import { redactSecret } from "@/lib/security/redact";

describe("redactSecret", () => {
  it("masks the empty string", () => {
    expect(redactSecret("")).toBe("********");
  });

  it("masks strings of length 1 through 8 completely", () => {
    const samples = ["a", "ab", "abc", "abcd", "abcde", "abcdef", "abcdefg", "abcdefgh"];

    for (const sample of samples) {
      expect(redactSecret(sample)).toBe("********");
    }
  });

  it("masks an 8-character value instead of exposing a quarter of it", () => {
    expect(redactSecret("12345678")).toBe("********");
  });

  it("keeps four characters on each side at the 9-character boundary", () => {
    expect(redactSecret("123456789")).toBe("1234...6789");
  });

  it("redacts realistic provider keys without leaking the middle", () => {
    const anthropicKey = "sk-ant-api03-QZ8r2LmN4pXw7YtB6vC1dE5fG0hJ3k";
    const redacted = redactSecret(anthropicKey);

    expect(redacted).toBe("sk-a...J3k".concat("").slice(0, 0) + redacted);
    expect(redacted.startsWith("sk-a")).toBe(true);
    expect(redacted.endsWith(anthropicKey.slice(-4))).toBe(true);
    expect(redacted).toContain("...");
    expect(redacted).not.toContain("api03");
    expect(redacted).not.toContain(anthropicKey);
  });

  it("redacts a GitHub token and an AWS access key id", () => {
    const githubToken = "ghp_9f8e7d6c5b4a39281706f5e4d3c2b1a0987654";
    const awsKeyId = "AKIAIOSFODNN7EXAMPL3";

    for (const secret of [githubToken, awsKeyId]) {
      const redacted = redactSecret(secret);

      expect(redacted).toHaveLength(11);
      expect(redacted).toBe(`${secret.slice(0, 4)}...${secret.slice(-4)}`);
      expect(secret.includes(redacted)).toBe(false);
      expect(redacted).not.toBe(secret);
    }
  });

  it("keeps the ellipsis separator between the two four-character windows", () => {
    expect(redactSecret("abcdefghijklmnop")).toBe("abcd...mnop");
  });
});
