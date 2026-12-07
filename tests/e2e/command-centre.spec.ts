import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PORT = 3017;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const NEXT_BIN = join(process.cwd(), "node_modules", "next", "dist", "bin", "next");

const ALLOWED_STATE_WORDS = [
  "Watching Live",
  "Ready to Check",
  "Action Needed",
  "Needs Quick Setup",
  "Not Checked Yet",
] as const;

let server: ChildProcess | null = null;
let home = "";

async function serverAnswers(): Promise<boolean> {
  try {
    const response = await fetch(`${ORIGIN}/api/status`, {
      headers: { host: `127.0.0.1:${PORT}` },
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitFor(condition: () => Promise<boolean>, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    if (await condition()) {
      return true;
    }

    if (Date.now() >= deadline) {
      return false;
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

test.beforeAll(async () => {
  test.setTimeout(180_000);
  home = mkdtempSync(join(tmpdir(), "wonderguard-pass9-"));

  server = spawn(process.execPath, [NEXT_BIN, "start", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: "production", WONDERGUARD_HOME: home },
    stdio: "ignore",
    shell: false,
  });

  const ready = await waitFor(serverAnswers, 60_000);

  expect(ready, `the command centre server did not answer on ${ORIGIN}`).toBe(true);
});

test.afterAll(async () => {
  if (server?.pid !== undefined) {
    try {
      execFileSync("taskkill", ["/F", "/T", "/PID", String(server.pid)], { stdio: "ignore" });
    } catch {
      // The server already exited; nothing to stop.
    }
  }

  await waitFor(async () => !(await serverAnswers()), 20_000);
  server = null;

  if (home.length > 0) {
    rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
});

async function goto(page: Page, path: string): Promise<void> {
  const response = await page.goto(`${ORIGIN}${path}`, { waitUntil: "load" });
  expect(response?.ok()).toBe(true);
}

async function seriousViolations(
  page: Page,
): Promise<{ id: string; impact: string; nodes: number; targets: string[] }[]> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  return results.violations
    .filter((violation) => violation.impact === "critical" || violation.impact === "serious")
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? "unknown",
      nodes: violation.nodes.length,
      targets: violation.nodes.slice(0, 6).map((node) => node.target.join(" ")),
    }));
}

test.describe("primary navigation", () => {
  const ROUTES = [
    { path: "/", label: "Home" },
    { path: "/apps", label: "Apps & Code" },
    { path: "/paste", label: "Copy & Paste" },
    { path: "/pc", label: "PC & Startup" },
    { path: "/downloads", label: "Downloads & Files" },
    { path: "/email", label: "Email Checker" },
    { path: "/status", label: "Project Status" },
  ] as const;

  for (const route of ROUTES) {
    test(`${route.path} marks ${route.label} as the current page`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await goto(page, route.path);

      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const nav = page.getByRole("navigation", { name: "Primary" });
      await expect(nav.getByRole("link", { name: route.label, exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("left sub-view rail", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("toggles with a remembered aria-expanded state and navigates sub-views", async ({ page }) => {
    await goto(page, "/apps");

    const rail = page.getByRole("complementary", { name: "Section views" });
    await expect(rail).toBeVisible();

    const toggle = rail.getByRole("button", { name: "Collapse section views" });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    await toggle.click();
    await expect(
      rail.getByRole("button", { name: "Expand section views" }),
    ).toHaveAttribute("aria-expanded", "false");

    const stored = await page.evaluate(() =>
      window.localStorage.getItem("wonderguard.rail.collapsed.v1"),
    );
    expect(stored).toBe("true");

    await rail.getByRole("button", { name: "Expand section views" }).click();
    await rail.getByRole("link", { name: "Packages & Dependencies" }).click();

    await expect(page).toHaveURL(`${ORIGIN}/supply-chain`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("App Packages");
  });
});

test.describe("narrow-screen navigation drawer", () => {
  test("opens from the menu button and closes on Escape", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goto(page, "/");

    await expect(page.getByRole("complementary", { name: "Section views" })).toBeHidden();

    const menuButton = page.getByRole("button", { name: "Menu" });
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await menuButton.click();

    const dialog = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(dialog).toBeVisible();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("Ctrl+K command palette", () => {
  test("opens, filters and navigates on Enter", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await goto(page, "/");

    await page.keyboard.press("Control+k");

    const dialog = page.getByRole("dialog", { name: "Command palette" });
    await expect(dialog).toBeVisible();

    const input = page.getByRole("combobox", { name: "Search or jump to a screen" });
    await expect(input).toBeFocused();

    await input.fill("secrets");
    await expect(dialog.getByRole("option").first()).toContainText("Staged Secrets");

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`${ORIGIN}/secrets`);
    await expect(dialog).toBeHidden();
  });
});

test.describe("zero-jargon presentation", () => {
  test("shows only permitted state words and expands technical details", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await goto(page, "/");

    const badges = page.locator("[data-status-badge]");
    await expect(badges).toHaveCount(5);

    const labels = await badges.allTextContents();

    for (const label of labels) {
      expect(ALLOWED_STATE_WORDS).toContain(label.trim());
    }

    const body = await page.evaluate(() => document.body.innerText);
    expect(body).not.toContain("Protected\n");

    const details = page.getByText("Technical details").first();
    await expect(details).toBeVisible();
    await details.click();
    await expect(page.getByText("Shield key").first()).toBeVisible();
  });
});

test.describe("accessibility gates", () => {
  const AXE_ROUTES = ["/", "/apps", "/paste", "/pc", "/downloads", "/email", "/status"] as const;

  for (const route of AXE_ROUTES) {
    test(`${route} has no critical or serious axe violations`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await goto(page, route);

      const violations = await seriousViolations(page);
      expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
    });
  }

  test("the open palette and open mobile drawer pass axe", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await goto(page, "/");
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();

    expect(await seriousViolations(page)).toEqual([]);

    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("dialog", { name: "Navigation menu" })).toBeVisible();

    expect(await seriousViolations(page)).toEqual([]);
  });
});

test.describe("forced-colors support", () => {
  test("keeps every state distinguishable by border style, not colour", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await goto(page, "/");

    const measured = await page.evaluate(() => {
      const states = [
        "watching_live",
        "ready_to_check",
        "action_needed",
        "needs_setup",
        "not_checked_yet",
      ];

      return states.map((state) => {
        const element = document.createElement("span");
        element.setAttribute("data-status-badge", state);
        document.body.appendChild(element);

        const style = window.getComputedStyle(element);
        const result = {
          state,
          borderStyle: style.borderTopStyle,
          borderWidth: style.borderTopWidth,
        };

        element.remove();
        return result;
      });
    });

    const styles = new Set(measured.map((entry) => entry.borderStyle));

    expect(styles.size).toBeGreaterThanOrEqual(3);

    for (const entry of measured) {
      expect(entry.borderWidth).not.toBe("0px");
      expect(entry.borderStyle).not.toBe("none");
    }

    const activeNav = page.getByRole("navigation", { name: "Primary" }).getByRole("link", {
      name: "Home",
      exact: true,
    });
    const outline = await activeNav.evaluate((element) => {
      const style = window.getComputedStyle(element);
      return { outlineStyle: style.outlineStyle, borderBottomStyle: style.borderBottomStyle };
    });

    expect(outline.outlineStyle).not.toBe("none");
  });
});
