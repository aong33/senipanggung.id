/**
 * Release 1 direct-payment tracking.
 *
 * This module records payment information supplied by booking participants.
 * It does not initiate, receive, hold, verify, settle, or disburse bank funds.
 * Talent confirmation is a participant attestation, not bank verification.
 */

export type Rupiah = number & { readonly __rupiah: unique symbol };
export type NonNegativeRupiah = number & { readonly __nonNegativeRupiah: unique symbol };
export type PaymentMilestoneStatus = "unpaid" | "partially_received" | "received" | "overdue" | "disputed";
export type TransferStatus = "evidence_submitted" | "partially_confirmed" | "confirmed" | "rejected" | "reversed";
export type EvidenceMimeType = "application/pdf" | "image/jpeg" | "image/png";

export interface PaymentMilestone {
  id: string;
  bookingId: string;
  organizerId: string;
  talentId: string;
  currency: "IDR";
  title: string;
  amount: Rupiah;
  dueDate: string;
  isAgreementCopyReleaseMilestone: boolean;
}

export interface TransferEvidence {
  id: string;
  fileName: string;
  mimeType: EvidenceMimeType;
  sizeBytes: number;
  storageObjectKey: string;
}

export interface TransferReceipt {
  id: string;
  amount: Rupiah;
  confirmedByTalentId: string;
  confirmedAt: string;
  note?: string;
}

export interface PaymentTransfer {
  id: string;
  bookingId: string;
  milestoneId: string;
  currency: "IDR";
  amount: Rupiah;
  submittedByOrganizerId: string;
  submittedAt: string;
  evidence: readonly TransferEvidence[];
  receipts: readonly TransferReceipt[];
  status: TransferStatus;
  splitPaymentConsentId?: string;
}

export interface PaymentReversal {
  id: string;
  transferId: string;
  receiptId: string;
  amount: Rupiah;
  reason: string;
  recordedAt: string;
  recordedBy: string;
}

export interface SplitPaymentConsent {
  id: string;
  bookingId: string;
  milestoneId: string;
  talentId: string;
  organizerId: string;
  approvedAt: string;
}

export interface PaymentLedgerSnapshot {
  milestoneId: string;
  agreedAmount: Rupiah;
  netTalentConfirmedAmount: Rupiah;
  outstandingAmount: Rupiah;
  status: PaymentMilestoneStatus;
  eligibleForAgreementCopyRelease: boolean;
}

export function rupiah(value: number): Rupiah {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error("Amount must be a positive safe integer in IDR.");
  }
  return value as Rupiah;
}

