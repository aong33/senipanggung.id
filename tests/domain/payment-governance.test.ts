import test from "node:test";
import assert from "node:assert/strict";
import { rupiah } from "../../src/domain/direct-payment";
import {
  acknowledgePaymentDispute, approveReallocation, approveScheduleProposal,
  isReallocationApproved, materializeApprovedSchedule, validateScheduleLines, type PaymentScheduleProposal,
  type PaymentScheduleVersion, type PaymentDispute,
} from "../../src/domain/payment-governance";

const current: PaymentScheduleVersion = {
  id: "SCHED-1", bookingId: "B-1", version: 1,
  lines: [{ id: "M-1", bookingId: "B-1", currency: "IDR", amount: rupiah(5_000_000), dueDate: "2026-12-25" }],
  approvedByOrganizerAt: "2026-12-20", approvedByTalentAt: "2026-12-20",
};
const proposal: PaymentScheduleProposal = {
  id: "PROP-1", bookingId: "B-1", baseVersion: 1,
  proposedLines: [{ id: "M-2", bookingId: "B-1", currency: "IDR", amount: rupiah(5_000_000), dueDate: "2026-12-27" }],
  proposedBy: "organizer", reason: "Mutually discussed", createdAt: "2026-12-21", status: "pending",
};

test("schedule amendment requires the other party and creates a new version only after mutual approval", () => {
  const first = approveScheduleProposal({ current, proposal, approver: "organizer", approvedAt: "2026-12-21" });
  assert.equal(first.status, "pending");
  const both = approveScheduleProposal({ current, proposal: first, approver: "talent", approvedAt: "2026-12-21" });
  assert.equal(both.status, "approved");
  const next = materializeApprovedSchedule({ current, proposal: both, newVersionId: "SCHED-2" });
  assert.equal(next.version, 2);
  assert.equal(next.lines[0].id, "M-2");
});

test("schedule proposal cannot overwrite a newer schedule version", () => {
  const stale = { ...proposal, baseVersion: 0, status: "approved" as const, organizerApprovedAt: "x", talentApprovedAt: "y" };
  assert.throws(() => materializeApprovedSchedule({ current, proposal: stale, newVersionId: "SCHED-2" }));
});

test("schedule approval rejects duplicate approval and impossible calendar dates", () => {
  assert.throws(() => approveScheduleProposal({
    current,
    proposal: { ...proposal, proposedLines: [{ ...proposal.proposedLines[0], dueDate: "2026-02-31" }] },
    approver: "organizer",
    approvedAt: "2026-12-21T10:00:00Z",
  }));
  const first = approveScheduleProposal({
    current, proposal, approver: "organizer", approvedAt: "2026-12-21T10:00:00Z",
  });
  assert.throws(() => approveScheduleProposal({
    current, proposal: first, approver: "organizer", approvedAt: "2026-12-21T10:01:00Z",
  }));
});

test("reallocation requires both explicit approvals", () => {
  const base = { id: "RA-1", bookingId: "B-1", fromMilestoneId: "M-1", toMilestoneId: "M-2", amount: rupiah(1_000_000), reason: "Agreed adjustment", proposedBy: "organizer" as const };
  const approved = approveReallocation({ proposal: base, approver: "organizer", approvedAt: "2026-12-21" });
  assert.equal(isReallocationApproved(approved), false);
  const both = approveReallocation({ proposal: approved, approver: "talent", approvedAt: "2026-12-21" });
  assert.equal(isReallocationApproved(both), true);
});

test("reallocation rejects repeated approval and invalid approval timestamps", () => {
  const base = { id: "RA-2", bookingId: "B-1", fromMilestoneId: "M-1", toMilestoneId: "M-2", amount: rupiah(500_000), reason: "Agreed", proposedBy: "talent" as const };
  assert.throws(() => approveReallocation({ proposal: base, approver: "organizer", approvedAt: "not-a-date" }));
  const first = approveReallocation({ proposal: base, approver: "organizer", approvedAt: "2026-12-21T10:00:00Z" });
  assert.throws(() => approveReallocation({ proposal: first, approver: "organizer", approvedAt: "2026-12-21T10:01:00Z" }));
});

test("schedule line validator rejects impossible dates", () => {
  assert.throws(() => validateScheduleLines("B-1", [{ id: "M-X", bookingId: "B-1", currency: "IDR", amount: rupiah(1000), dueDate: "2026-02-31" }]));
});

test("payment dispute remains open until both actual parties acknowledge", () => {
  const dispute: PaymentDispute = { id: "D-1", bookingId: "B-1", openedBy: "ORG-1", reason: "Amount mismatch", status: "open" };
  const first = acknowledgePaymentDispute({ dispute, party: "organizer", userId: "ORG-1", expectedOrganizerId: "ORG-1", expectedTalentId: "TAL-1", acknowledgedAt: "2026-12-21T10:00:00Z" });
  assert.equal(first.status, "open");
  assert.throws(() => acknowledgePaymentDispute({ dispute: first, party: "talent", userId: "ADMIN", expectedOrganizerId: "ORG-1", expectedTalentId: "TAL-1", acknowledgedAt: "2026-12-21T10:01:00Z" }));
  const both = acknowledgePaymentDispute({ dispute: first, party: "talent", userId: "TAL-1", expectedOrganizerId: "ORG-1", expectedTalentId: "TAL-1", acknowledgedAt: "2026-12-21T10:01:00Z" });
  assert.equal(both.status, "resolved");
});


test("payment dispute rejects duplicate acknowledgement by the same party", () => {
  const dispute: PaymentDispute = { id: "D-2", bookingId: "B-1", openedBy: "ORG-1", reason: "Receipt mismatch", status: "open" };
  const first = acknowledgePaymentDispute({
    dispute, party: "organizer", userId: "ORG-1", expectedOrganizerId: "ORG-1",
    expectedTalentId: "TAL-1", acknowledgedAt: "2026-12-21T10:00:00Z",
  });
  assert.throws(() => acknowledgePaymentDispute({
    dispute: first, party: "organizer", userId: "ORG-1", expectedOrganizerId: "ORG-1",
    expectedTalentId: "TAL-1", acknowledgedAt: "2026-12-21T10:01:00Z",
  }));
});

test("payment dispute rejects invalid party identity configuration", () => {
  const dispute: PaymentDispute = { id: "D-3", bookingId: "B-1", openedBy: "ADMIN", reason: "Review", status: "open" };
  assert.throws(() => acknowledgePaymentDispute({
    dispute, party: "organizer", userId: "ORG-1", expectedOrganizerId: "ORG-1",
    expectedTalentId: "TAL-1", acknowledgedAt: "2026-12-21T10:00:00Z",
  }));
});
