/**
 * Release 1 booking lifecycle.
 *
 * Payment tracking and agreement-copy release are intentionally separate
 * domains. A booking status must never imply that a performance payment was
 * received, settled, held, or disbursed by SeniPanggung.id.
 */
export const bookingStatuses = [
  "draft",
  "inquiry_sent",
  "under_review",
  "negotiating",
  "quotation_sent",
  "quotation_revision",
  "quotation_accepted",
  "agreement_pending",
  "agreement_partially_signed",
  "agreement_executed",
  "confirmed",
  "in_progress",
  "awaiting_completion_confirmation",
  "completion_disputed",
  "completed",
  "rejected",
  "expired",
  "cancelled",
] as const;

export type BookingStatus = (typeof bookingStatuses)[number];

const transitions: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = {
  draft: ["inquiry_sent", "cancelled"],
  inquiry_sent: ["under_review", "rejected", "cancelled"],
  under_review: ["negotiating", "rejected", "cancelled"],
  negotiating: ["quotation_sent", "rejected", "cancelled"],
  quotation_sent: ["quotation_revision", "quotation_accepted", "rejected", "expired", "cancelled"],
  quotation_revision: ["negotiating", "quotation_sent", "rejected", "cancelled"],
  quotation_accepted: ["agreement_pending", "cancelled"],
  agreement_pending: ["agreement_partially_signed", "agreement_executed", "cancelled"],
  agreement_partially_signed: ["agreement_executed", "cancelled"],
  agreement_executed: ["confirmed"],
  confirmed: ["in_progress", "cancelled"],
  in_progress: ["awaiting_completion_confirmation"],
  awaiting_completion_confirmation: ["completed", "completion_disputed"],
  // A completion dispute is not auto-resolved by a booking status transition.
  // Mutual acknowledgement / external resolution must be recorded separately.
  completion_disputed: [],
  completed: [],
  rejected: [],
  expired: [],
  cancelled: [],
};

const terminalStatuses = new Set<BookingStatus>([
  "completed",
  "rejected",
  "expired",
  "cancelled",
]);

export function isBookingStatus(value: string): value is BookingStatus {
  return (bookingStatuses as readonly string[]).includes(value);
}

export function canTransitionBooking(
  from: BookingStatus,
  to: BookingStatus,
): boolean {
  return transitions[from].includes(to);
}

export function getAllowedBookingTransitions(
  from: BookingStatus,
): readonly BookingStatus[] {
  return transitions[from];
}

export function isTerminalBookingStatus(status: BookingStatus): boolean {
  return terminalStatuses.has(status);
}

export function assertBookingTransition(
  from: BookingStatus,
  to: BookingStatus,
): void {
  if (!canTransitionBooking(from, to)) {
    throw new Error(`Invalid booking transition: ${from} -> ${to}`);
  }
}
