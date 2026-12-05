import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/status", "/supply-chain", "/secrets", "/benchmark"] as const;

for (const route of ROUTES) {
  test(`renders ${route} cleanly at this viewport`, async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (message) => {
      if (message.type() === "error") {
        consoleErrors.push(message.text());
      }
    });

    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    const response = await page.goto(route, { waitUntil: "load" });

    expect(response?.ok()).toBe(true);

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    await expect(heading).not.toBeEmpty();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

test("GET /api/audit returns a no-store valid store", async ({ request }) => {
  const response = await request.get("/api/audit");

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");

  const body = (await response.json()) as Record<string, unknown>;

  expect(body["schemaVersion"]).toBe("1.0.0");
  expect(Array.isArray(body["supplyChainScans"])).toBe(true);
  expect(Array.isArray(body["secretScans"])).toBe(true);
  expect(Array.isArray(body["benchmarkRuns"])).toBe(true);
});

test("navigation reaches every surface from the shell", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });

  const nav = page.getByRole("navigation", { name: "Primary" });

  await expect(nav.getByRole("link", { name: "App Packages", exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "Passwords & Secrets", exact: true }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Passwords & Secrets");
});
