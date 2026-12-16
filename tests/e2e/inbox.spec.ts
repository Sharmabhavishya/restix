import { expect, test } from "@playwright/test";
import { asFixture } from "./helpers";

// One place for every deal: pick a row, see the conversation, and Back works (inquiries/desk.tsx).
test("on a phone a conversation slides over the list and Back returns to it", async ({ browser }) => {
  const buyer = await asFixture(browser, "Rohan M");
  const { page, context } = buyer;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/inquiries");
  const row = page.locator(".desk-row").first();
  // Earlier specs leave this account conversations; on its own it starts from the two doors.
  if ((await row.count()) === 0) {
    await expect(page.getByRole("link", { name: /find a ticket/ })).toBeVisible();
    await context.close();
    return;
  }
  await expect(page.getByRole("article")).toBeHidden();
  await row.click();
  await expect(page).toHaveURL(/open=/);
  await expect(page.getByRole("article")).toBeVisible();
  await page.waitForTimeout(600); // the slide
  // Every button of the next step fits the screen.
  for (const b of await page.locator(".deal-dock :is(button, a):visible").all()) {
    const r = (await b.boundingBox())!;
    expect(r.x >= 0 && r.x + r.width <= 390, await b.innerText()).toBe(true);
  }
  await page.goBack();
  await expect(page.getByRole("article")).toBeHidden();
  await expect(row).toBeFocused();
  await context.close();
});
