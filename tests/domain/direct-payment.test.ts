import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateMilestoneSnapshot, confirmTalentReceipt, createTransfer, recordPaymentReversal,
  rejectTransferEvidence, rupiah, type PaymentMilestone, type PaymentTransfer, type TransferEvidence,
} from "../../src/domain/direct-payment";

const milestone: PaymentMilestone = {
  id: "M-1", bookingId: "B-1", organizerId: "ORG-1", talentId: "TAL-1", currency: "IDR", title: "Agreement release milestone",
  amount: rupiah(10_000_000), dueDate: "2026-12-30", isAgreementCopyReleaseMilestone: true,
};
const evidence: TransferEvidence = {
  id: "E-1", fileName: "transfer.png", mimeType: "image/png", sizeBytes: 1024, storageObjectKey: "private/B-1/E-1",
};
function transfer(id = "T-1"): PaymentTransfer {
  return {
    id, bookingId: "B-1", milestoneId: "M-1", currency: "IDR", amount: rupiah(10_000_000),
    submittedByOrganizerId: "ORG-1", submittedAt: "2026-12-21T09:00:00Z",
    evidence: [evidence], receipts: [], status: "evidence_submitted",
  };
}

test("rejects non-integer, zero and negative rupiah amounts", () => {
  for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => rupiah(amount));
  }
});

test("requires evidence and validates one transfer against one milestone", () => {
  assert.throws(() => createTransfer({ transfer: { ...transfer(), evidence: [] }, milestone, existingTransfers: [] }));
  assert.throws(() => createTransfer({ transfer: { ...transfer(), milestoneId: "M-2" }, milestone, existingTransfers: [] }));
});

test("requires Talent split-payment consent for a second transfer on a milestone", () => {
  const first = { ...transfer(), amount: rupiah(4_000_000) };
  const secondWithoutConsent = { ...transfer("T-2"), amount: rupiah(6_000_000) };
  assert.throws(() => createTransfer({ transfer: secondWithoutConsent, milestone, existingTransfers: [first] }));
  const second = { ...secondWithoutConsent, splitPaymentConsentId: "CONSENT-1" };
  assert.doesNotThrow(() => createTransfer({
    transfer: second, milestone, existingTransfers: [first],
    splitConsent: { id: "CONSENT-1", bookingId: "B-1", milestoneId: "M-1", talentId: "TAL-1", organizerId: "ORG-1", approvedAt: "2026-12-21T09:00:00Z" },
  }));
});

test("Talent confirmation is capped at transfer amount and never Organizer confirmation", () => {
  const submitted = transfer();
  assert.throws(() => confirmTalentReceipt({ transfer: submitted, milestone, talentId: "ORG-1", amount: 1, confirmedAt: "2026-12-21T10:00:00Z" }));
  assert.throws(() => confirmTalentReceipt({ transfer: submitted, milestone, talentId: "TAL-1", amount: 10_000_001, confirmedAt: "2026-12-21T10:00:00Z" }));
  const partial = confirmTalentReceipt({ transfer: submitted, milestone, talentId: "TAL-1", amount: 4_000_000, confirmedAt: "2026-12-21T10:00:00Z" });
  assert.equal(partial.status, "partially_confirmed");
  assert.equal(partial.receipts[0].confirmedByTalentId, "TAL-1");
});

test("full Talent confirmation is required for agreement-copy release", () => {
  const submitted = transfer();
  const partial = confirmTalentReceipt({ transfer: submitted, milestone, talentId: "TAL-1", amount: 4_000_000, confirmedAt: "2026-12-21T10:00:00Z" });
  const snapshot = calculateMilestoneSnapshot({ milestone, transfers: [partial], reversals: [], asOfDate: "2026-12-21" });
  assert.equal(snapshot.status, "partially_received");
  assert.equal(snapshot.eligibleForAgreementCopyRelease, false);
  const full = confirmTalentReceipt({ transfer: submitted, milestone, talentId: "TAL-1", amount: 10_000_000, confirmedAt: "2026-12-21T10:00:00Z" });
  const complete = calculateMilestoneSnapshot({ milestone, transfers: [full], reversals: [], asOfDate: "2026-12-21" });
  assert.equal(complete.status, "received");
  assert.equal(complete.eligibleForAgreementCopyRelease, true);
});

