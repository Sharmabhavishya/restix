import { expect, test } from "@playwright/test";
import { asFixture, chooseEvent, next, putItUp, signIn, uniqueEmail } from "./helpers";

function isoLocal(days: number) {
  const d = new Date(Date.now() + days * 86_400_000 + 5.5 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

test("cold-start /sell -> /events?suggest=1 -> moderator approves -> /sell shows Fests you suggested and preselects", async ({ browser, page }) => {
  const festName = `Moonstone ${Date.now().toString(36)}`;

  // Student signs in and goes to /sell, searches for an unlisted fest, and clicks Suggest it.
  await signIn(page, uniqueEmail("e2e.cold"), "Neha P");
  await expect(page).toHaveURL(/\/welcome/);
  await page.getByLabel(/I'll only list tickets I own/).check();
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(page).toHaveURL(/\/tickets/);

  await page.goto("/sell");
  await page.getByLabel("Event", { exact: true }).fill(festName);
  await page.getByRole("link", { name: "Don't see your fest? Suggest it" }).click();

  await expect(page).toHaveURL(new RegExp(`/events\\?suggest=1&q=${encodeURIComponent(festName)}#suggest`));
  const form = page.locator("#suggest");
  await expect(form.getByLabel("Event name")).toHaveValue(festName);

  const stepNext = form.getByRole("button", { name: "Next" });
  await stepNext.click();
  await form.getByLabel("When it starts").fill(isoLocal(11));
  await stepNext.click();
  await form.getByLabel("Where").fill("Main ground");
  await stepNext.click();
  await form.getByText("Fest", { exact: true }).click();
  await stepNext.click();
  await stepNext.click();
  await form.getByRole("button", { name: "Send for approval" }).click();
  await expect(form.getByText("it's with the admins.")).toBeVisible();

  // Moderator approves and publishes it.
  const mod = await asFixture(browser, "Meera (moderator)");
  await mod.page.goto("/admin/events");
  await mod.page.locator("li", { hasText: festName }).getByRole("button", { name: "Approve & publish" }).click();
  await expect(mod.page).toHaveURL(/\/events\/moonstone-/);
  await mod.context.close();

  // Back on /sell, "Fests you suggested" shows "Live — Sell now", which links to /sell?event=<slug> and preselects it.
  await page.goto("/sell");
  const section = page.getByRole("region", { name: "Your event requests" });
  await expect(section.getByRole("heading", { name: "Fests you suggested" })).toBeVisible();
  await expect(section.getByText(festName)).toBeVisible();
  const liveLink = section.getByRole("link", { name: "Live — Sell now" });
  await expect(liveLink).toHaveAttribute("href", /^\/sell\?event=moonstone-/);
  await liveLink.click();

  await expect(page).toHaveURL(/\/sell\?event=moonstone-/);
  await expect(page.getByRole("heading", { name: "which ticket is it?" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("list", { name: "Events" }).getByRole("button", { name: new RegExp(festName) })).toHaveAttribute("aria-pressed", "true");
});

test("inquiries: inline WhatsApp save, quick-counter chips with data-offer-open, and Copy number / Copy message", async ({ browser, page }) => {
  // Seller signs in WITHOUT saving a WhatsApp number on /welcome.
  await signIn(page, uniqueEmail("e2e.inlsell"), "Meghna R");
  await expect(page).toHaveURL(/\/welcome/);
  await page.getByLabel(/I'll only list tickets I own/).check();
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(page).toHaveURL(/\/tickets/);

  await page.goto("/sell");
  await chooseEvent(page, "Spring Fest: Night 2");
  await page.getByRole("group", { name: "Which level?" }).getByText("Night pass", { exact: true }).click();
  await next(page);
  await page.getByLabel("Price", { exact: true }).fill("800");
  await putItUp(page);
  await expect(page).toHaveURL(/\/listings\/[0-9a-f-]{36}\?saved=publish/);
  const listingUrl = page.url().split("?")[0];

  // Buyer signs in WITHOUT saving a WhatsApp number on /welcome, adds it on the listing request with an offer.
  const buyerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const buyerPage = await buyerCtx.newPage();
  await signIn(buyerPage, uniqueEmail("e2e.inlbuy"), "Vikram T");
  await expect(buyerPage).toHaveURL(/\/welcome/);
  await buyerPage.getByLabel(/I'll only list tickets I own/).check();
  await buyerPage.getByRole("button", { name: "Let's go" }).click();
  await expect(buyerPage).toHaveURL(/\/tickets/);

  await buyerPage.goto(listingUrl);
  await buyerPage.getByLabel("Your WhatsApp number").fill("98222 33344");
  const msgText = `Can you meet near library? ${Date.now().toString(36)}`;
  await buyerPage.getByText("Your message", { exact: true }).click();
  await buyerPage.getByLabel(/Message to Meghna R/).fill(msgText);
  await buyerPage.getByText("Don't like the price? Make an offer").click();
  await buyerPage.getByLabel(/Your offer per ticket/).fill("650");
  await buyerPage.getByRole("button", { name: "Request this ticket" }).click();
  await expect(buyerPage.getByText("Request sent")).toBeVisible();

  // Seller sees inline PhoneInput + "Save number" on /inquiries, saves inline, and immediately gets 1-tap share button.
  await page.goto("/inquiries?tab=received");
  const card = page.locator("article", { hasText: msgText });
  const inlineInput = card.getByLabel("Add your WhatsApp number to share in 1 tap");
  await expect(inlineInput).toBeVisible();
  await inlineInput.fill("98333 44455");
  await card.getByRole("button", { name: "Save number" }).click();
  await expect(card.getByRole("button", { name: "Take ₹650 & share WhatsApp" })).toBeVisible();

  // Opening "Counter" sets data-offer-open="true" on OfferForm; Back returns to quick-counter 1-tap chips.
  await card.getByRole("button", { name: "Counter", exact: true }).click();
  await expect(card.locator('form[data-offer-open="true"]')).toBeVisible();
  await card.getByRole("button", { name: "Back" }).click();
  await expect(card.locator('form[data-offer-open="true"]')).toHaveCount(0);

  const quickChip = card.locator('button[name="amount"]').first();
  await expect(quickChip).toBeVisible();
  await quickChip.click();
  await expect(card.getByText(/waiting on Vikram to reply/)).toBeVisible();

  // Buyer accepts the counter.
  await buyerPage.goto("/inquiries?tab=sent");
  const buyerCard = buyerPage.locator("article", { hasText: msgText });
  await buyerCard.getByRole("button", { name: /^Take ₹/ }).click();
  await expect(buyerCard.getByText(/Price agreed/)).toBeVisible();

  // Seller accepts & shares WhatsApp; both sides get Copy number & Copy message alongside WhatsApp <FirstName>.
  await page.reload();
  await card.getByRole("button", { name: /^Share WhatsApp · confirm ₹/ }).click();
  await expect(card.getByText(/You said yes\. Contact shared/)).toBeVisible();
  await expect(card.getByRole("link", { name: "WhatsApp Vikram" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919822233344/);
  await expect(card.getByRole("button", { name: "Copy number" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Copy message" })).toBeVisible();

  await buyerPage.reload();
  await expect(buyerCard.getByRole("link", { name: "WhatsApp Meghna" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919833344455/);
  await expect(buyerCard.getByRole("button", { name: "Copy number" })).toBeVisible();
  await expect(buyerCard.getByRole("button", { name: "Copy message" })).toBeVisible();

  await buyerCtx.close();
});

test("legal copy sync on /privacy, /terms, and /safety", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByText("20 December 2026")).toBeVisible();
  await expect(page.getByText("restix.co@gmail.com").first()).toBeVisible();
  await expect(page.getByText(/sign-in confirmation email at most once every 7 days/i)).toBeVisible();
  await expect(page.getByText(/stays locked to that closed record/i)).toBeVisible();
  await expect(page.getByText("/admin/deals")).toBeVisible();

  await page.goto("/terms");
  await expect(page.getByText("20 December 2026")).toBeVisible();
  await expect(page.getByText("restix.co@gmail.com").first()).toBeVisible();
  await expect(page.getByText(/WhatsApp number locked against reuse/i)).toBeVisible();
  await expect(page.getByText("/admin/deals")).toBeVisible();
  await expect(page.getByText(/recorded in the moderation audit log/i)).toBeVisible();

  await page.goto("/safety");
  await expect(page.getByText("20 December 2026")).toBeVisible();
  await expect(page.getByText("restix.co@gmail.com").first()).toBeVisible();
  await expect(page.getByText(/review the full request transcript \(audit-logged\)/i)).toBeVisible();
});

test("tentative event date UX renders Expected / Dates TBA and returns 404 for calendar.ics", async ({ browser, page, request }) => {
  const mod = await asFixture(browser, "Meera (moderator)");
  const name = `Tentative Fest ${Date.now().toString(36)}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  await mod.page.goto("/admin/events/new");
  await mod.page.getByLabel("Name", { exact: true }).fill(name);
  await mod.page.getByLabel("Starts").fill(isoLocal(20));
  await mod.page.getByLabel("Dates are still expected / TBA").check();
  await next(mod.page, 4);
  await mod.page.getByLabel("Reason for this change").fill("Tentative dates E2E check");
  await mod.page.getByRole("button", { name: "Create event" }).click();
  await expect(mod.page.getByText(`Saved “${name}”.`)).toBeVisible();

  // Signed-in event page: shows Expected · ... (dates TBA), no .ics link.
  await mod.page.goto(`/events/${slug}`);
  await expect(mod.page.getByText(/Expected · .* \(dates TBA\)/)).toBeVisible();
  await expect(mod.page.getByRole("link", { name: "Add to calendar" })).toHaveCount(0);
  await expect(mod.page.locator('a[href$="calendar.ics"]')).toHaveCount(0);

  // Events board renders Dates TBA.
  await mod.page.goto("/events");
  await expect(mod.page.locator("li", { hasText: name }).getByText("Dates TBA", { exact: true })).toBeVisible();
  await mod.context.close();

  // Public share page & calendar.ics endpoint.
  await page.goto(`/e/${slug}`);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText(/Expected ·/)).toBeVisible();
  const icsRes = await request.get(`/e/${slug}/calendar.ics`);
  expect(icsRes.status()).toBe(404);
});
