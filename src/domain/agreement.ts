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
  const { agreement, signatures, organizerUserId, talentUserId } = input;
  if (agreement.status !== "executed" || !agreement.id.trim() || !agreement.bookingId.trim() ||
      !Number.isSafeInteger(agreement.version) || agreement.version < 1 ||
      !/^[a-f0-9]{64}$/i.test(agreement.documentSha256) ||
      !agreement.createdAt.trim() || Number.isNaN(Date.parse(agreement.createdAt)) ||
      !organizerUserId || !talentUserId || organizerUserId === talentUserId) return false;
  const matching = signatures.filter(signature =>
    signature.bookingId === agreement.bookingId && signature.agreementVersionId === agreement.id
  );
  if (new Set(matching.map(signature => signature.id)).size !== matching.length ||
      matching.some(signature => !signature.id.trim() || !signature.providerEnvelopeId.trim() ||
        !signature.providerEvidenceReference.trim() || !signature.signedAt.trim() ||
        Number.isNaN(Date.parse(signature.signedAt)))) return false;
  const organizer = matching.filter(s => s.signerRole === "organizer" && s.signerUserId === organizerUserId);
  const talent = matching.filter(s => s.signerRole === "talent" && s.signerUserId === talentUserId);
  return organizer.length === 1 && talent.length === 1 &&
    organizer[0].providerEnvelopeId === talent[0].providerEnvelopeId;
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