test("reversal is a separate event and reduces net confirmed amount", () => {
  const confirmed = confirmTalentReceipt({ transfer: transfer(), milestone, talentId: "TAL-1", amount: 10_000_000, confirmedAt: "2026-12-21T10:00:00Z" });
  const reversal = recordPaymentReversal({ transfer: confirmed, receiptId: confirmed.receipts[0].id, amount: 2_000_000, reason: "Transfer reversed", recordedAt: "2026-12-21T11:00:00Z", recordedBy: "TAL-1" });
  assert.throws(() => recordPaymentReversal({ transfer: confirmed, receiptId: confirmed.receipts[0].id, amount: 8_000_001, reason: "over reversal", recordedAt: "2026-12-21T11:00:00Z", recordedBy: "TAL-1", existingReversals: [reversal] }));
  const snapshot = calculateMilestoneSnapshot({ milestone, transfers: [confirmed], reversals: [reversal], asOfDate: "2026-12-21" });
  assert.equal(snapshot.netTalentConfirmedAmount, 8_000_000);
  assert.equal(snapshot.outstandingAmount, 2_000_000);
  assert.equal(snapshot.eligibleForAgreementCopyRelease, false);
  assert.equal(confirmed.receipts.length, 1, "Original confirmation remains unchanged");
});

test("reversals from another milestone do not reduce this milestone snapshot", () => {
  const firstMilestone = { ...milestone, amount: rupiah(10_000_000) };
  const secondMilestone: PaymentMilestone = {
    ...milestone, id: "M-2", title: "Final payment", isAgreementCopyReleaseMilestone: false,
  };
  const firstTransfer = {
    ...transfer("T-1"), amount: rupiah(4_000_000),
  };
  const secondTransfer = {
    ...transfer("T-2"), milestoneId: "M-2", amount: rupiah(10_000_000),
  };
  const firstConfirmed = confirmTalentReceipt({
    transfer: firstTransfer, milestone: firstMilestone, talentId: "TAL-1",
    amount: 4_000_000, confirmedAt: "2026-12-21T10:00:00Z",
  });
  const secondConfirmed = confirmTalentReceipt({
    transfer: secondTransfer, milestone: secondMilestone, talentId: "TAL-1",
    amount: 10_000_000, confirmedAt: "2026-12-21T10:00:00Z",
  });
  const otherMilestoneReversal = recordPaymentReversal({
    transfer: secondConfirmed, receiptId: secondConfirmed.receipts[0].id,
    amount: 10_000_000, reason: "Reversal for second milestone",
    recordedAt: "2026-12-21T11:00:00Z", recordedBy: "TAL-1",
  });
  const snapshot = calculateMilestoneSnapshot({
    milestone: firstMilestone, transfers: [firstConfirmed, secondConfirmed],
    reversals: [otherMilestoneReversal], asOfDate: "2026-12-21",
  });
  assert.equal(snapshot.netTalentConfirmedAmount, 4_000_000);
  assert.equal(snapshot.outstandingAmount, 6_000_000);
  assert.equal(snapshot.status, "partially_received");
});

test("receipt confirmation rejects invalid timestamps and additional confirmation after full receipt", () => {
  const submitted = transfer();
  assert.throws(() => confirmTalentReceipt({
    transfer: submitted, milestone, talentId: "TAL-1", amount: 1, confirmedAt: "not-a-date",
  }));
  const full = confirmTalentReceipt({
    transfer: submitted, milestone, talentId: "TAL-1", amount: 10_000_000,
    confirmedAt: "2026-12-21T10:00:00Z",
  });
  assert.throws(() => confirmTalentReceipt({
    transfer: full, milestone, talentId: "TAL-1", amount: 1,
    confirmedAt: "2026-12-21T10:01:00Z",
  }));
});

test("reversal records reject duplicate IDs and invalid timestamps", () => {
  const confirmed = confirmTalentReceipt({
    transfer: transfer(), milestone, talentId: "TAL-1", amount: 10_000_000,
    confirmedAt: "2026-12-21T10:00:00Z",
  });
  const base = {
    transfer: confirmed, receiptId: confirmed.receipts[0].id, amount: 1_000_000,
    reason: "Partial reversal", recordedAt: "2026-12-21T11:00:00Z", recordedBy: "TAL-1",
  };
  assert.throws(() => recordPaymentReversal({ ...base, recordedAt: "invalid" }));
  const existing = recordPaymentReversal(base);
  assert.throws(() => recordPaymentReversal({ ...base, existingReversals: [existing, existing] }));
});

test("rejection requires reason and cannot erase confirmed receipt", () => {
  assert.throws(() => rejectTransferEvidence({ transfer: transfer(), milestone, talentId: "TAL-1", reason: "" }));
  const confirmed = confirmTalentReceipt({ transfer: transfer(), milestone, talentId: "TAL-1", amount: 10_000_000, confirmedAt: "2026-12-21T10:00:00Z" });
  assert.throws(() => rejectTransferEvidence({ transfer: confirmed, milestone, talentId: "TAL-1", reason: "wrong" }));
});


