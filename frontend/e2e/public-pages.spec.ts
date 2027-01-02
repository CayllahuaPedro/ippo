import { expect, test } from "./support/test";

for (const { path, lang, title, button, invalid } of [
  {
    path: "/",
    lang: "en",
    title: "Read Japanese at the edge of what you know.",
    button: "Join the waitlist",
    invalid: "Enter a valid email address.",
  },
  { path: "/es", lang: "es", title: "Lee japonés al borde de lo que sabes.", button: "Unirme a la lista de espera", invalid: "Escribe un correo válido." },
]) {
  test(`the landing page in ${lang} shows and answers`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

    // Only a hydrated form answers without leaving the page.
    await page.getByRole("textbox").first().fill("not an email");
    await page.getByRole("button", { name: button }).first().click();
    await expect(page.getByText(invalid).first()).toBeVisible();
  });
}

test("the sign-in page sends the learner to Google", async ({ page }) => {
  await page.goto("/sign-in");

  const toGoogle = page.waitForRequest((request) => request.url().startsWith("https://accounts.google.com/"));
  await page.getByRole("button", { name: "Continue with Google" }).click();

  const url = new URL((await toGoogle).url());
  expect(url.searchParams.get("client_id")).toBe("e2e-client-id");
});
