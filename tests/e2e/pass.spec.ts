import { expect, test } from "@playwright/test";
import { asFixture } from "./helpers";

test("my stall: one code for everything on sale, and a made-up one shows nobody", async ({ browser }) => {
  const seller = await asFixture(browser, "Asha K");
  await seller.page.goto("/account");
  await seller.page.getByRole("button", { name: "My stall" }).click();
  await expect(seller.page.getByRole("img", { name: "Code for your stall" })).toBeVisible();
  const link = (await seller.page.getByRole("link", { name: "See it the way they do" }).getAttribute("href"))!;
  await seller.page.keyboard.press("Escape");
  await expect(seller.page.getByRole("img", { name: "Code for your stall" })).toBeHidden();

  await seller.page.goto("/events/indie-night");
  await seller.page.getByRole("button", { name: "Share" }).click();
  await expect(seller.page.getByRole("img", { name: /Code for/ })).toBeVisible();

  const buyer = await asFixture(browser, "Rohan M");
  await buyer.page.goto(link);
  await expect(buyer.page.getByRole("heading", { name: "Asha's stall" })).toBeVisible();
  expect(await buyer.page.locator('a[href^="/listings/"]').count()).toBeGreaterThan(0);
  await buyer.page.goto("/s/00000000-0000-4000-8000-00000000dead");
  await expect(buyer.page.getByText("all gone")).toBeVisible();
  await seller.context.close();
  await buyer.context.close();
});
