// Smaller features from the pre-launch pass: sell-form draft, wanted alert, price hint, share and install.
import { expect, test } from "@playwright/test";
import { asFixture, chooseEvent, next, signIn } from "./helpers";

test("a half-filled Sell form is offered back after the tab is closed", async ({ browser }) => {
  const { page, context } = await asFixture(browser, "Rohan M");
  await page.goto("/sell");
  await expect(page.getByText("Pick up where you left off?")).toHaveCount(0);
  await chooseEvent(page, "Spring Fest: Night 2");
  await next(page);
  await page.getByLabel("Price", { exact: true }).fill("640");
  await page.waitForTimeout(300);

  const again = await context.newPage(); // like reopening the site later
  await again.goto("/sell");
  await expect(again.getByText("Pick up where you left off?")).toBeVisible();
  await again.getByRole("button", { name: "Continue it" }).click();
  // It opens on the check, with every answer there.
  await expect(again.getByText(/Spring Fest: Night 2 ·/)).toBeVisible();
  await expect(again.getByText(/1 × ₹640/)).toBeVisible();

  // "Start fresh" forgets it.
  const third = await context.newPage();
  await third.goto("/sell");
  await third.getByRole("button", { name: "Start fresh" }).click();
  await expect(third.getByText("Pick up where you left off?")).toHaveCount(0);
  const fourth = await context.newPage();
  await fourth.goto("/sell");
  await expect(fourth.getByText("Pick up where you left off?")).toHaveCount(0);
  await context.close();
});

test("events you wanted tickets for are flagged when some are up", async ({ browser }) => {
  const { page, context } = await asFixture(browser, "Rohan M");
  await page.goto("/events");
  await expect(page.getByText("Tickets are up for events you wanted")).toHaveCount(0);
  await page.goto("/events/spring-fest-night-2");
  const want = page.getByRole("button", { name: /I want a ticket|You're looking/ });
  if ((await want.getAttribute("aria-pressed")) !== "true") await want.click();
  await expect(page.getByRole("button", { name: /You're looking/ })).toBeVisible();
  await page.goto("/events");
  await expect(page.getByText("Tickets are up for events you wanted")).toBeVisible();
  await page.goto("/events/spring-fest-night-2");
  await page.getByRole("button", { name: /You're looking/ }).click(); // leave things as they were
  await expect(page.getByRole("button", { name: /I want a ticket/ })).toBeVisible();
  await context.close();
});

test("the owner's control room: a message on every page and selling paused, then back on", async ({ browser, page }) => {
  // An address in OWNER_EMAILS runs the whole site from its first sign-in, also when it isn't a college one.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const owner = { context, page: await context.newPage() };
  await signIn(owner.page, "owner.e2e@gmail.com", "Big Boss");
  await expect(owner.page).toHaveURL(/\/welcome/);
  await owner.page.goto("/admin/control");
  await owner.page.getByRole("switch", { name: "Selling" }).click();
  await owner.page.getByLabel("Message on every page").fill("back in five");
  await owner.page.getByRole("button", { name: "Save for everyone" }).click();
  await expect(owner.page.getByText(/^Saved\./)).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("note", { name: "Message from ResTix" })).toHaveText("back in five");
  await owner.page.getByRole("switch", { name: "Selling" }).click();
  await owner.page.getByLabel("Message on every page").fill("");
  await owner.page.getByRole("button", { name: "Save for everyone" }).click();
  await expect(owner.page.getByRole("note", { name: "Message from ResTix" })).toBeHidden();
  await owner.context.close();

  for (const who of ["Rohan M", "Meera (moderator)"] as const) { // a student, and an admin of one college
    const other = await asFixture(browser, who);
    await other.page.goto("/admin/control");
    await expect(other.page).not.toHaveURL(/control/);
    await other.page.goto("/admin/deals");
    await expect(other.page).not.toHaveURL(/\/deals/);
    await other.context.close();
  }
});
