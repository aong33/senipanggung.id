/**
 * Simplified Release 1 booking flow.
 *
 * Organizer pays Talent directly. This module records accepted terms and
 * participant attestations only; SeniPanggung.id never handles funds.
 */
export type SimpleBookingStage =
  | "quotation_requested"
  | "quotation_sent"
  | "awaiting_initial_payment"
  | "awaiting_talent_confirmation"
  | "confirmed"
  | "event_in_progress"
  | "event_completed"
  | "fully_completed"
  | "declined"
  | "cancelled";

export type SimplePaymentStage =
  | "not_due"
  | "initial_payment_due"
  | "initial_evidence_submitted"
  | "initial_payment_received"
  | "final_payment_due"
  | "final_evidence_submitted"
  | "fully_received"
  | "payment_issue";

export interface SimpleQuotation {
  id: string;
  version: number;
  bookingId: string;
  organizerId: string;
  talentId: string;
  totalAmount: number;
  initialPaymentAmount: number;
  finalPaymentAmount: number;
  currency: "IDR";
  paymentInstructions: string;
  available: boolean;
  validUntil: string;
  acceptedAt?: string;
  acceptedByOrganizerId?: string;
}

export interface SimpleBookingSnapshot {
  stage: SimpleBookingStage;
  paymentStage: SimplePaymentStage;
  quotation: SimpleQuotation;
  initialPaymentReceived: number;
  finalPaymentReceived: number;
  initialEvidenceSubmitted: boolean;
  finalEvidenceSubmitted: boolean;
  eventCompletedAt?: string;
  eventCompletedByTalentId?: string;
}

function validMoney(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function validateSimpleQuotation(quotation: SimpleQuotation): void {
  if (!quotation.id.trim() || !quotation.bookingId.trim() ||
      !quotation.organizerId.trim() || !quotation.talentId.trim()) {
    throw new Error("Quotation and participant identities are required.");
  }
  if (!Number.isSafeInteger(quotation.version) || quotation.version < 1) {
    throw new Error("Quotation version must be a positive integer.");
  }
  if (quotation.currency !== "IDR") throw new Error("Release 1 supports IDR only.");
  if (!Number.isSafeInteger(quotation.totalAmount) || quotation.totalAmount <= 0 ||
      !validMoney(quotation.initialPaymentAmount) || !validMoney(quotation.finalPaymentAmount)) {
    throw new Error("Quotation amounts must be valid non-negative integer rupiah.");
  }
  if (quotation.initialPaymentAmount + quotation.finalPaymentAmount !== quotation.totalAmount) {
    throw new Error("Initial payment plus final payment must equal the total quotation.");
  }
  if (!quotation.paymentInstructions.trim()) {
    throw new Error("Talent payment instructions are required, including when initial payment is zero.");
  }
  if (!validDate(quotation.validUntil)) throw new Error("Quotation validity must be a real ISO date.");
  if (quotation.initialPaymentAmount === 0 && quotation.finalPaymentAmount !== quotation.totalAmount) {
    throw new Error("A zero-initial-payment quotation makes the full amount payable after the event.");
  }
}

export function acceptSimpleQuotation(input: {
  quotation: SimpleQuotation;
  organizerId: string;
  acceptedAt: string;
  today: string;
}): SimpleBookingSnapshot {
  const { quotation, organizerId, acceptedAt, today } = input;
  validateSimpleQuotation(quotation);
  if (!quotation.available) throw new Error("Talent has not confirmed availability.");
  if (organizerId !== quotation.organizerId) throw new Error("Only the requesting Organizer may accept this quotation.");
  if (!validDate(today) || !acceptedAt.trim() || Number.isNaN(Date.parse(acceptedAt))) {
    throw new Error("A valid acceptance date and timestamp are required.");
  }
  if (today > quotation.validUntil) throw new Error("Quotation has expired.");
  const accepted = { ...quotation, acceptedAt, acceptedByOrganizerId: organizerId };
  return {
    stage: quotation.initialPaymentAmount > 0 ? "awaiting_initial_payment" : "awaiting_talent_confirmation",
    paymentStage: quotation.initialPaymentAmount > 0 ? "initial_payment_due" : "not_due",
    quotation: accepted,
    initialPaymentReceived: 0,
    finalPaymentReceived: 0,
    initialEvidenceSubmitted: false,
    finalEvidenceSubmitted: false,
  };
}

export function submitInitialPaymentEvidence(input: {
  booking: SimpleBookingSnapshot;
  organizerId: string;
  amount: number;
}): SimpleBookingSnapshot {
  const { booking, organizerId, amount } = input;
  if (booking.stage !== "awaiting_initial_payment" && booking.stage !== "awaiting_talent_confirmation") {
    throw new Error("Initial payment evidence is not expected at this booking stage.");
  }
  if (organizerId !== booking.quotation.organizerId) throw new Error("Only the Organizer may submit payment evidence.");
  if (!Number.isSafeInteger(amount) || amount !== booking.quotation.initialPaymentAmount || booking.initialEvidenceSubmitted) {
    throw new Error("Initial payment evidence must match the full agreed initial amount and be submitted once.");
  }
  return { ...booking, stage: "awaiting_talent_confirmation", paymentStage: "initial_evidence_submitted", initialEvidenceSubmitted: true };
}

export function submitFinalPaymentEvidence(input: {
  booking: SimpleBookingSnapshot;
  organizerId: string;
  amount: number;
}): SimpleBookingSnapshot {
  const { booking, organizerId, amount } = input;
  if (booking.stage !== "event_completed" || booking.paymentStage !== "final_payment_due") {
    throw new Error("Final payment evidence is accepted only after the Talent marks the event completed.");
  }
  if (organizerId !== booking.quotation.organizerId) throw new Error("Only the Organizer may submit payment evidence.");
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount !== booking.quotation.finalPaymentAmount) {
    throw new Error("Final payment evidence must match the agreed outstanding balance.");
  }
  return { ...booking, paymentStage: "final_evidence_submitted", finalEvidenceSubmitted: true };
}

