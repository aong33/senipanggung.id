import { expect, test } from "@playwright/test";

const appUrl = process.env.BASE_URL ?? "/";

async function openApp(page: import("@playwright/test").Page) {
  await page.goto(appUrl, { waitUntil: "domcontentloaded" });
  const navSelector = await page.evaluate(() => window.innerWidth <= 640 ? ".mobile-nav button" : ".side-nav button");
  await page.locator(navSelector).first().waitFor({ state: "visible" });
  await page.waitForTimeout(250);
}

test("Event Coordinator can navigate the primary workspace", async ({ page }) => {
  await openApp(page);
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
  await openApp(page);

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
  await openApp(page);

  await expect(page.locator(".mobile-nav")).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});

test("event budget fields format amounts using Indonesian thousand separators", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: /Buat Event/ }).click();

  const budget = page.getByLabel("Budget talent (Rp)");
  await budget.fill("45000000");
  await expect(budget).toHaveValue("45.000.000");
});

test("Booking Inquiry uses the custom calendar and Indonesian budget formatting", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: /Tanya Jadwal & Booking/ }).first().click();

  const modal = page.locator(".action-modal");
  await expect(modal.locator(".booking-date-picker")).toHaveCount(1);
  await expect(modal.locator('input[type="date"]')).toHaveCount(0);

  const budget = page.getByLabel("Budget talent (Rp)");
  await budget.fill("15000000");
  await expect(budget).toHaveValue("15.000.000");
});


test("advanced discovery filters change the talent results", async ({ page }) => {
  await openApp(page);
  await page.locator(".side-nav button").filter({ hasText: "Jelajah" }).click();
  await page.getByRole("button", { name: /Filter lanjutan/ }).click();
  await page.locator(".advanced-filters select").nth(1).selectOption("Di bawah Rp5 juta");
  await expect(page.getByText("2 talenta ditemukan")).toBeVisible();
  await page.getByRole("button", { name: /Reset filter lanjutan/ }).click();
  await expect(page.getByText("10 talenta ditemukan")).toBeVisible();
});

test("inspiration feed tabs show different curated talent content", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Event Idea" }).click();
  await expect(page.getByText("Kurasi konsep acara dan talenta yang cocok.")).toBeVisible();
  await expect(page.getByText("Laras Kencana").first()).toBeVisible();
  await page.locator(".section-head .tabs button").filter({ hasText: "Mengikuti" }).click();
  await expect(page.getByText("Karya terbaru dari talent yang kamu ikuti.")).toBeVisible();
  await page.locator(".section-head .tabs button").filter({ hasText: "Untukmu" }).click();
  await page.locator(".feed-card").first().getByRole("button", { name: /Ikuti/ }).click();
  await page.locator(".section-head .tabs button").filter({ hasText: "Mengikuti" }).click();
  await expect(page.locator(".feed-card").filter({ hasText: "Nadhira Jazz Collective" })).toBeVisible();
});

test("Booking baru opens the event creation flow instead of a warning toast", async ({ page }) => {
  await openApp(page);
  await page.locator(".side-nav button").filter({ hasText: "Booking" }).click();
  await page.getByRole("button", { name: /Buat event \/ booking/ }).click();
  await expect(page.locator(".action-modal")).toBeVisible();
  await expect(page.locator(".action-modal")).toContainText(/Buat event|Event baru/i);
  await expect(page.locator(".toast")).toHaveCount(0);
});

test("Organizer can edit and save a local profile draft", async ({ page }) => {
  await openApp(page);
  await page.locator(".side-nav button").filter({ hasText: "Profil" }).click();
  await page.getByRole("button", { name: /Edit profil/ }).click();
  const name = page.getByLabel("Nama organisasi");
  await expect(name).toBeVisible();
  await name.fill("Batavia Gala Production Updated");
  await page.getByRole("button", { name: "Simpan draft profil" }).click();
  await expect(page.getByRole("heading", { name: "Batavia Gala Production Updated" })).toBeVisible();
});

test("Talent can add a performance category from the Talent profile menu", async ({ page }) => {
  await openApp(page);
  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();
  await page.locator(".side-nav button").filter({ hasText: "Profil" }).click();
  await page.getByRole("button", { name: /Edit profil/ }).click();
  await page.getByPlaceholder("Contoh: Puppet Theatre").fill("Puppet Theatre");
  await page.getByRole("button", { name: /Tambah kategori talent/ }).click();
  await expect(page.locator(".talent-category-manager")).toContainText("Kategori tambahan dikelola dari menu Talent");
});


