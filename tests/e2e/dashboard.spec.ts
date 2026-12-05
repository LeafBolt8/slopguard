import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { expect, test } from "@playwright/test";

import type { AuditStore, SupplyChainScanRecord } from "../../src/types/slopguard";

const AUDIT_FILE = join(process.cwd(), ".slopguard", "audit.json");

const LOCAL_ORIGIN = "http://127.0.0.1:3010";
const XSS_IMAGE = '<img src=x onerror=alert(1)>';
const XSS_SCRIPT = '"><script>alert(1)</script>';
const RAW_GITHUB_TOKEN = "ghp_9f8e7d6c5b4a39281706f5e4d3c2b1a0987654";
const REDACTED_PREVIEW = "ghp_...7654";

const SEEDED_AT = "2026-11-30T12:00:00.000Z";

function scan(overrides: Partial<SupplyChainScanRecord>): SupplyChainScanRecord {
  return {
    id: "seed",
    scannedAt: SEEDED_AT,
    source: "check",
    offline: true,
    packageName: "react",
    version: "19.3.1",
    score: 0,
    severity: "LOW",
    blocked: false,
    signals: [],
    typosquatTarget: null,
    levenshteinDistance: null,
    ...overrides,
  };
}

function seededStore(): AuditStore {
  return {
    schemaVersion: "1.0.0",
    createdAt: SEEDED_AT,
    updatedAt: SEEDED_AT,
    supplyChainScans: [
      scan({
        id: "seed-xss",
        packageName: XSS_IMAGE,
        version: null,
        score: 95,
        severity: "CRITICAL",
        blocked: true,
        signals: [
          {
            code: "NON_EXISTENT_PACKAGE",
            weight: 95,
            detail: `the registry has no record of ${XSS_SCRIPT}`,
          },
        ],
      }),
      scan({
        id: "seed-typo",
        packageName: "recat",
        version: "1.0.3",
        score: 100,
        severity: "CRITICAL",
        blocked: true,
        typosquatTarget: "react",
        levenshteinDistance: 2,
        signals: [
          { code: "TYPOSQUAT_PROXIMITY", weight: 35, detail: "edit distance 2 from react" },
          { code: "NEW_PACKAGE_AGE", weight: 25, detail: "published 5 day(s) before the scan" },
        ],
      }),
      scan({ id: "seed-clean", packageName: "react", score: 0 }),
    ],
    secretScans: [
      {
        id: "seed-secret",
        scannedAt: SEEDED_AT,
        stagedFileCount: 1,
        blockedFiles: [".env"],
        findings: [
          {
            ruleId: "SG-SEC-003",
            ruleName: "GitHub Tokens",
            file: ".env",
            line: 2,
            preview: REDACTED_PREVIEW,
            entropyBits: null,
          },
        ],
        blocked: true,
      },
    ],
    benchmarkRuns: [],
  };
}

let previousAuditFile: string | null = null;

test.beforeAll(() => {
  previousAuditFile = existsSync(AUDIT_FILE) ? readFileSync(AUDIT_FILE, "utf8") : null;
  mkdirSync(dirname(AUDIT_FILE), { recursive: true });
  writeFileSync(AUDIT_FILE, `${JSON.stringify(seededStore(), null, 2)}\n`, "utf8");
});

test.afterAll(() => {
  if (previousAuditFile === null) {
    rmSync(AUDIT_FILE, { force: true });
    return;
  }

  writeFileSync(AUDIT_FILE, previousAuditFile, "utf8");
});

test("the supply-chain inspector renders scored rows with token-coloured badges", async ({
  page,
}) => {
  const response = await page.goto("/supply-chain", { waitUntil: "load" });

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("App Packages");
  await expect(page.getByText("recat", { exact: true })).toBeVisible();
  await expect(page.getByText("react (±2)", { exact: false })).toBeVisible();
  await expect(page.getByText("Blocked", { exact: true }).first()).toBeVisible();

  await page.getByText("2 risk signals").first().click();
  await expect(page.getByText("TYPOSQUAT_PROXIMITY", { exact: false }).first()).toBeVisible();
});

