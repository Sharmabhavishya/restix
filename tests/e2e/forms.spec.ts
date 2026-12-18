import { expect, test } from "@playwright/test";
import { asFixture, chooseEvent, hold, next, putItUp } from "./helpers";

// What a form must never do: lose what you typed, change your answers after an error, or send on Enter.

test("the sell form survives an error, a lost connection and the Enter key", async ({ browser }) => {
  const { page, context } = await asFixture(browser, "Asha K");
  await page.goto("/sell");
  await chooseEvent(page, "Indie Night: Campus Bands");
  await next(page);
  await page.getByLabel("Tickets", { exact: true }).fill("");
  await page.getByLabel("Tickets", { exact: true }).pressSequentially("3");
  await expect(page.getByLabel("Tickets", { exact: true })).toHaveValue("3");
  await page.getByLabel(/^Price/).first().fill("210");
  await page.getByLabel(/^Price/).first().press("Enter"); // goes on, never live
  await expect(page.getByRole("heading", { name: "how do you hand it over?" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();

  // An answer picked in a dropdown stays picked after a refused submit.
  await page.getByText("Offers and deals", { exact: true }).click();
  await page.getByLabel("When buying at least").selectOption("2");
  await next(page, 2);
  await hold(page, page.getByRole("button", { name: "Hold to put it up" }));
  await expect(page.locator("#bulkPrice-error")).toBeVisible();
  await expect(page.getByLabel("When buying at least")).toHaveValue("2");

  await page.getByLabel(/^Price each/).fill("200");

  // No connection: the form stays, says so, and keeps everything.
  await next(page);
  await page.getByLabel("Handover notes").fill("library steps");
  await next(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByText(/That didn't send/)).toBeVisible();
  await expect(page.getByText(/3 × ₹210/)).toBeVisible();
  await page.getByRole("button", { name: "Change handover" }).click();
  await expect(page.getByLabel("Handover notes")).toHaveValue("library steps");
  await context.setOffline(false);
  expect(await page.evaluate(() => localStorage.getItem("restix-sell-draft"))).not.toBeNull();
  await context.close();
});

test("unticking 'share my WhatsApp' stays unticked after an error", async ({ browser }) => {
  const seller = await asFixture(browser, "Asha K");
  await seller.page.goto("/account");
  await seller.page.getByLabel(/WhatsApp number/).fill("9876500017");
  await seller.page.getByRole("button", { name: "Save number" }).click();
  await expect(seller.page.getByText(/saved/i).first()).toBeVisible();
  await seller.page.goto("/sell");
  await chooseEvent(seller.page, "Indie Night: Campus Bands");
  await next(seller.page);
  await seller.page.getByLabel(/^Price/).first().fill("215");
  await putItUp(seller.page);
  await expect(seller.page).toHaveURL(/\/listings\//);
  const listing = seller.page.url().split("?")[0];
  const buyer = await asFixture(browser, "Rohan M");
  await buyer.page.goto(listing);
  await buyer.page.getByRole("switch").uncheck();
  await buyer.page.getByRole("button", { name: "Request this ticket" }).click();
  await expect(buyer.page.getByText("Request sent").first()).toBeVisible();

  await seller.page.goto("/inquiries");
  await seller.page.getByRole("button", { name: "With a note" }).first().click();
  const share = seller.page.getByLabel("Share my WhatsApp");
  await share.uncheck();
  await seller.page.getByLabel(/Or a note with how to reach you/).fill("meet < library");
  await seller.page.getByRole("button", { name: "Share & accept" }).click();
  await expect(seller.page.getByText("Plain text only.")).toBeVisible();
  await expect(share).not.toBeChecked();
  await expect(seller.page.getByLabel(/Or a note with how to reach you/)).toHaveValue("meet < library");
  await seller.context.close();
  await buyer.context.close();
});
