/**
 * Release 1 agreement execution and copy-release gates.
 * Signature execution and platform distribution of the executed copy are
 * separate events. Provider evidence must be verified server-side.
 */
export type BookingPartyRole = "organizer" | "talent";
export interface AgreementVersion {
  id: string;
  bookingId: string;
  version: number;
  documentSha256: string;
  createdAt: string;
  status: "draft" | "awaiting_signatures" | "executed" | "superseded";
}
export interface AgreementSignature {
  id: string;
  agreementVersionId: string;
  bookingId: string;
  signerUserId: string;
  signerRole: BookingPartyRole;
  signedAt: string;
  providerEnvelopeId: string;
  providerEvidenceReference: string;
}
export interface AgreementCopyRelease {
  id: string;
  agreementVersionId: string;
  bookingId: string;
  releasedToOrganizerAt: string;
  releasedToTalentAt: string;
  releaseMilestoneId: string;
  qualifyingPaymentSnapshotId: string;
}
export function isAgreementExecuted(input: {
  agreement: AgreementVersion;
  signatures: readonly AgreementSignature[];
  organizerUserId: string;
  talentUserId: string;
}): boolean {
  if (input.agreement.status !== "executed" || !input.organizerUserId || !input.talentUserId || input.organizerUserId === input.talentUserId) return false;
  const matching = input.signatures.filter(signature =>
    signature.bookingId === input.agreement.bookingId &&
    signature.agreementVersionId === input.agreement.id &&
    signature.providerEnvelopeId.trim() !== "" &&
    signature.providerEvidenceReference.trim() !== ""
  );
  return matching.some(s => s.signerRole === "organizer" && s.signerUserId === input.organizerUserId) &&
    matching.some(s => s.signerRole === "talent" && s.signerUserId === input.talentUserId);
}
export function canReleaseExecutedAgreementCopy(input: {
  agreement: AgreementVersion;
  signatures: readonly AgreementSignature[];
  organizerUserId: string;
  talentUserId: string;
  designatedReleaseMilestoneId: string;
  paymentSnapshot: { milestoneId: string; status: string; eligibleForAgreementCopyRelease: boolean };
}): boolean {
  return isAgreementExecuted(input) &&
    input.paymentSnapshot.milestoneId === input.designatedReleaseMilestoneId &&
    input.paymentSnapshot.status === "received" &&
    input.paymentSnapshot.eligibleForAgreementCopyRelease;
}
export function assertAgreementCopyReleaseEligible(input: Parameters<typeof canReleaseExecutedAgreementCopy>[0]): void {
  if (!canReleaseExecutedAgreementCopy(input)) {
    throw new Error("Executed agreement copy cannot be released until both parties signed and the designated milestone is fully Talent-confirmed.");
  }
}
