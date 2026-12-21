import test from "node:test";
import assert from "node:assert/strict";
import {
  assertBookingTransition, canTransitionBooking, getAllowedBookingTransitions,
  isBookingStatus, isTerminalBookingStatus,
} from "../../src/domain/booking-lifecycle";

test("Release 1 lifecycle excludes legacy deposit, BAP and settlement states", () => {
  for (const legacy of ["awaiting_deposit", "deposit_paid", "bap_pending", "settlement_pending", "spk_signed"]) {
    assert.equal(isBookingStatus(legacy), false);
  }
});

test("agreement and completion stages follow the approved sequential lifecycle", () => {
  assert.equal(canTransitionBooking("quotation_accepted", "agreement_pending"), true);
  assert.equal(canTransitionBooking("agreement_pending", "agreement_partially_signed"), true);
  assert.equal(canTransitionBooking("agreement_partially_signed", "agreement_executed"), true);
  assert.equal(canTransitionBooking("agreement_executed", "confirmed"), true);
  assert.equal(canTransitionBooking("confirmed", "in_progress"), true);
  assert.equal(canTransitionBooking("in_progress", "awaiting_completion_confirmation"), true);
  assert.equal(canTransitionBooking("awaiting_completion_confirmation", "completed"), true);
  assert.equal(canTransitionBooking("agreement_executed", "completed"), false);
});

test("completion disputes cannot be automatically resolved by a status transition", () => {
  assert.equal(canTransitionBooking("awaiting_completion_confirmation", "completion_disputed"), true);
  assert.deepEqual(getAllowedBookingTransitions("completion_disputed"), []);
  assert.equal(isTerminalBookingStatus("completion_disputed"), false);
  assert.throws(() => assertBookingTransition("completion_disputed", "completed"));
});
