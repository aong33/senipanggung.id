import test from "node:test";
import assert from "node:assert/strict";
import {
  acceptSimpleQuotation, confirmSimplePaymentReceipt, confirmZeroInitialPaymentBooking,
  markSimpleEventCompleted, submitFinalPaymentEvidence, submitInitialPaymentEvidence, validateSimpleQuotation,
  type SimpleQuotation,
} from "../../src/domain/simple-booking-flow";

const base: SimpleQuotation = {
  id: "Q-1", version: 1, bookingId: "B-1", organizerId: "O-1", talentId: "T-1",
  totalAmount: 10000000, initialPaymentAmount: 3000000, finalPaymentAmount: 7000000,
  currency: "IDR", paymentInstructions: "Transfer to Talent account", available: true,
  validUntil: "2027-01-31",
};

test("quotation requires valid payment instructions and a balanced initial/final split", () => {
  validateSimpleQuotation(base);
  assert.throws(() => validateSimpleQuotation({ ...base, finalPaymentAmount: 6000000 }));
  assert.throws(() => validateSimpleQuotation({ ...base, paymentInstructions: " " }));
});

test("standard booking is confirmed only after Talent confirms the full initial payment", () => {
  const accepted = acceptSimpleQuotation({ quotation: base, organizerId: "O-1", acceptedAt: "2026-12-23T10:00:00Z", today: "2026-12-23" });
  assert.equal(accepted.stage, "awaiting_initial_payment");
  const evidence = submitInitialPaymentEvidence({ booking: accepted, organizerId: "O-1", amount: 3000000 });
  assert.equal(evidence.stage, "awaiting_talent_confirmation");
  assert.throws(() => confirmSimplePaymentReceipt({ booking: evidence, talentId: "O-1", paymentPart: "initial", cumulativeConfirmedAmount: 3000000 }));
  const confirmed = confirmSimplePaymentReceipt({ booking: evidence, talentId: "T-1", paymentPart: "initial", cumulativeConfirmedAmount: 3000000 });
  assert.equal(confirmed.stage, "confirmed");
});

test("zero initial payment is allowed only when Talent explicitly offers it", () => {
  const zero = { ...base, initialPaymentAmount: 0, finalPaymentAmount: base.totalAmount };
  const accepted = acceptSimpleQuotation({ quotation: zero, organizerId: "O-1", acceptedAt: "2026-12-23T10:00:00Z", today: "2026-12-23" });
  assert.equal(accepted.stage, "awaiting_talent_confirmation");
  assert.equal(confirmZeroInitialPaymentBooking({ booking: accepted, talentId: "T-1" }).stage, "confirmed");
  assert.throws(() => confirmZeroInitialPaymentBooking({ booking: accepted, talentId: "O-1" }));
});

test("Talent marks event completed and final payment closes booking only after receipt confirmation", () => {
  const accepted = acceptSimpleQuotation({ quotation: base, organizerId: "O-1", acceptedAt: "2026-12-23T10:00:00Z", today: "2026-12-23" });
  const evidence = submitInitialPaymentEvidence({ booking: accepted, organizerId: "O-1", amount: 3000000 });
  const confirmed = confirmSimplePaymentReceipt({ booking: evidence, talentId: "T-1", paymentPart: "initial", cumulativeConfirmedAmount: 3000000 });
  const eventDone = markSimpleEventCompleted({ booking: confirmed, talentId: "T-1", completedAt: "2027-01-05T12:00:00Z" });
  assert.equal(eventDone.stage, "event_completed");
  assert.equal(eventDone.paymentStage, "final_payment_due");
  const finalEvidence = submitFinalPaymentEvidence({ booking: eventDone, organizerId: "O-1", amount: 7000000 });
  const closed = confirmSimplePaymentReceipt({ booking: finalEvidence, talentId: "T-1", paymentPart: "final", cumulativeConfirmedAmount: 7000000 });
  assert.equal(closed.stage, "fully_completed");
  assert.equal(closed.paymentStage, "fully_received");
});

test("zero initial payment leaves the full amount due after the event", () => {
  const zeroInitial = { ...base, initialPaymentAmount: 0, finalPaymentAmount: base.totalAmount };
  const accepted = acceptSimpleQuotation({ quotation: zeroInitial, organizerId: "O-1", acceptedAt: "2026-12-23T10:00:00Z", today: "2026-12-23" });
  const confirmed = confirmZeroInitialPaymentBooking({ booking: accepted, talentId: "T-1" });
  const done = markSimpleEventCompleted({ booking: confirmed, talentId: "T-1", completedAt: "2027-01-05T12:00:00Z" });
  assert.equal(done.stage, "event_completed");
});