export function confirmSimplePaymentReceipt(input: {
  booking: SimpleBookingSnapshot;
  talentId: string;
  paymentPart: "initial" | "final";
  cumulativeConfirmedAmount: number;
}): SimpleBookingSnapshot {
  const { booking, talentId, paymentPart, cumulativeConfirmedAmount } = input;
  if (talentId !== booking.quotation.talentId) throw new Error("Only the assigned Talent may confirm payment receipt.");
  if (!Number.isSafeInteger(cumulativeConfirmedAmount) || cumulativeConfirmedAmount < 0) {
    throw new Error("Confirmed payment amount must be a non-negative integer.");
  }
  if (paymentPart === "initial") {
    const due = booking.quotation.initialPaymentAmount;
    if (due === 0 || !booking.initialEvidenceSubmitted || cumulativeConfirmedAmount !== due) {
      throw new Error("Talent must confirm the full agreed initial payment amount.");
    }
    if (booking.stage !== "awaiting_talent_confirmation") throw new Error("Initial payment is not awaiting confirmation.");
    return {
      ...booking,
      stage: "confirmed",
      paymentStage: "initial_payment_received",
      initialPaymentReceived: cumulativeConfirmedAmount,
    };
  }
  const due = booking.quotation.finalPaymentAmount;
  if (booking.stage !== "event_completed" || booking.paymentStage !== "final_evidence_submitted" || !booking.finalEvidenceSubmitted || cumulativeConfirmedAmount !== due) {
    throw new Error("Final payment can be confirmed only after event completion and for the full agreed balance.");
  }
  return {
    ...booking,
    stage: "fully_completed",
    paymentStage: "fully_received",
    finalPaymentReceived: cumulativeConfirmedAmount,
  };
}

export function confirmZeroInitialPaymentBooking(input: {
  booking: SimpleBookingSnapshot;
  talentId: string;
}): SimpleBookingSnapshot {
  const { booking } = input;
  if (booking.quotation.initialPaymentAmount !== 0 || booking.stage !== "awaiting_talent_confirmation") {
    throw new Error("This booking is not eligible for zero-initial-payment confirmation.");
  }
  if (input.talentId !== booking.quotation.talentId) throw new Error("Only the assigned Talent may confirm the booking.");
  return { ...booking, stage: "confirmed", paymentStage: "not_due" };
}

export function markSimpleEventCompleted(input: {
  booking: SimpleBookingSnapshot;
  talentId: string;
  completedAt: string;
}): SimpleBookingSnapshot {
  const { booking } = input;
  if (booking.stage !== "confirmed" && booking.stage !== "event_in_progress") {
    throw new Error("Only a confirmed booking can be marked event completed.");
  }
  if (input.talentId !== booking.quotation.talentId) throw new Error("Only the assigned Talent may mark the event completed.");
  if (!input.completedAt.trim() || Number.isNaN(Date.parse(input.completedAt))) {
    throw new Error("A valid event completion timestamp is required.");
  }
  const hasBalance = booking.quotation.finalPaymentAmount > 0;
  return {
    ...booking,
    stage: hasBalance ? "event_completed" : "fully_completed",
    paymentStage: hasBalance ? "final_payment_due" : "fully_received",
    eventCompletedAt: input.completedAt,
    eventCompletedByTalentId: input.talentId,
  };
}
