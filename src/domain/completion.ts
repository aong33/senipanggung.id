/**
 * Release 1 event completion and review eligibility.
 * Each party confirms independently; an Admin cannot substitute either party.
 */
export type CompletionPartyRole = "organizer" | "talent";
export interface CompletionConfirmation {
  id: string;
  bookingId: string;
  userId: string;
  role: CompletionPartyRole;
  confirmedAt: string;
}
export interface CompletionDispute {
  id: string;
  bookingId: string;
  openedBy: string;
  reason: string;
  openedAt: string;
  status: "open" | "resolved_by_mutual_acknowledgement" | "external_process";
}
export function isBookingCompleted(input: {
  bookingId: string;
  organizerUserId: string;
  talentUserId: string;
  confirmations: readonly CompletionConfirmation[];
}): boolean {
  if (!input.organizerUserId || !input.talentUserId || input.organizerUserId === input.talentUserId) return false;
  const records = input.confirmations.filter(item => item.bookingId === input.bookingId);
  return records.some(item => item.role === "organizer" && item.userId === input.organizerUserId) &&
    records.some(item => item.role === "talent" && item.userId === input.talentUserId);
}
export function canSubmitReview(input: {
  bookingId: string;
  reviewerUserId: string;
  organizerUserId: string;
  talentUserId: string;
  confirmations: readonly CompletionConfirmation[];
}): boolean {
  const eligibleParty = input.reviewerUserId === input.organizerUserId || input.reviewerUserId === input.talentUserId;
  return eligibleParty && isBookingCompleted(input);
}
export function assertCompletionConfirmationAllowed(input: {
  bookingId: string;
  actorUserId: string;
  actorRole: CompletionPartyRole | "admin";
  organizerUserId: string;
  talentUserId: string;
}): void {
  const expected = input.actorRole === "organizer" ? input.organizerUserId :
    input.actorRole === "talent" ? input.talentUserId : null;
  if (!expected || input.actorUserId !== expected) {
    throw new Error("Only the actual Organizer or Talent party may submit their own completion confirmation.");
  }
}
