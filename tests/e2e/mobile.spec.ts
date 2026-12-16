import { expect, test, type Page } from "@playwright/test";

/** Visible text that runs past the right edge, even when a wrapper clips the overflow. */
async function clippedText(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("h1, h2, h3, p, a, button, label, li span"))) {
      if (el.closest("[aria-hidden='true']") || el.closest(".sr-only")) continue; // decorative crops are intentional
      if (!el.checkVisibility({ visibilityProperty: true })) continue; // parked off screen until it's opened
      // Rows designed to scroll sideways (chip filters) are fine; the page itself must not.
      let scroller: HTMLElement | null = el.parentElement;
      while (scroller && !["auto", "scroll"].includes(getComputedStyle(scroller).overflowX)) scroller = scroller.parentElement;
      if (scroller && scroller !== document.documentElement) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > width + 1 || r.left < -1) out.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    return out;
  });
}

test("phone: nothing runs off the screen, and the app menu folds into a sheet", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(await clippedText(page)).toEqual([]);

  await page.goto("/sign-in");
  await page.getByRole("button", { name: /^Rohan M/ }).click();
  await expect(page).toHaveURL(/\/tickets/);
  for (const path of ["/tickets", "/sell", "/inquiries", "/account", "/events", "/events/spring-fest-night-2", "/selling"]) {
    await page.goto(path);
    const overflowApp = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflowApp, path).toBeLessThanOrEqual(1);
    expect(await clippedText(page), path).toEqual([]);
  }

  await page.goto("/tickets");
  await page.getByRole("button", { name: /Open menu/ }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "Events" }).click();
  await expect(page).toHaveURL(/\/events/);
  await expect(menu).toBeHidden();
});

test("phone: joining fits one screen, and the five main pages are one tap away", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Any email").fill(`thumb.${Date.now().toString(36)}@snu.edu.in`);
  await page.getByRole("button", { name: "Sign in locally" }).click();
  await expect(page).toHaveURL(/\/welcome/);
  await expect(page.getByRole("button", { name: "Let's go" })).toBeInViewport({ ratio: 1 });
  await page.getByLabel(/I'll only list tickets I own/).check();
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(page).toHaveURL(/\/tickets/);

  // The first ticket is on the screen without scrolling, and not under the bar.
  const bar = page.getByRole("navigation", { name: "Quick tabs" });
  await expect(page.locator("[data-front]").first()).toBeInViewport({ ratio: 0.8 });
  for (const [name, url] of [["Events", /\/events/], ["Inquiries", /\/inquiries/], ["Account", /\/account/], ["Tickets", /\/tickets/]] as const) {
    await bar.getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await expect(bar.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
  }
  // The end of a page can be scrolled clear of the bar.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const [end, top] = await Promise.all([page.locator("main > *").last().evaluate((e) => e.getBoundingClientRect().bottom), bar.evaluate((e) => e.getBoundingClientRect().top)]);
  expect(end).toBeLessThanOrEqual(top);

  // Selling has its own button at the bottom, so the bar steps aside.
  await bar.getByRole("link", { name: "Sell" }).click();
  await expect(page).toHaveURL(/\/sell/);
  await expect(bar).toBeHidden();
});
