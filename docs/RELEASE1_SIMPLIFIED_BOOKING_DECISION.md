# Release 1 Decision — Simplified Booking and Initial Payment

**Status:** Approved for non-production implementation  
**Decision date:** 23 December 2026

## Decision

The standard booking journey is simplified to:

1. Organizer requests a quotation.
2. Talent confirms availability and sends a quotation with total fee, payment instructions, initial amount, final balance and validity.
3. Organizer accepts the quotation and transfers the agreed initial amount directly to Talent, then uploads evidence.
4. Talent checks the account, confirms actual receipt and confirms the date. Only then is a positive-initial-payment booking confirmed.
5. SeniPanggung.id sends event reminders beginning H-7 (recommended H-7, H-3, H-1).
6. Talent marks the event completed. Organizer pays the remaining balance directly to Talent and uploads evidence; Talent confirms actual receipt.

## Initial payment policy

- Initial payment is required by default before the date is reserved/booking confirmed.
- Talent chooses the initial amount and payment schedule in the quotation; no fixed percentage is imposed.
- Talent may explicitly offer **0 IDR initial payment**. The Organizer must accept that exact quotation. Talent can then confirm the date without payment evidence; the full agreed fee becomes due after the event.
- Initial amount plus final balance must equal the total quotation amount.
- Any change requires a new quotation version and Organizer acceptance.

## Completion and payment are separate

- Talent alone marks the event completed.
- The event can be completed while final payment remains outstanding.
- Organizer submits final payment evidence; Talent alone confirms actual receipt.
- Booking is fully completed only when the event is completed and all agreed payments are Talent-confirmed.
- Evidence upload is never proof of receipt.
- SeniPanggung.id does not receive, hold, escrow, settle, refund or disburse performance funds.

## Scope

This decision authorizes non-production implementation, domain logic, local preview UI and tests on `feature/release1-feature-reconciliation`. It does not authorize merge, production deployment, schema migration, paid services or provider activation. Backend authentication, persistence, RLS and notifications remain production blockers.
