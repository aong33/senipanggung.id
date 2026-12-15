import { expect, test } from "@playwright/test";

test("Event Coordinator can navigate the primary workspace", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/SeniPanggung\.id/);

  await page.locator(".side-nav button").filter({ hasText: "Jelajah" }).click();
  await expect(page.getByRole("heading", { name: /Jelajahi/ })).toBeVisible();

  await page.locator(".side-nav button").filter({ hasText: "Panggung Terbuka" }).click();
  await expect(page.getByRole("heading", { name: /Kelola kesempatan tampil/ })).toBeVisible();

  await page.locator(".side-nav button").filter({ hasText: "Booking" }).click();
  await expect(page.getByRole("heading", { name: /Booking/ })).toBeVisible();

  await page.locator(".side-nav button").filter({ hasText: "Pesan" }).click();
  await expect(page.getByRole("heading", { name: /Pesan/ })).toBeVisible();

  await page.locator(".side-nav button").filter({ hasText: "Profil" }).click();
  await expect(page.getByRole("heading", { name: /Profil Organisasi/ })).toBeVisible();
});

test("Talent availability uses the custom date range picker and Admin remains reachable", async ({ page }) => {
  await page.goto("/");

  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();

  await page.locator(".side-nav button").filter({ hasText: "Kalender" }).click();
  await expect(page.getByRole("heading", { name: /Kalender/ })).toBeVisible();
  await page.getByRole("button", { name: /Tambah jadwal/ }).click();

  const modal = page.locator(".action-modal");
  await expect(modal.locator(".booking-date-picker")).toHaveCount(2);
  await expect(modal.locator('input[type="date"]')).toHaveCount(0);
  await expect(modal.getByRole("heading", { name: /Tambah jadwal/ })).toBeVisible();

  await modal.getByRole("button", { name: "×" }).click();

  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Admin/ }).click();
  await expect(page.getByRole("heading", { name: /Admin/ })).toBeVisible();
});

test("mobile layout does not introduce horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page.locator(".mobile-nav")).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});