export function nonNegativeRupiah(value: number): NonNegativeRupiah {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Amount must be a non-negative safe integer in IDR.");
  return value as NonNegativeRupiah;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

function isValidTimestamp(value: string): boolean {
  return !!value.trim() && !Number.isNaN(Date.parse(value));
}

export function validateMilestone(milestone: PaymentMilestone): void {
  if (!milestone.id.trim() || !milestone.bookingId.trim() || !milestone.organizerId.trim() || !milestone.talentId.trim() || !milestone.title.trim()) {
    throw new Error("Milestone identity and title are required.");
  }
  if (milestone.currency !== "IDR") throw new Error("Release 1 supports IDR only.");
  rupiah(milestone.amount);
  if (!isValidIsoDate(milestone.dueDate)) throw new Error("Milestone due date must be a real ISO calendar date.");
}

export function validateEvidence(evidence: TransferEvidence): void {
  const allowed: readonly string[] = ["application/pdf", "image/jpeg", "image/png"];
  if (!evidence.id || !evidence.fileName.trim() || !evidence.storageObjectKey.trim()) {
    throw new Error("Evidence identity, file name and storage key are required.");
  }
  if (!allowed.includes(evidence.mimeType)) throw new Error("Unsupported evidence format.");
  if (!Number.isSafeInteger(evidence.sizeBytes) || evidence.sizeBytes <= 0 || evidence.sizeBytes > 10 * 1024 * 1024) {
    throw new Error("Evidence must be between 1 byte and 10 MB.");
  }
}

export function createTransfer(input: {
  transfer: PaymentTransfer;
  milestone: PaymentMilestone;
  existingTransfers: readonly PaymentTransfer[];
  splitConsent?: SplitPaymentConsent;
  existingReversals?: readonly PaymentReversal[];
}): PaymentTransfer {
  const { transfer, milestone, existingTransfers, splitConsent, existingReversals = [] } = input;
  validateMilestone(milestone);
  if (transfer.bookingId !== milestone.bookingId || transfer.milestoneId !== milestone.id) {
    throw new Error("Transfer must belong to exactly one matching booking and milestone.");
  }
  if (transfer.currency !== "IDR") throw new Error("Release 1 supports IDR only.");
  rupiah(transfer.amount);
  if (!transfer.id || !transfer.submittedByOrganizerId || transfer.submittedByOrganizerId !== milestone.organizerId || !isValidTimestamp(transfer.submittedAt)) {
    throw new Error("Transfer identity, Organizer and submission time are required.");
  }
  if (!transfer.evidence.length) throw new Error("At least one evidence file is required.");
  transfer.evidence.forEach(validateEvidence);
  if (transfer.receipts.length) throw new Error("New transfer cannot contain pre-existing Talent confirmations.");
  const sameMilestone = existingTransfers.filter(item => item.bookingId === milestone.bookingId && item.milestoneId === milestone.id);
  const previouslyCommitted = sameMilestone.reduce((sum, item) => {
    if (item.status === "rejected") return sum;
    const reversedForTransfer = existingReversals.filter(reversal => reversal.transferId === item.id).reduce((reversalSum, reversal) => {
      const receipt = item.receipts.find(candidate => candidate.id === reversal.receiptId);
      if (!receipt) throw new Error("Existing reversal must reference a receipt in its transfer.");
      const receiptReversals = existingReversals.filter(candidate => candidate.transferId === item.id && candidate.receiptId === receipt.id);
      const receiptReversed = receiptReversals.reduce((value, candidate) => value + candidate.amount, 0);
      if (receiptReversals.some(candidate => !Number.isSafeInteger(candidate.amount) || candidate.amount <= 0) ||
          !Number.isSafeInteger(receiptReversed) || receiptReversed > receipt.amount) {
        throw new Error("Existing reversals exceed or invalidate the referenced receipt.");
      }
      const nextReversalSum = reversalSum + reversal.amount;
      if (!Number.isSafeInteger(nextReversalSum)) throw new Error("Reversal total exceeds the safe integer range.");
      return nextReversalSum;
    }, 0);
    const committed = item.amount - reversedForTransfer;
    const next = sum + committed;
    if (!Number.isSafeInteger(next)) throw new Error("Committed transfer total exceeds the safe integer range.");
    return next;
  }, 0);
  const nextCommitted = previouslyCommitted + transfer.amount;
  if (!Number.isSafeInteger(nextCommitted)) throw new Error("Committed transfer total exceeds the safe integer range.");
  if (nextCommitted > milestone.amount) throw new Error("Total submitted transfers cannot exceed the agreed milestone amount.");
  if (previouslyCommitted > 0) {
    const validConsent = splitConsent &&
      splitConsent.talentId === milestone.talentId && isValidTimestamp(splitConsent.approvedAt) &&
      splitConsent.bookingId === milestone.bookingId &&
      splitConsent.milestoneId === milestone.id &&
      splitConsent.organizerId === transfer.submittedByOrganizerId &&
      splitConsent.id === transfer.splitPaymentConsentId;
    if (!validConsent) throw new Error("Additional transfers for one milestone require recorded Talent consent to split payment.");
  }
  if (existingTransfers.some(item => item.bookingId === transfer.bookingId && item.id === transfer.id)) throw new Error("Transfer ID already exists.");
  return { ...transfer, status: "evidence_submitted", receipts: [...transfer.receipts], evidence: [...transfer.evidence] };
}

export function confirmTalentReceipt(input: {
  transfer: PaymentTransfer;
  milestone: PaymentMilestone;
  talentId: string;
  amount: number;
  confirmedAt: string;
  note?: string;
}): PaymentTransfer {
  const { transfer, milestone, talentId, amount, confirmedAt, note } = input;
  if (transfer.milestoneId !== milestone.id || transfer.bookingId !== milestone.bookingId) {
    throw new Error("Transfer and milestone do not match.");
  }
  if (!talentId.trim() || talentId !== milestone.talentId) throw new Error("Only the assigned Talent may confirm receipt.");
  if (transfer.status === "rejected" || transfer.status === "reversed") {
    throw new Error("Rejected or reversed transfers cannot receive new confirmations.");
  }
  const receiptAmount = rupiah(amount);
  if (!confirmedAt.trim() || Number.isNaN(Date.parse(confirmedAt))) throw new Error("A valid receipt confirmation timestamp is required.");
  const receiptIds = new Set<string>();
  const alreadyConfirmed = transfer.receipts.reduce((sum, receipt) => {
    if (!receipt.id || receiptIds.has(receipt.id) || !isValidTimestamp(receipt.confirmedAt) || receipt.confirmedByTalentId !== milestone.talentId) throw new Error("Receipt IDs, Talent identity and confirmation timestamps must be valid.");
    receiptIds.add(receipt.id);
    rupiah(receipt.amount);
    const next = sum + receipt.amount;
    if (!Number.isSafeInteger(next)) throw new Error("Confirmed receipt total exceeds the safe integer range.");
    return next;
  }, 0);
  if (alreadyConfirmed >= transfer.amount) throw new Error("This transfer has already been fully confirmed.");
  if (alreadyConfirmed + receiptAmount > transfer.amount) {
    throw new Error("Talent-confirmed receipt cannot exceed this transfer amount.");
  }
  const receipt: TransferReceipt = {
    id: `RCPT-${transfer.id}-${transfer.receipts.length + 1}`,
    amount: receiptAmount,
    confirmedByTalentId: talentId,
    confirmedAt,
    ...(note ? { note } : {}),
  };
  const receipts = [...transfer.receipts, receipt];
  const total = alreadyConfirmed + receiptAmount;
  return { ...transfer, receipts, status: total === transfer.amount ? "confirmed" : "partially_confirmed" };
}

export function rejectTransferEvidence(input: {
  transfer: PaymentTransfer;
  milestone: PaymentMilestone;
  talentId: string;
  reason: string;
}): PaymentTransfer {
  if (input.transfer.bookingId !== input.milestone.bookingId || input.transfer.milestoneId !== input.milestone.id) {
    throw new Error("Transfer and milestone do not match.");
  }
  if (!input.talentId.trim() || input.talentId !== input.milestone.talentId || !input.reason.trim()) {
    throw new Error("Only the assigned Talent may reject evidence and provide a reason.");
  }
  if (input.transfer.receipts.length) throw new Error("A transfer with confirmed receipt cannot be rejected; record a reversal event instead.");
  if (input.transfer.status === "reversed" || input.transfer.status === "rejected") throw new Error("Rejected or reversed transfer cannot be rejected again.");
  return { ...input.transfer, status: "rejected" };
}

export function recordPaymentReversal(input: {
  transfer: PaymentTransfer;
  receiptId: string;
  amount: number;
  reason: string;
  recordedAt: string;
  recordedBy: string;
  existingReversals?: readonly PaymentReversal[];
}): PaymentReversal {
  if (!input.transfer.id || !input.receiptId) throw new Error("Transfer and receipt identity are required.");
  const receipt = input.transfer.receipts.find(item => item.id === input.receiptId);
  if (!receipt) throw new Error("Reversal must reference an existing Talent receipt confirmation.");
  const amount = rupiah(input.amount);
  if (!input.reason.trim() || !input.recordedBy.trim() || !input.recordedAt.trim() || Number.isNaN(Date.parse(input.recordedAt))) {
    throw new Error("Reversal reason, actor and valid timestamp are required.");
  }
  if (input.recordedBy !== input.transfer.submittedByOrganizerId && input.recordedBy !== receipt.confirmedByTalentId) {
    throw new Error("Only the Organizer or Talent participating in the transfer may record its reversal.");
  }
  const receiptReversals = (input.existingReversals ?? []).filter(item =>
    item.transferId === input.transfer.id && item.receiptId === receipt.id
  );
  if (receiptReversals.some(item => !item.id || !Number.isSafeInteger(item.amount) || item.amount <= 0)) {
    throw new Error("Existing reversal records must have unique valid identities and positive safe-integer amounts.");
  }
  if (new Set((input.existingReversals ?? []).map(item => item.id)).size !== (input.existingReversals ?? []).length) {
    throw new Error("Reversal IDs must be unique.");
  }
  const alreadyReversed = receiptReversals.reduce((sum, item) => sum + item.amount, 0);
  if (!Number.isSafeInteger(alreadyReversed) || alreadyReversed + amount > receipt.amount) {
    throw new Error("Cumulative reversals cannot exceed the referenced receipt confirmation.");
  }
  const reversalNumber = receiptReversals.length + 1;
  return {
    id: `REV-${input.transfer.id}-${input.receiptId}-${reversalNumber}`,
    transferId: input.transfer.id,
    receiptId: input.receiptId,
    amount,
    reason: input.reason,
    recordedAt: input.recordedAt,
    recordedBy: input.recordedBy,
  };
}

export function calculateMilestoneSnapshot(input: {
  milestone: PaymentMilestone;
  transfers: readonly PaymentTransfer[];
  reversals: readonly PaymentReversal[];
  asOfDate: string;
  hasOpenDispute?: boolean;
}): PaymentLedgerSnapshot {
  const { milestone, transfers, reversals, asOfDate, hasOpenDispute = false } = input;
  validateMilestone(milestone);
  if (!isValidIsoDate(asOfDate)) throw new Error("Snapshot date must be a valid ISO calendar date.");
  const relevantTransfers = transfers.filter(item => item.bookingId === milestone.bookingId && item.milestoneId === milestone.id);
  const relevantTransferIds = new Set(relevantTransfers.map(item => item.id));
  if (relevantTransferIds.size !== relevantTransfers.length || [...relevantTransferIds].some(id => !id)) {
    throw new Error("Transfer IDs must be present and unique within a booking milestone.");
  }
  let grossConfirmed = 0;
  const receiptIds = new Set<string>();
  for (const transfer of relevantTransfers) {
    if (transfer.currency !== "IDR" || !transfer.submittedByOrganizerId || transfer.submittedByOrganizerId !== milestone.organizerId) {
      throw new Error("Every transfer must use IDR and be submitted by the assigned Organizer.");
    }
    rupiah(transfer.amount);
    if (transfer.receipts.length && transfer.status === "rejected") throw new Error("A rejected transfer cannot contain Talent receipt confirmations.");
    let transferReceiptTotal = 0;
    for (const receipt of transfer.receipts) {
      if (!receipt.id || receiptIds.has(receipt.id) || receipt.confirmedByTalentId !== milestone.talentId || !isValidTimestamp(receipt.confirmedAt)) {
        throw new Error("Receipt IDs, assigned Talent identity and confirmation timestamps must be valid and unique.");
      }
      receiptIds.add(receipt.id);
      rupiah(receipt.amount);
      transferReceiptTotal += receipt.amount;
      grossConfirmed += receipt.amount;
      if (!Number.isSafeInteger(transferReceiptTotal) || !Number.isSafeInteger(grossConfirmed)) {
        throw new Error("Confirmed receipt total exceeds the safe integer range.");
      }
    }
    if (transferReceiptTotal > transfer.amount) throw new Error("Talent-confirmed receipts cannot exceed the submitted transfer amount.");
  }
  const relevantReversals = reversals.filter(item => relevantTransferIds.has(item.transferId));
  const reversalIds = relevantReversals.map(item => item.id);
  if (reversalIds.some(id => !id) || new Set(reversalIds).size !== reversalIds.length) {
    throw new Error("Reversal IDs must be present and unique within a milestone.");
  }
  for (const reversal of relevantReversals) {
    rupiah(reversal.amount);
    if (!reversal.reason.trim() || !reversal.recordedBy.trim() || !isValidTimestamp(reversal.recordedAt)) {
      throw new Error("Every reversal must include a reason, actor and valid timestamp.");
    }
    const transfer = relevantTransfers.find(item => item.id === reversal.transferId);
    const receipt = transfer?.receipts.find(item => item.id === reversal.receiptId);
    if (!receipt) throw new Error("Every reversal must reference a receipt in this milestone.");
    const cumulative = relevantReversals.filter(item => item.transferId === reversal.transferId && item.receiptId === reversal.receiptId).reduce((sum, item) => sum + item.amount, 0);
    if (!Number.isSafeInteger(cumulative) || cumulative > receipt.amount) throw new Error("Cumulative reversals cannot exceed the Talent-confirmed receipt.");
  }
  const reversed = relevantReversals.reduce((sum, reversal) => sum + reversal.amount, 0);
  if (!Number.isSafeInteger(reversed)) throw new Error("Reversal total exceeds the safe integer range.");
  const net = Math.max(0, grossConfirmed - reversed);
  if (net > milestone.amount) throw new Error("Net confirmed receipts exceed the agreed milestone amount.");
  const outstanding = milestone.amount - net;
  const overdue = outstanding > 0 && asOfDate > milestone.dueDate;
  const status: PaymentMilestoneStatus = hasOpenDispute ? "disputed" : net === milestone.amount ? "received" : net > 0 ? "partially_received" : overdue ? "overdue" : "unpaid";
  return {
    milestoneId: milestone.id,
    agreedAmount: milestone.amount,
    netTalentConfirmedAmount: nonNegativeRupiah(net) as unknown as Rupiah,
    outstandingAmount: outstanding as Rupiah,
    status,
    eligibleForAgreementCopyRelease: milestone.isAgreementCopyReleaseMilestone && status === "received",
  };
}
