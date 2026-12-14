import { expect, test, type Page } from "@playwright/test";

const eventDate = "2027-03-18";
const requestOne = "Move the performance schedule to 19:00 and extend the set to 90 minutes.";
const requestTwo = "Change the performance location to the main ballroom.";

async function createBooking(page: Page, eventName = "Playwright QA Gala") {
  await page.goto("/");
  await page.getByRole("button", { name: /Tanya jadwal & booking/i }).first().click();

  await page.getByPlaceholder("Contoh: Corporate Gala Night").fill(eventName);
  await page.getByLabel(/Tanggal acara/).fill(eventDate);
  await page.getByPlaceholder(/Ceritakan jenis acara/).fill(
    "Demo-only acceptance test. No real booking, payment, or contract is created.",
  );
  await page.getByRole("button", { name: /Kirim inquiry/ }).click();

  await expect(page.getByText("Inquiry demo ditambahkan ke simulasi lokal.")).toBeVisible();
  await openBooking(page);
}

async function openBooking(page: Page) {
  const mobileBooking = page.locator(".mobile-nav button").filter({ hasText: "Booking" }).first();
  if (await mobileBooking.isVisible()) {
    await mobileBooking.click();
  } else {
    await page.locator(".side-nav button").filter({ hasText: "Booking" }).first().click();
  }
  const detailButton = page.getByRole("button", { name: /Detail/ }).first();
  await expect(detailButton).toBeVisible();
  await detailButton.click();
  await expect(page.getByText("BOOKING DETAIL · LOCAL PREVIEW")).toBeVisible();
}

async function closeBooking(page: Page) {
  const backdrop = page.locator(".modal-backdrop").last();
  if (await backdrop.isVisible()) {
    // The modal's close icon is positioned outside the viewport in the booking panel.
    // Clicking the backdrop is the UI's supported close interaction.
    await backdrop.click({ position: { x: 8, y: 8 } });
  }
}

async function switchRoleAndOpenBooking(page: Page, role: "Talent" | "Event Coordinator") {
  await closeBooking(page);
  await page.locator(".role-switch > button").click();
  await page.getByRole("button", { name: role, exact: true }).click();
  await openBooking(page);
}

async function submitChangeRequest(page: Page, detail: string) {
  await page
    .getByPlaceholder("Jelaskan tanggal atau detail baru, atau alasan pembatalan...")
    .fill(detail);
  await page.getByRole("button", { name: "Kirim permintaan", exact: true }).click();
  await expect(page.getByText(detail)).toBeVisible();
}

async function moveTalentBookingToQuotation(page: Page) {
  await page.getByRole("button", { name: "Move to review (demo)" }).click();
  await page.getByRole("button", { name: "Start negotiation (demo)" }).click();
  await page.getByRole("button", { name: "Send quotation preview" }).click();
  await expect(page.getByRole("button", { name: "Accept quotation preview" })).toBeVisible();
}