test("allows a replacement transfer after Talent rejects prior evidence", () => {
  const rejected = rejectTransferEvidence({ transfer: transfer(), milestone, talentId: "TAL-1", reason: "Bukti tidak terbaca" });
  const replacement = { ...transfer("T-2"), amount: rupiah(10_000_000) };
  assert.doesNotThrow(() => createTransfer({ transfer: replacement, milestone, existingTransfers: [rejected] }));
});

test("allows replacement payment after a fully reversed receipt without treating reversed value as committed", () => {
  const confirmed = confirmTalentReceipt({ transfer: transfer(), milestone, talentId: "TAL-1", amount: 10_000_000, confirmedAt: "2026-12-21T10:00:00Z" });
  const reversal = recordPaymentReversal({
    transfer: confirmed, receiptId: confirmed.receipts[0].id, amount: 10_000_000,
    reason: "Bank reversal", recordedAt: "2026-12-21T11:00:00Z", recordedBy: "TAL-1",
  });
  const replacement = { ...transfer("T-2"), amount: rupiah(10_000_000) };
  assert.doesNotThrow(() => createTransfer({
    transfer: replacement, milestone, existingTransfers: [confirmed], existingReversals: [reversal],
  }));
});

test("rejects unsafe aggregate transfer totals", () => {
  const hugeMilestone = { ...milestone, amount: rupiah(Number.MAX_SAFE_INTEGER) };
  const existing = { ...transfer(), amount: rupiah(Number.MAX_SAFE_INTEGER - 1) };
  const next = { ...transfer("T-2"), amount: rupiah(10) };
  assert.throws(() => createTransfer({ transfer: next, milestone: hugeMilestone, existingTransfers: [existing] }));
});


test("only the assigned Talent can reject evidence for the matching milestone", () => {
  assert.throws(() => rejectTransferEvidence({
    transfer: transfer(), milestone, talentId: "OTHER-TALENT", reason: "Tidak sesuai",
  }));
  assert.throws(() => rejectTransferEvidence({
    transfer: transfer(), milestone: { ...milestone, id: "OTHER-MILESTONE" },
    talentId: "TAL-1", reason: "Tidak sesuai",
  }));
});


test("ledger snapshot rejects invalid dates, foreign Talent receipts and malformed receipt totals", () => {
  const confirmed = confirmTalentReceipt({
    transfer: transfer(), milestone, talentId: "TAL-1", amount: 10_000_000,
    confirmedAt: "2026-12-21T10:00:00Z",
  });
  assert.throws(() => calculateMilestoneSnapshot({
    milestone, transfers: [confirmed], reversals: [], asOfDate: "2026-02-31",
  }));
  assert.throws(() => calculateMilestoneSnapshot({
    milestone, transfers: [{ ...confirmed, receipts: [{ ...confirmed.receipts[0], confirmedByTalentId: "OTHER" }] }],
    reversals: [], asOfDate: "2026-12-21",
  }));
  assert.throws(() => calculateMilestoneSnapshot({
    milestone, transfers: [{ ...confirmed, receipts: [{ ...confirmed.receipts[0], amount: rupiah(10_000_001) }] }],
    reversals: [], asOfDate: "2026-12-21",
  }));
});


test("payment reversal cannot be recorded by an unrelated actor", () => {
  const confirmed = confirmTalentReceipt({
    transfer: transfer(), milestone, talentId: "TAL-1", amount: 10_000_000,
    confirmedAt: "2026-12-21T10:00:00Z",
  });
  assert.throws(() => recordPaymentReversal({
    transfer: confirmed, receiptId: confirmed.receipts[0].id, amount: 1_000_000,
    reason: "Reported reversal", recordedAt: "2026-12-21T11:00:00Z", recordedBy: "ADMIN-1",
  }));
});


test("split-payment consent must have a valid approval timestamp", () => {
  const first = { ...transfer(), amount: rupiah(4_000_000) };
  const second = { ...transfer("T-2"), amount: rupiah(6_000_000), splitPaymentConsentId: "CONSENT-2" };
  assert.throws(() => createTransfer({
    transfer: second, milestone, existingTransfers: [first],
    splitConsent: {
      id: "CONSENT-2", bookingId: "B-1", milestoneId: "M-1",
      talentId: "TAL-1", organizerId: "ORG-1", approvedAt: "not-a-date",
    },
  }));
});