test("the secrets log shows redacted previews only", async ({ page }) => {
  const response = await page.goto("/secrets", { waitUntil: "load" });

  expect(response?.ok()).toBe(true);
  await expect(page.getByText(REDACTED_PREVIEW, { exact: true })).toBeVisible();
  await expect(page.getByText("SG-SEC-003", { exact: true })).toBeVisible();
  await expect(page.getByText("A GitHub access token", { exact: true })).toBeVisible();

  const bodyText = await page.evaluate(() => document.body.textContent ?? "");

  expect(bodyText).not.toContain(RAW_GITHUB_TOKEN);
});

test("an untrusted package name renders as inert text", async ({ page }) => {
  const dialogs: string[] = [];

  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });

  await page.goto("/supply-chain", { waitUntil: "load" });

  await expect(page.getByText(XSS_IMAGE, { exact: false })).toBeVisible();

  const domState = await page.evaluate(() => {
    const html = document.body.innerHTML;

    return {
      injectedImages: document.querySelectorAll("img[onerror]").length,
      // Next.js serialises page text into its hydration flight payload, so the
      // literal string appears there as escaped JSON data. Only an unescaped
      // tag or a script outside that payload would be a real injection.
      rawImageTag: html.includes("<img src=x onerror=alert(1)>"),
      rawScriptTag: html.includes("<script>alert(1)</script>"),
      injectedScripts: Array.from(document.scripts).filter((script) => {
        const text = script.textContent ?? "";
        return text.includes("alert(1)") && !text.includes("self.__next_f");
      }).length,
      bodyText: document.body.textContent ?? "",
    };
  });

  expect(domState.injectedImages).toBe(0);
  expect(domState.injectedScripts).toBe(0);
  expect(domState.rawImageTag).toBe(false);
  expect(domState.rawScriptTag).toBe(false);
  expect(domState.bodyText).toContain(XSS_IMAGE);
  expect(domState.bodyText).toContain(XSS_SCRIPT);
  expect(dialogs).toEqual([]);
});

test("GET /api/audit returns the seeded store with no-store", async ({ request }) => {
  const response = await request.get("/api/audit");

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");

  const body = (await response.json()) as AuditStore;

  expect(body.supplyChainScans).toHaveLength(3);
  expect(body.secretScans).toHaveLength(1);
  expect(JSON.stringify(body)).not.toContain(RAW_GITHUB_TOKEN);
});

test("POST /api/benchmark/run runs the corpus and persists the summary", async ({ request }) => {
  const response = await request.post("/api/benchmark/run", {
    headers: { origin: LOCAL_ORIGIN },
    data: {},
  });

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");

  const body = (await response.json()) as {
    summary: { totalFixtures: number; passed: number; failed: number; falseNegatives: number };
  };

  expect(body.summary.totalFixtures).toBeGreaterThanOrEqual(18);
  expect(body.summary.failed).toBe(0);
  expect(body.summary.passed).toBe(body.summary.totalFixtures);
  expect(body.summary.falseNegatives).toBe(0);

  const audit = (await (await request.get("/api/audit")).json()) as AuditStore;

  expect(audit.benchmarkRuns).toHaveLength(1);
  expect(audit.benchmarkRuns[0]?.passRatePct).toBe(100);
});

test("POST /api/benchmark/run refuses a client-supplied filesystem path", async ({ request }) => {
  const response = await request.post("/api/benchmark/run", {
    headers: { origin: LOCAL_ORIGIN },
    data: { manifest: "../../etc/passwd" },
  });

  expect(response.status()).toBe(400);

  const body = (await response.json()) as { error: string };

  expect(body.error).toContain("filesystem path");
});

test("POST /api/benchmark/run refuses a foreign origin", async ({ request }) => {
  const response = await request.post("/api/benchmark/run", {
    headers: { origin: "https://evil.example" },
    data: {},
  });

  expect(response.status()).toBe(403);
});

function temporaryProject(): string {
  const projectDirectory = mkdtempSync(join(tmpdir(), "slopguard-e2e-project-"));

  writeFileSync(
    join(projectDirectory, "package.json"),
    JSON.stringify({ dependencies: { react: "19.3.1" } }),
    "utf8",
  );

  return projectDirectory;
}

