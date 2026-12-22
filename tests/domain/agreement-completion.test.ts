import test from "node:test";
import assert from "node:assert/strict";
import { isAgreementExecuted, canReleaseExecutedAgreementCopy } from "../../src/domain/agreement";
import { canSubmitReview, isBookingCompleted, assertCompletionConfirmationAllowed } from "../../src/domain/completion";

const agreement = { id: "AGR-V1", bookingId: "B-1", version: 1, documentSha256: "a".repeat(64), createdAt: "2026-12-21T09:00:00Z", status: "executed" as const };
const signatures = [
  { id: "S-1", agreementVersionId: "AGR-V1", bookingId: "B-1", signerUserId: "ORG-1", signerRole: "organizer" as const, signedAt: "2026-12-21T10:00:00Z", providerEnvelopeId: "ENV-1", providerEvidenceReference: "EV-1" },
  { id: "S-2", agreementVersionId: "AGR-V1", bookingId: "B-1", signerUserId: "TAL-1", signerRole: "talent" as const, signedAt: "2026-12-21T10:01:00Z", providerEnvelopeId: "ENV-1", providerEvidenceReference: "EV-2" },
];

test("agreement requires both actual parties' signatures for the same immutable version", () => {
  assert.equal(isAgreementExecuted({ agreement, signatures, organizerUserId: "ORG-1", talentUserId: "TAL-1" }), true);
  assert.equal(isAgreementExecuted({ agreement, signatures: signatures.slice(0, 1), organizerUserId: "ORG-1", talentUserId: "TAL-1" }), false);
  assert.equal(isAgreementExecuted({ agreement, signatures, organizerUserId: "ORG-OTHER", talentUserId: "TAL-1" }), false);
});

test("executed copy release requires both signatures and designated fully received milestone", () => {
  const base = { agreement, signatures, organizerUserId: "ORG-1", talentUserId: "TAL-1", designatedReleaseMilestoneId: "M-1" };
  assert.equal(canReleaseExecutedAgreementCopy({ ...base, paymentSnapshot: { milestoneId: "M-1", status: "partially_received", eligibleForAgreementCopyRelease: false } }), false);
  assert.equal(canReleaseExecutedAgreementCopy({ ...base, paymentSnapshot: { milestoneId: "M-2", status: "received", eligibleForAgreementCopyRelease: true } }), false);
  assert.equal(canReleaseExecutedAgreementCopy({ ...base, paymentSnapshot: { milestoneId: "M-1", status: "received", eligibleForAgreementCopyRelease: true } }), true);
});

test("completion requires independent confirmations by Organizer and Talent", () => {
  const confirmations = [
    { id: "C-1", bookingId: "B-1", userId: "ORG-1", role: "organizer" as const, confirmedAt: "2026-12-21T10:00:00Z" },
  ];
  assert.equal(isBookingCompleted({ bookingId: "B-1", organizerUserId: "ORG-1", talentUserId: "TAL-1", confirmations }), false);
  assert.equal(canSubmitReview({ bookingId: "B-1", reviewerUserId: "ORG-1", organizerUserId: "ORG-1", talentUserId: "TAL-1", confirmations }), false);
  assert.throws(() => assertCompletionConfirmationAllowed({ bookingId: "B-1", actorUserId: "ADMIN", actorRole: "admin", organizerUserId: "ORG-1", talentUserId: "TAL-1" }));
  const both = [...confirmations, { id: "C-2", bookingId: "B-1", userId: "TAL-1", role: "talent" as const, confirmedAt: "2026-12-21T10:01:00Z" }];
  assert.equal(isBookingCompleted({ bookingId: "B-1", organizerUserId: "ORG-1", talentUserId: "TAL-1", confirmations: both }), true);
  assert.equal(canSubmitReview({ bookingId: "B-1", reviewerUserId: "TAL-1", organizerUserId: "ORG-1", talentUserId: "TAL-1", confirmations: both }), true);
  assert.equal(canSubmitReview({ bookingId: "B-1", reviewerUserId: "ADMIN", organizerUserId: "ORG-1", talentUserId: "TAL-1", confirmations: both }), false);
});


test("agreement execution rejects malformed hashes, duplicate signers and mismatched provider envelopes", () => {
  assert.equal(isAgreementExecuted({
    agreement: { ...agreement, documentSha256: "hash" }, signatures,
    organizerUserId: "ORG-1", talentUserId: "TAL-1",
  }), false);
  assert.equal(isAgreementExecuted({
    agreement, signatures: [...signatures, { ...signatures[0], id: "S-3" }],
    organizerUserId: "ORG-1", talentUserId: "TAL-1",
  }), false);
  assert.equal(isAgreementExecuted({
    agreement, signatures: [signatures[0], { ...signatures[1], providerEnvelopeId: "ENV-2" }],
    organizerUserId: "ORG-1", talentUserId: "TAL-1",
  }), false);
});

test("completion rejects duplicate confirmations and invalid confirmation timestamps", () => {
  const duplicate = [
    { id: "C-1", bookingId: "B-1", userId: "ORG-1", role: "organizer" as const, confirmedAt: "2026-12-21T10:00:00Z" },
    { id: "C-2", bookingId: "B-1", userId: "ORG-1", role: "organizer" as const, confirmedAt: "2026-12-21T10:01:00Z" },
    { id: "C-3", bookingId: "B-1", userId: "TAL-1", role: "talent" as const, confirmedAt: "2026-12-21T10:02:00Z" },
  ];
  assert.equal(isBookingCompleted({ bookingId: "B-1", organizerUserId: "ORG-1", talentUserId: "TAL-1", confirmations: duplicate }), false);
  const invalid = [
    { id: "C-1", bookingId: "B-1", userId: "ORG-1", role: "organizer" as const, confirmedAt: "not-a-date" },
    { id: "C-2", bookingId: "B-1", userId: "TAL-1", role: "talent" as const, confirmedAt: "2026-12-21T10:02:00Z" },
  ];
  assert.equal(isBookingCompleted({ bookingId: "B-1", organizerUserId: "ORG-1", talentUserId: "TAL-1", confirmations: invalid }), false);
});
