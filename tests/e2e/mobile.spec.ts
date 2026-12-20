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

test("phone: sign-in header has Safety pill at 390x844 and 360x780, and /selling empty state has no white slab CTA", async ({ page }) => {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 780 }]) {
    await page.setViewportSize(vp);
    await page.goto("/sign-in");
    const nav = page.getByRole("navigation", { name: "Site" });
    const safety = nav.getByRole("link", { name: "Safety" });
    await expect(safety).toBeVisible();
    const box = await safety.boundingBox();
    expect(box?.width, `Safety width at ${vp.width}x${vp.height}`).toBeGreaterThan(0);
    expect(box?.height, `Safety height at ${vp.width}x${vp.height}`).toBeGreaterThan(0);
  }

  // Fresh student with 0 listings sees dark surface CTA on /selling, not a white slab.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/sign-in");
  await page.getByLabel("Any email").fill(`empty.sell.${Date.now().toString(36)}@snu.edu.in`);
  await page.getByRole("button", { name: "Sign in locally" }).click();
  await expect(page).toHaveURL(/\/welcome/);
  await page.getByLabel(/I'll only list tickets I own/).check();
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(page).toHaveURL(/\/tickets/);

  await page.goto("/selling");
  const ctaSpan = page.getByRole("link", { name: /List it in a minute/ }).locator("span", { hasText: "List it in a minute" });
  await expect(ctaSpan).toBeVisible();
  const bg = await ctaSpan.evaluate((el) => getComputedStyle(el).backgroundColor);
  const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(bg);
  expect(rgb).not.toBeNull();
  expect((Number(rgb![1]) + Number(rgb![2]) + Number(rgb![3])) / 3).toBeLessThan(120);
});

test("phone: listing request sits below details, StickyRequest is solid and hides on send, QtyButton and SoundToggle are >=44px", async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sign-in");
  await page.getByLabel("Any email").fill(`mob.buy.${Date.now().toString(36)}@snu.edu.in`);
  await page.getByRole("button", { name: "Sign in locally" }).click();
  await expect(page).toHaveURL(/\/welcome/);
  await page.getByLabel(/I'll only list tickets I own/).check();
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(page).toHaveURL(/\/tickets/);

  // SoundToggle inside mobile menu drawer is reachable, >=44px tall, and toggles aria-pressed.
  await page.getByRole("button", { name: /Open menu/ }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  const soundBtn = menu.getByRole("button", { name: /Sound (on|off)/ });
  await expect(soundBtn).toBeVisible();
  const soundBox = await soundBtn.boundingBox();
  expect(soundBox?.height).toBeGreaterThanOrEqual(44);
  const beforeSound = await soundBtn.getAttribute("aria-pressed");
  await soundBtn.click();
  await expect(soundBtn).toHaveAttribute("aria-pressed", beforeSound === "true" ? "false" : "true");
  await menu.getByRole("button", { name: "Close menu" }).click();

  // Open a multi-ticket listing (Indie Night QR qty 3 / App qty 4) to check QtyButton >=44px, layout, and StickyRequest.
  await page.goto("/tickets?q=Indie+Night");
  const multiCard = page.locator('a[href^="/listings/"]').filter({ has: page.locator("p", { hasText: /^[2-9] tickets$/ }) }).first();
  await multiCard.click();
  await expect(page).toHaveURL(/\/listings\/[0-9a-f-]{36}/);

  const oneMore = page.getByRole("button", { name: "One more" });
  await expect(oneMore).toBeVisible();
  const qtyBox = await oneMore.boundingBox();
  expect(qtyBox?.width).toBeGreaterThanOrEqual(44);
  expect(qtyBox?.height).toBeGreaterThanOrEqual(44);

  const detailsBox = await page.getByRole("heading", { name: "the details" }).boundingBox();
  const requestBox = await page.locator("#request").boundingBox();
  expect(detailsBox).not.toBeNull();
  expect(requestBox).not.toBeNull();
  expect(requestBox!.y).toBeGreaterThan(detailsBox!.y);

  // StickyRequest is solid (no backdrop blur) and hides after request succeeds.
  const stickyLink = page.locator('a[href="#request"]');
  const stickyBar = stickyLink.locator("xpath=ancestor::div[contains(@class,'fixed')]");
  const styles = await stickyBar.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { backdropFilter: cs.backdropFilter, bg: cs.backgroundColor };
  });
  expect(styles.backdropFilter === "none" || styles.backdropFilter === "").toBe(true);
  expect(styles.bg).not.toContain("0)");

  // Submit the request (uncheck WhatsApp so no phone number is needed for this quick check).
  const waSwitch = page.locator("#request").getByRole("switch");
  if (await waSwitch.isChecked()) await waSwitch.click();
  await page.locator("#request").getByRole("button", { name: /Request/ }).click();
  await expect(page.getByText("Request sent")).toBeVisible();
  await expect(stickyLink).toBeHidden();

  // VelocityTilt does not set style.rotate on touch/coarse pointer (Pixel 7) or reducedMotion: "reduce".
  await page.goto("/tickets?q=Freshers");
  await expect(page.locator("[data-tilt]").first()).toBeVisible();
  const rotateTouch = await page.evaluate(async () => {
    const target = document.querySelector<HTMLElement>("[data-tilt]")!;
    for (let x = 20; x <= 200; x += 30) {
      target.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: 120, pointerType: "mouse" }));
      await new Promise((r) => setTimeout(r, 10));
    }
    await new Promise((r) => setTimeout(r, 40));
    return target.style.rotate;
  });
  expect(rotateTouch).toBe("");

  const reducedCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const reducedPage = await reducedCtx.newPage();
  await reducedPage.goto("/sign-in");
  await reducedPage.getByRole("button", { name: /^Rohan M/ }).click();
  await expect(reducedPage).toHaveURL(/\/tickets/);
  await reducedPage.goto("/tickets?q=Freshers");
  await expect(reducedPage.locator("[data-tilt]").first()).toBeVisible();
  const rotateReduced = await reducedPage.evaluate(async () => {
    const target = document.querySelector<HTMLElement>("[data-tilt]")!;
    for (let x = 20; x <= 200; x += 30) {
      target.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: 120, pointerType: "mouse" }));
      await new Promise((r) => setTimeout(r, 10));
    }
    await new Promise((r) => setTimeout(r, 40));
    return target.style.rotate;
  });
  expect(rotateReduced).toBe("");
  await reducedCtx.close();
});