test.describe("SeniPanggung booking workflow – frontend local preview", () => {
  test("TC-01: Event Coordinator creates an inquiry and opens the booking", async ({ page }) => {
    await createBooking(page, "TC01 Inquiry Creation");
    await expect(page.getByRole("heading", { name: "TC01 Inquiry Creation" })).toBeVisible();
    await expect(page.getByText("Nadhira Jazz Collective")).toBeVisible();
    await expect(page.getByText("INQUIRY SENT")).toBeVisible();
  });

  test("TC-02/03/05/06/07/08: approved changes require every impact review before quotation and SPK progression", async ({ page }) => {
    await createBooking(page, "TC08 Multiple Change Review");

    // Empty details must be rejected without creating a request.
    await page.getByRole("button", { name: "Kirim permintaan", exact: true }).click();
    await expect(page.getByText("Jelaskan perubahan yang diajukan terlebih dahulu.")).toBeVisible();
    await expect(page.getByText("Belum ada permintaan perubahan atau pembatalan.")).toBeVisible();

    await submitChangeRequest(page, requestOne);
    await submitChangeRequest(page, requestTwo);
    await closeBooking(page);

    // The other party approves both requests.
    await page.locator(".role-switch > button").click();
    await page.getByRole("button", { name: "Talent", exact: true }).click();
    await openBooking(page);
    await expect(page.getByText("Menunggu").first()).toBeVisible();
    await page.getByRole("button", { name: "Setujui", exact: true }).first().click();
    await page.getByRole("button", { name: "Setujui", exact: true }).click();
    await expect(page.getByText("Disetujui").first()).toBeVisible();

    // Progress the talent-side demo workflow to quotation_sent.
    await moveTalentBookingToQuotation(page);
    await closeBooking(page);

    // Event Coordinator cannot accept quotation while approved changes remain unreviewed.
    await page.locator(".role-switch > button").click();
    await page.getByRole("button", { name: "Event Coordinator", exact: true }).click();
    await openBooking(page);

    // Review only the first approved request: the second must continue to block.
    await page.getByRole("button", { name: "Tinjau quotation", exact: true }).first().click();
    await page.getByRole("button", { name: "Accept quotation preview" }).click();
    await expect(
      page.getByText("Tinjauan dampak wajib diselesaikan sebelum quotation diterima atau proses SPK dilanjutkan."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept quotation preview" })).toBeVisible();

    // Review the remaining approved request, then quotation and SPK progression are allowed.
    await page.getByRole("button", { name: "Koordinasi produksi", exact: true }).click();
    await page.getByRole("button", { name: "Accept quotation preview" }).click();
    await expect(page.getByRole("button", { name: "Continue to SPK review" })).toBeVisible();
    await page.getByRole("button", { name: "Continue to SPK review" }).click();
    await expect(page.getByText("SPK review state ditampilkan; tidak ada permintaan tanda tangan dikirim.")).toBeVisible();
  });

  test("TC-04: rejected change request remains rejected and does not expose impact review", async ({ page }) => {
    await createBooking(page, "TC04 Rejected Change");
    await submitChangeRequest(page, "Please cancel the requested schedule change.");
    await closeBooking(page);

    await page.locator(".role-switch > button").click();
    await page.getByRole("button", { name: "Talent", exact: true }).click();
    await openBooking(page);

    await page.getByRole("button", { name: "Tolak", exact: true }).click();
    await expect(page.getByText("Ditolak")).toBeVisible();
    await expect(page.getByText("Impact review")).toHaveCount(0);
  });

  test("TC-09/10: role switching preserves the local booking and activity history", async ({ page }) => {
    await createBooking(page, "TC10 Activity History");
    await expect(page.getByText("INQUIRY_SENT")).toBeVisible();

    await closeBooking(page);
    await page.locator(".role-switch > button").click();
    await page.getByRole("button", { name: "Talent", exact: true }).click();
    await openBooking(page);
    await expect(page.getByText("TC10 Activity History")).toBeVisible();
    await expect(page.getByText("INQUIRY_SENT")).toBeVisible();

    await closeBooking(page);
    await page.locator(".role-switch > button").click();
    await page.getByRole("button", { name: "Event Coordinator", exact: true }).click();
    await openBooking(page);
    await expect(page.getByText("TC10 Activity History")).toBeVisible();
  });

  test("TC-11: booking detail remains within a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await createBooking(page, "TC11 Mobile Layout");

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
    await expect(page.getByText("Change & cancellation requests")).toBeVisible();
    await expect(page.getByPlaceholder("Jelaskan tanggal atau detail baru, atau alasan pembatalan...")).toBeVisible();
  });

  test("TC-12: demo booking state is session-only and is not persisted after refresh", async ({ page }) => {
    await createBooking(page, "TC12 Session Only");
    await page.reload();
    await openBooking(page);
    await expect(page.getByText("Belum ada booking")).toBeVisible();
  });
});
