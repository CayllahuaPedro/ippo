import type { Page } from "@playwright/test";
import { signIn } from "./support/sign-in";
import { expect, test } from "./support/test";

async function openBook(page: Page) {
  await page.goto("/reader");
  await page.getByLabel("Import book").first().setInputFiles({
    name: "neko.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("猫がいる。"),
  });
  await page.getByRole("link", { name: /neko/ }).first().click();
  await page.locator("[data-word]", { hasText: "猫" }).click();
}

test("a visitor imports a book, opens it and looks up a word", async ({ page }) => {
  await openBook(page);

  await expect(page.getByText("cat", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to add cards" })).toBeVisible();
});

test("a signed-in learner adds a word to a deck and reviews it", async ({ page, context }) => {
  await signIn(context);
  await openBook(page);
  await page.getByRole("button", { name: "Add to deck" }).click();
  await expect(page.getByRole("button", { name: "In your deck" })).toBeVisible();

  await page.goto("/review");
  await page.getByRole("table", { name: "Decks" }).getByRole("link", { name: /neko/ }).click();
  await page.getByRole("link", { name: /study/i }).click();
  await expect(page.getByText("cat", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: /show answer/i }).click();
  await expect(page.getByText("cat", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /Easy/ }).click();
  await expect(page.getByText("All caught up")).toBeVisible();
});