test("Talent can upload portfolio media and select works for the public page", async ({ page }) => {
  await openApp(page);
  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();
  await page.locator(".side-nav button").filter({ hasText: "Studio" }).click();
  await page.getByRole("button", { name: /Tambah karya/ }).click();
  await page.getByLabel("Judul karya").fill("Live test showcase");
  await page.getByLabel("Deskripsi / caption").fill("Test portfolio upload from browser.");
  await page.locator(".studio-media-picker input[type=file]").setInputFiles({
    name: "stage.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=", "base64"),
  });
  await expect(page.locator(".studio-media-preview-grid img")).toBeVisible();
  await page.getByRole("button", { name: "Simpan karya" }).click();
  const card = page.locator(".portfolio-manager-card").filter({ hasText: "Live test showcase" });
  await expect(card).toBeVisible();
  await card.getByLabel("Tampilkan di profil publik").check();
  await page.getByRole("tab", { name: "Halaman publik" }).click();
  await expect(page.locator(".artist-public-work").filter({ hasText: "Live test showcase" })).toBeVisible();
});

test("Talent profile editor selects portfolio works for its public media gallery", async ({ page }) => {
  await openApp(page);
  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();
  await page.locator(".side-nav button").filter({ hasText: "Profil" }).click();
  await page.getByRole("button", { name: /Edit profil/ }).click();
  await page.locator(".profile-gallery-picker label").nth(2).locator("input").check();
  await page.getByRole("button", { name: /Pratinjau publik/ }).click();
  await expect(page.locator(".profile-preview-work-list")).toContainText("Wedding at The Langham");
});

test("Talent can create Story and access the private archive panel", async ({ page }) => {
  await openApp(page);
  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();
  await page.locator(".side-nav button").filter({ hasText: "Studio" }).click();
  await page.getByRole("tab", { name: "Story & Arsip" }).click();
  await expect(page.getByText("Story hanya dapat dilihat followers selama 24 jam.")).toBeVisible();
  await page.getByRole("button", { name: /Arsip/ }).click();
  await expect(page.getByText("Story yang melewati 24 jam akan tersimpan di sini.")).toBeVisible();
});

test("Talent cannot create an event or booking", async ({ page }) => {
  await openApp(page);
  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();
  await page.locator(".side-nav button").filter({ hasText: "Booking" }).click();
  await expect(page.getByRole("button", { name: /Buat event \/ booking/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Booking/ })).toBeVisible();
});

test("Talent can share a public profile preview with a scannable QR link", async ({ page }) => {
  await openApp(page);
  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();
  await page.locator(".side-nav button").filter({ hasText: "Studio" }).click();
  await page.getByRole("tab", { name: "Halaman publik" }).click();
  await page.getByRole("button", { name: /Bagikan profil/ }).click();
  await expect(page.getByRole("heading", { name: "QR Code profil talent" })).toBeVisible();
  await expect(page.locator(".profile-qr-image")).toHaveAttribute("src", /api\.qrserver\.com/);
  const sharedUrl = new URL(page.url());
  sharedUrl.searchParams.set("profile", "nadhira-jazz-collective");
  await page.goto(sharedUrl.toString(), { waitUntil: "domcontentloaded" });
  await expect(page.locator(".artist-public-page")).toBeVisible();
  await expect(page.locator(".studio-tabs")).toBeHidden();
  await expect(page.locator(".topbar")).toBeHidden();
});


test("Organizer can view Stories only from followed talents", async ({ page }) => {
  await openApp(page);
  const stories = page.locator(".story-row .story");
  await expect(stories.filter({ hasText: "Laras" })).toBeVisible();
  await expect(stories.filter({ hasText: "Rizal" })).toBeVisible();
  await stories.filter({ hasText: "Laras" }).click();
  await expect(page.locator(".social-story-viewer")).toContainText("Laras Kencana");
  await page.locator(".social-story-viewer .close-modal").click();
  await page.locator(".feed-card").filter({ hasText: "Rizal Jazz Collective" }).getByRole("button", { name: "Mengikuti" }).click();
  await expect(stories.filter({ hasText: "Rizal" })).toHaveCount(0);
});


test("Talent home Share your work modal accepts media and adds a permanent portfolio post", async ({ page }) => {
  await openApp(page);
  await page.locator(".role-switch > button").click();
  await page.locator(".role-menu").getByRole("button", { name: /^Talent/ }).click();
  await page.getByRole("button", { name: /Unggah karya/ }).click();
  await expect(page.getByRole("heading", { name: /Bagikan karya/ })).toBeVisible();
  await page.locator(".upload-placeholder input[type=file]").setInputFiles({
    name: "showcase.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=", "base64"),
  });
  await page.getByLabel("Caption").fill("Live showcase from Talent Home");
  await page.getByRole("button", { name: /Preview & simpan ke portofolio/ }).click();
  await expect(page.getByRole("heading", { name: /Talent Studio/ })).toBeVisible();
  await expect(page.locator(".portfolio-manager-card").filter({ hasText: "Live showcase from Talent Home" })).toBeVisible();
});
