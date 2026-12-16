import { expect, test } from "@playwright/test";
import { asFixture, chooseEvent, hold, next } from "./helpers";

test("an event's tickets share one pile that opens and closes", async ({ browser }) => {
  const { page, context } = await asFixture(browser, "Rohan M");
  await page.goto("/tickets");
  const pile = page.getByRole("button", { name: /^Spring Fest: Night 2: show \d+ listings/ });
  await expect(pile).toBeVisible();
  await expect(page.getByRole("button", { name: /^Spring Fest: Night 2: show/ })).toHaveCount(1);
  await pile.click();
  const panel = page.getByRole("dialog", { name: /^Spring Fest: Night 2/ });
  await expect(panel.locator('a[href^="/listings/"]').nth(1)).toBeVisible();
  // Back from a ticket, the pile is still open.
  await panel.locator('a[href^="/listings/"]').first().click();
  await expect(page).toHaveURL(/\/listings\//);
  await page.goBack();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  // A search that finds one event lays its tickets out, with nothing to open.
  await page.goto("/tickets?q=Spring");
  await expect(page.getByRole("region", { name: /^Spring Fest: Night 2/ }).locator('a[href^="/listings/"]').first()).toBeVisible();
  await context.close();
});

test("things that can't be undone need a hold, not a tap", async ({ browser }) => {
  const { page, context } = await asFixture(browser, "Rohan M");
  await page.goto("/sell");
  await chooseEvent(page, "Indie Night: Campus Bands");
  await next(page);
  await page.getByLabel(/^Price/).first().fill("225");
  await next(page, 2);
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page).toHaveURL(/\/listings\//);
  const del = page.getByRole("button", { name: /^(Delete|Hold it down)$/ });
  await del.click(); // a tap says what to do and changes nothing
  await expect(page.getByText("Hold it down")).toBeVisible();
  await expect(page).toHaveURL(/\/listings\//);
  await hold(page, page.getByRole("button", { name: /^(Delete|Hold it down)$/ }));
  await expect(page).toHaveURL(/\/selling\?deleted=1/);
  await context.close();
});