function discardProject(projectDirectory: string): void {
  rmSync(projectDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
}

test("the Protect a Project panel renders with no console errors or overflow", async ({ page }) => {
  const consoleErrors: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });

  const response = await page.goto("/", { waitUntil: "load" });

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Overview");
  await expect(page.getByRole("region", { name: "Quick Protect (3 Simple Steps)" })).toBeVisible();
  await expect(page.getByText("What SlopGuard Does for Your Project", { exact: true })).toBeVisible();
  await expect(page.getByText("Step 1 — Pick Your Project Folder", { exact: true })).toBeVisible();
  await expect(page.getByText("Step 2 — Run 1-Click Protection", { exact: true })).toBeVisible();
  await expect(page.getByText("Step 3 — Your Plain-English Result", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose Folder…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Protect My Project" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Live/ })).toBeChecked();
  await expect(page.getByRole("region", { name: "Your Safety Summary" })).toBeVisible();
  await expect(page.getByText("Risky Packages Blocked", { exact: true })).toBeVisible();
  await expect(page.getByText("Leaked Passwords Stopped", { exact: true })).toBeVisible();
  await expect(page.getByText("Self-Test Accuracy", { exact: true })).toBeVisible();
  await expect(page.getByText("Total Checks Saved", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Project Status →" })).toBeVisible();

  await page.getByText("Or run one step at a time", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Check App Packages Only" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Check for Leaked Passwords Only" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Turn On Auto-Guard Only" })).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );

  expect(overflow).toBe(false);
  expect(consoleErrors).toEqual([]);
});

test("top navigation reaches every tab and marks the active one", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });

  const nav = page.getByRole("navigation", { name: "Primary" });

  for (const label of [
    "Overview",
    "Project Status",
    "App Packages",
    "Passwords & Secrets",
    "Self-Test",
  ]) {
    await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
  }

  await nav.getByRole("link", { name: "Project Status", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Project Status");
  await expect(
    nav.getByRole("link", { name: "Project Status", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("the Project Status tab renders system and per-project protection", async ({ page }) => {
  const consoleErrors: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });

  const response = await page.goto("/status", { waitUntil: "load" });

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Project Status");
  await expect(
    page.getByRole("region", { name: "System-Wide Terminal Protection" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Terminal Auto-Guard/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Project-by-Project Protection" })).toBeVisible();
  await expect(
    page.getByText("Do I need to run Protect My Project again?").first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Protect Now|Refresh Protection/ }).first(),
  ).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );

  expect(overflow).toBe(false);
  expect(consoleErrors).toEqual([]);
});

test("POST /api/project/action protects a local project", async ({ request }) => {
  const projectDirectory = temporaryProject();

  try {
    const response = await request.post("/api/project/action", {
      headers: { origin: LOCAL_ORIGIN },
      data: { projectDir: projectDirectory, action: "protect", offline: true },
    });

    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("no-store");

    const body = (await response.json()) as {
      steps: { action: string; status: string }[];
      overallBlocked: boolean;
    };

    expect(body.steps.map((step) => step.status)).toEqual([
      "completed",
      "skipped",
      "skipped",
    ]);
    expect(body.overallBlocked).toBe(false);

    // The dashboard reads the central store, so the project's scan must be
    // mirrored there as well as persisted inside the project itself.
    const central = (await (await request.get("/api/audit")).json()) as AuditStore;

    expect(central.supplyChainScans.map((scan) => scan.packageName)).toContain("react");
  } finally {
    discardProject(projectDirectory);
  }
});

test("running a project action from the panel updates the UI", async ({ page }) => {
  const projectDirectory = temporaryProject();
  const consoleErrors: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });

  try {
    await page.goto(`/?projectDir=${encodeURIComponent(projectDirectory)}`, {
      waitUntil: "load",
    });

    // Untick the Live registry so the run is deterministic, then expand the
    // one-step-at-a-time controls.
    await page.getByRole("checkbox", { name: /Live/ }).uncheck();
    await page.getByText("Or run one step at a time", { exact: true }).click();
    await expect(page.getByRole("button", { name: "Check App Packages Only" })).toBeEnabled();
    await page.getByRole("button", { name: "Check App Packages Only" }).click();
    await expect(page.getByText(/package\(s\) scored/)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );

    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);

    const persisted = JSON.parse(
      readFileSync(join(projectDirectory, ".slopguard", "audit.json"), "utf8"),
    ) as { supplyChainScans: unknown[] };

    expect(persisted.supplyChainScans.length).toBeGreaterThan(0);
  } finally {
    discardProject(projectDirectory);
  }
});

test("POST /api/project/action refuses a foreign origin", async ({ request }) => {
  const response = await request.post("/api/project/action", {
    headers: { origin: "https://evil.example" },
    data: { projectDir: "C:\\Projects", action: "protect" },
  });

  expect(response.status()).toBe(403);
});
