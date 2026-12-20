// Automated accessibility checks (axe-core, WCAG 2.1 A/AA rules) on the main pages.
// Automated tools catch roughly a third of issues; keyboard and screen-reader checks are separate.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { asFixture, signIn, uniqueEmail } from "./helpers";

async function scan(page: Page, path: string) {
  // Reduced motion keeps scroll-entrance content visible, so axe checks the whole page.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length}x ${v.nodes[0]?.target.join(" ")} — ${v.help}`);
  expect(summary, `${path}\n${summary.join("\n")}`).toEqual([]);
}

/** The share of a page that is near white. Dark mode should have buttons and photos there, not slabs. */
async function brightShare(page: Page): Promise<number> {
  const shot = (await page.screenshot({ fullPage: true })).toString("base64");
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const c = new OffscreenCanvas(96, Math.max(1, Math.round((img.height / img.width) * 96)));
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if ((d[i] + d[i + 1] + d[i + 2]) / 3 > 205) n++;
    return n / (d.length / 4);
  }, shot);
}

test("dark mode has no white slabs", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/sign-in", "/safety"]) {
    await page.goto(path);
    // The homepage's first tape is white on purpose (the owner's choice), so it gets a little more room.
    expect(await brightShare(page), path).toBeLessThan(path === "/" ? 0.05 : 0.04);
  }
  const { page: student, context } = await asFixture(browser, "Asha K");
  await student.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  for (const path of ["/tickets", "/events", "/sell", "/inquiries", "/account"]) {
    await student.goto(path);
    expect(await brightShare(student), path).toBeLessThan(0.04);
  }
  await context.close();

  // /selling empty state (fresh user with 0 listings) in dark mode has no white slabs.
  const emptyCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  const emptyPage = await emptyCtx.newPage();
  await emptyPage.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await signIn(emptyPage, uniqueEmail("e2e.bright"), "Empty Seller");
  await expect(emptyPage).toHaveURL(/\/welcome/);
  await emptyPage.getByLabel(/I'll only list tickets I own/).check();
  await emptyPage.getByRole("button", { name: "Let's go" }).click();
  await expect(emptyPage).toHaveURL(/\/tickets/);
  await emptyPage.goto("/selling");
  await expect(emptyPage.getByRole("link", { name: /List it in a minute/ })).toBeVisible();
  expect(await brightShare(emptyPage), "/selling empty state").toBeLessThan(0.04);
  await emptyCtx.close();
});

test("asking for a college keeps the whole name, not the first letters that missed", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Search for your college").pressSequentially("Manipal Institute", { delay: 25 });
  await expect(page.getByLabel("College name")).toHaveValue("Manipal Institute");
  await page.getByLabel("College name").fill("Manipal Academy");
  await page.getByLabel("Search for your college").pressSequentially("s");
  await expect(page.getByLabel("College name")).toHaveValue("Manipal Academy");
});

test.describe("light mode", () => {
test.use({ colorScheme: "light" });

test("public pages", async ({ page }) => {
  for (const path of ["/", "/sign-in", "/safety", "/privacy", "/terms", "/nope-404"]) await scan(page, path);
});

test("student pages", async ({ browser }) => {
  const { page, context } = await asFixture(browser, "Asha K");
  for (const path of ["/tickets", "/events", "/events/spring-fest-night-2", "/sell", "/selling", "/inquiries", "/account"]) {
    await scan(page, path);
  }
  await page.goto("/selling");
  await page.locator('a[href^="/listings/"]').first().click();
  await page.waitForURL(/\/listings\//);
  await scan(page, page.url().replace(/^https?:\/\/[^/]+/, ""));
  await context.close();
});

test("moderator pages", async ({ browser }) => {
  const { page, context } = await asFixture(browser, "Meera (moderator)");
  for (const path of ["/admin", "/admin/reports", "/admin/reviews", "/admin/appeals", "/admin/events", "/admin/events/new", "/admin/users", "/admin/team", "/admin/audit", "/admin/analytics"]) {
    await scan(page, path);
  }
  await context.close();
});
});

test.describe("dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("public and student pages keep contrast in dark mode", async ({ page, browser }) => {
    for (const path of ["/", "/sign-in", "/safety"]) await scan(page, path);
    const { page: student, context } = await asFixture(browser, "Asha K");
    await student.emulateMedia({ colorScheme: "dark" });
    for (const path of ["/tickets", "/events", "/events/indie-night", "/sell", "/inquiries", "/account", "/selling"]) await scan(student, path);
    await context.close();
    // A buyer's view of a listing: price colours, deal banner, buy box.
    const { page: buyer, context: buyerContext } = await asFixture(browser, "Rohan M");
    await buyer.emulateMedia({ colorScheme: "dark" });
    await buyer.goto("/tickets");
    const href = await buyer.locator('a[href^="/listings/"]').first().getAttribute("href");
    await scan(buyer, href!);
    await buyerContext.close();
  });

  test("moderator pages keep contrast in dark mode", async ({ browser }) => {
    const { page, context } = await asFixture(browser, "Meera (moderator)");
    await page.emulateMedia({ colorScheme: "dark" });
    for (const path of ["/admin", "/admin/events", "/admin/team", "/admin/analytics", "/admin/audit"]) await scan(page, path);
    await context.close();
  });
});

for (const scheme of ["dark", "light"] as const) {
  test.describe(`mobile (390x844) ${scheme} mode`, () => {
    test.use({ viewport: { width: 390, height: 844 }, colorScheme: scheme });

    test(`axe-core scans core routes in ${scheme} mode`, async ({ page, browser }) => {
      for (const path of ["/", "/sign-in"]) await scan(page, path);
      const { page: student, context } = await asFixture(browser, "Asha K");
      await student.setViewportSize({ width: 390, height: 844 });
      await student.emulateMedia({ colorScheme: scheme });
      for (const path of ["/tickets", "/events", "/sell", "/selling", "/inquiries"]) {
        await scan(student, path);
      }
      await context.close();
    });
  });
}
