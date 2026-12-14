const { test, expect } = require("@playwright/test");

// Shopper journey: home → shop → product → cart → checkout start.
// Checkout submit needs a real account, so it is not faked here.

test("home page loads and shows the shop", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Play House/i);
  await expect(page.getByRole("link", { name: /shop now/i }).first()).toBeVisible();
});

test("language toggle is gone and the site is English", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: /bangla|বাংলা/i })).toHaveCount(0);
});

test("product listing opens and a product opens", async ({ page }) => {
  await page.goto("/product");
  await expect(page).toHaveURL(/\/product/);

  const firstProduct = page
    .locator('a[href*="/productDetails/"]')
    .first();
  await firstProduct.waitFor({ state: "attached", timeout: 30_000 });
  await firstProduct.click();

  await expect(page).toHaveURL(/\/productDetails\//);
  await expect(page.getByRole("button", { name: /add to cart/i })).toBeVisible();
});

test("price on the product page is one price only, no crossed-out cost", async ({
  page,
}) => {
  await page.goto("/product");
  const firstProduct = page.locator('a[href*="/productDetails/"]').first();
  await firstProduct.waitFor({ state: "attached", timeout: 30_000 });
  await firstProduct.click();
  await expect(page).toHaveURL(/\/productDetails\//);

  const crossed = page.locator(".line-through");
  await expect(crossed).toHaveCount(0);
});

test("cart opens from the navbar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /open cart/i }).click();
  await expect(page.getByText(/your cart/i).first()).toBeVisible();
});

test("login page opens", async ({ page }) => {
  await page.goto("/logIn");
  await expect(page.getByRole("button", { name: /log in/i }).first()).toBeVisible();
});
