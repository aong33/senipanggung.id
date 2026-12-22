/**
 * Release 1 mutual-approval governance for payment schedules, reallocations,
 * and payment disputes. This is domain logic only; production must persist
 * immutable proposals, approvals and events server-side.
 */
import { rupiah, type Rupiah } from "./direct-payment";

export interface PaymentScheduleLine {
  id: string;
  bookingId: string;
  currency: "IDR";
  amount: Rupiah;
  dueDate: string;
}
export interface PaymentScheduleVersion {
  id: string;
  bookingId: string;
  version: number;
  lines: readonly PaymentScheduleLine[];
  approvedByOrganizerAt: string;
  approvedByTalentAt: string;
}
export interface PaymentScheduleProposal {
  id: string;
  bookingId: string;
  baseVersion: number;
  proposedLines: readonly PaymentScheduleLine[];
  proposedBy: "organizer" | "talent";
  reason: string;
  createdAt: string;
  organizerApprovedAt?: string;
  talentApprovedAt?: string;
  status: "pending" | "approved" | "rejected";
}
function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

export function validateScheduleLines(bookingId: string, lines: readonly PaymentScheduleLine[]): void {
  if (!bookingId.trim() || lines.length === 0) throw new Error("A booking and at least one payment milestone are required.");
  const ids = new Set<string>();
  for (const line of lines) {
    if (!line.id || ids.has(line.id) || line.bookingId !== bookingId || line.currency !== "IDR") {
      throw new Error("Milestone IDs must be unique and all lines must belong to this IDR booking.");
    }
    ids.add(line.id);
    rupiah(line.amount);
    if (!isValidIsoDate(line.dueDate)) {
      throw new Error("Every milestone must have a valid ISO due date.");
    }
  }
}
export function approveScheduleProposal(input: {
  current: PaymentScheduleVersion;
  proposal: PaymentScheduleProposal;
  approver: "organizer" | "talent";
  approvedAt: string;
}): PaymentScheduleProposal {
  const { current, proposal, approver, approvedAt } = input;
  if (proposal.status !== "pending" || proposal.bookingId !== current.bookingId || proposal.baseVersion !== current.version) {
    throw new Error("Proposal is not pending against the current schedule version.");
  }
  if (!approvedAt.trim() || Number.isNaN(Date.parse(approvedAt))) throw new Error("A valid approval timestamp is required.");
  if (!proposal.id.trim() || !proposal.reason.trim() || !proposal.createdAt.trim() || Number.isNaN(Date.parse(proposal.createdAt))) {
    throw new Error("Proposal identity, reason and valid creation timestamp are required.");
  }
  if ((approver === "organizer" && proposal.organizerApprovedAt) || (approver === "talent" && proposal.talentApprovedAt)) {
    throw new Error("This party has already approved the schedule proposal.");
  }
  validateScheduleLines(current.bookingId, proposal.proposedLines);
  return {
    ...proposal,
    ...(approver === "organizer" ? { organizerApprovedAt: approvedAt } : { talentApprovedAt: approvedAt }),
    status: (approver === "organizer" ? !!proposal.talentApprovedAt : !!proposal.organizerApprovedAt) ? "approved" : "pending",
  };
}
export function materializeApprovedSchedule(input: {
  current: PaymentScheduleVersion;
  proposal: PaymentScheduleProposal;
  newVersionId: string;
}): PaymentScheduleVersion {
  const { current, proposal, newVersionId } = input;
  if (!newVersionId.trim()) throw new Error("New schedule version identity is required.");
  if (proposal.status !== "approved" || !proposal.organizerApprovedAt || !proposal.talentApprovedAt) {
    throw new Error("Both Organizer and Talent approvals are required before creating a new schedule version.");
  }
  if (proposal.baseVersion !== current.version || proposal.bookingId !== current.bookingId) {
    throw new Error("Schedule proposal is stale; refresh against the latest version.");
  }
  validateScheduleLines(current.bookingId, proposal.proposedLines);
  return {
    id: newVersionId,
    bookingId: current.bookingId,
    version: current.version + 1,
    lines: [...proposal.proposedLines],
    approvedByOrganizerAt: proposal.organizerApprovedAt,
    approvedByTalentAt: proposal.talentApprovedAt,
  };
}
export interface PaymentReallocationProposal {
  id: string;
  bookingId: string;
  fromMilestoneId: string;
  toMilestoneId: string;
  amount: Rupiah;
  reason: string;
  proposedBy: "organizer" | "talent";
  organizerApprovedAt?: string;
  talentApprovedAt?: string;
}
export function approveReallocation(input: {
  proposal: PaymentReallocationProposal;
  approver: "organizer" | "talent";
  approvedAt: string;
}): PaymentReallocationProposal {
  const { proposal, approver, approvedAt } = input;
  if (!proposal.bookingId || !proposal.fromMilestoneId || !proposal.toMilestoneId ||
      proposal.fromMilestoneId === proposal.toMilestoneId || !proposal.reason.trim()) {
    throw new Error("Reallocation must identify two different milestones and a reason.");
  }
  rupiah(proposal.amount);
  if (!approvedAt.trim() || Number.isNaN(Date.parse(approvedAt))) throw new Error("A valid approval timestamp is required.");
  if (approver === "organizer" ? !!proposal.organizerApprovedAt : !!proposal.talentApprovedAt) throw new Error("This party has already approved the reallocation.");
  return { ...proposal, ...(approver === "organizer" ? { organizerApprovedAt: approvedAt } : { talentApprovedAt: approvedAt }) };
}
export function isReallocationApproved(proposal: PaymentReallocationProposal): boolean {
  return !!proposal.organizerApprovedAt && !!proposal.talentApprovedAt;
}
export interface PaymentDispute {
  id: string;
  bookingId: string;
  openedBy: string;
  reason: string;
  status: "open" | "resolved";
  organizerAcknowledgedAt?: string;
  talentAcknowledgedAt?: string;
  resolvedAt?: string;
}
export function acknowledgePaymentDispute(input: {
  dispute: PaymentDispute;
  party: "organizer" | "talent";
  userId: string;
  expectedOrganizerId: string;
  expectedTalentId: string;
  acknowledgedAt: string;
}): PaymentDispute {
  const { dispute, party, userId, expectedOrganizerId, expectedTalentId, acknowledgedAt } = input;
  const expected = party === "organizer" ? expectedOrganizerId : expectedTalentId;
  if (!dispute.id.trim() || !dispute.bookingId.trim() || !dispute.reason.trim() ||
      !expectedOrganizerId.trim() || !expectedTalentId.trim() || expectedOrganizerId === expectedTalentId ||
      (dispute.openedBy !== expectedOrganizerId && dispute.openedBy !== expectedTalentId) ||
      dispute.status !== "open" || !userId || userId !== expected ||
      (party === "organizer" ? !!dispute.organizerAcknowledgedAt : !!dispute.talentAcknowledgedAt) ||
      !acknowledgedAt.trim() || Number.isNaN(Date.parse(acknowledgedAt))) {
    throw new Error("Only an actual booking party may acknowledge an open dispute once, with valid dispute and timestamp details.");
  }
  return {
    ...dispute,
    ...(party === "organizer" ? { organizerAcknowledgedAt: acknowledgedAt } : { talentAcknowledgedAt: acknowledgedAt }),
    status: (party === "organizer" ? !!dispute.talentAcknowledgedAt : !!dispute.organizerAcknowledgedAt) ? "resolved" : "open",
    ...((party === "organizer" ? !!dispute.talentAcknowledgedAt : !!dispute.organizerAcknowledgedAt) ? { resolvedAt: acknowledgedAt } : {}),
  };
}
