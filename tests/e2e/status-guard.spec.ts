import { expect, test } from "@playwright/test";

/**
 * The `/status` card reads its two shell labels and its button from one body.
 * A mocked answer keeps this test off the machine's real `~/.bashrc` and
 * PowerShell profiles while still proving the panel reconciles the response.
 */
const CANONICAL_INSTALLED = {
  installed: true,
  gitBashConfigured: true,
  powerShellConfigured: true,
  bashProfilePath: "C:\\Users\\tester\\.bashrc",
  powershellProfiles: [
    {
      path: "C:\\Users\\tester\\Documents\\WindowsPowerShell\\Microsoft.PowerShell_profile.ps1",
      installed: true,
    },
  ],
} as const;

test("refreshing the terminal auto-guard keeps Git Bash and PowerShell On", async ({ page }) => {
  await page.route("**/api/project/shell-guard", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(CANONICAL_INSTALLED),
    });
  });

  await page.goto("/status", { waitUntil: "load" });

  const card = page.getByLabel("System-Wide Terminal Protection");

  await expect(card).toBeVisible();

  const gitBash = card.locator("dl > div").filter({ hasText: "Git Bash" }).locator("dd");
  const powerShell = card.locator("dl > div").filter({ hasText: "PowerShell" }).locator("dd");

  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>)["slopguardNoReload"] = true;
  });

  await card.getByRole("button", { name: /Terminal Auto-Guard/ }).click();

  await expect(card.getByRole("button", { name: "Refresh Terminal Auto-Guard" })).toBeVisible();
  await expect(gitBash).toHaveText("On");
  await expect(powerShell).toHaveText("On");
  await expect(card.getByRole("status")).toContainText("Terminal protection is on");

  const survivedWithoutReload = await page.evaluate(
    () => (window as unknown as Record<string, unknown>)["slopguardNoReload"] === true,
  );

  expect(survivedWithoutReload).toBe(true);
});
