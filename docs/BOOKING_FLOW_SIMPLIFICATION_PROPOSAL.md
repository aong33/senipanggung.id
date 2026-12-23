# SeniPanggung.id Release 1 — Simplified Booking Flow Proposal

**Status:** Approved product decision — implementation in progress  
**Date:** 23 December 2026  
**Branch:** `feature/release1-feature-reconciliation`

## Objective

Reduce the normal booking journey to a short quotation → payment → confirmation → event → final payment flow. SeniPanggung.id coordinates the process and records evidence, but Organizer pays Talent directly. The platform never receives, holds, escrows, settles, refunds, or disburses performance funds.

## Proposed user journey

### 1. Organizer requests a quotation

Organizer selects a Talent and submits:
- Event date and time.
- Venue/location (or online).
- Event type and brief.
- Expected performance duration.
- Requirements and notes.

The request is an inquiry, not a confirmed booking. The date is not reserved yet.

### 2. Talent replies with availability and quotation

Talent responds with:
- Available / unavailable for the requested date.
- Total performance fee.
- Included services and exclusions.
- Payment instructions (bank/account details or other agreed direct-payment method).
- Payment schedule: initial amount and final balance, with due dates or agreed triggers.
- Quotation validity/expiry.

No default deposit percentage is imposed. The Talent proposes the initial amount and final balance. **Initial payment is required by default before the date is confirmed. A zero initial payment is permitted only when the Talent explicitly offers it in the quotation.** The quotation's total and payment schedule must reconcile; the final balance is calculated from the total less the agreed initial payment.

### 3. Organizer accepts and pays the initial amount

Organizer accepts the quotation terms in the app, transfers the agreed initial amount directly to Talent, and uploads transfer evidence.

The app records the accepted quotation snapshot and shows **Awaiting Talent payment confirmation**. The requested date may be shown as a temporary hold only if Talent has marked the date available and the hold policy is configured. The app must show any hold expiry clearly; do not invent a universal expiry duration.

Uploading evidence does not confirm payment and does not yet make the booking confirmed.

### 4. Talent confirms receipt and reserves the date

Talent checks their own bank/payment account and chooses:
- **Confirm payment received**, or
- **Payment not received / evidence needs correction**, with a reason.

When the agreed initial amount is confirmed received, the app marks the booking **Confirmed** and reserves the date. If the payment is partial or short, the booking remains awaiting the required amount unless the Talent explicitly accepts a revised amount/schedule. If the Talent quoted zero initial payment, the Talent can confirm the booking after Organizer acceptance without payment evidence; the full fee remains due after the event.

### 5. Event reminders and coordination

Send automatic reminders to Talent beginning H-7. Recommended schedule:
- H-7: preparation reminder and event details.
- H-3: reconfirm schedule, venue and contact person.
- H-1: final reminder.

Send the Organizer useful coordination reminders too. Reminders are notifications, not new approval gates. Both parties can view the latest accepted event details.

### 6. Event completion and final payment

After the performance, Talent marks **Event completed**. The Organizer is notified and the agreed remaining balance becomes due according to the accepted quotation.

Organizer transfers the remaining balance directly to Talent and uploads evidence. Talent checks actual receipt and confirms it in the app.

Keep event status and payment status separate:
- Event: Upcoming / In progress / Completed / Completion issue.
- Payment: Awaiting initial payment / Awaiting Talent confirmation / Partially received / Initial payment confirmed / Final payment due / Final payment evidence submitted / Fully received / Payment issue.

The booking is **Fully completed** when the event is marked completed and all agreed payments are Talent-confirmed. If the event is completed but the balance is outstanding, show **Event completed — final payment outstanding** rather than hiding the payment obligation.

## Simplifications from the existing workflow

- Do not add a separate agreement-signing step to the standard happy path. Acceptance of the quotation records a dated, versioned snapshot of the agreed event scope, total fee, payment schedule and payment instructions.
- Do not require the Organizer and Talent to configure multiple technical payment milestones. Present the normal case as **Initial payment** and **Final payment**; allow an explicitly agreed alternative schedule only when needed.
- Do not use a fixed deposit percentage. Talent proposes the initial amount and final balance; Organizer accepts or requests a revision.
- Do not treat uploaded transfer evidence as proof of receipt.
- Do not combine event completion with payment settlement.
- Keep Admin out of party confirmations. Admin may assist with reminders and record an issue but cannot confirm receipt or completion on behalf of either party.

## Essential exception handling

- **Talent unavailable:** Talent declines; Organizer can request another date or another Talent.
- **Quotation change:** Any change to date, venue, scope, price or payment schedule requires a revised quotation and Organizer acceptance. Preserve prior versions.
- **Evidence rejected / payment not received:** Talent records a reason; Organizer can upload corrected evidence or contact Talent.
- **Initial payment short:** Keep booking unconfirmed unless Talent explicitly accepts a revised payment arrangement.
- **Late final payment:** Mark overdue and send reminders; do not automatically cancel or impose a penalty not agreed by the parties.
- **Event completed, balance unpaid:** Keep event marked completed and payment marked outstanding. Preserve evidence and send reminders.
- **Event issue / cancellation / no-show:** Provide a report-issue path and preserve both parties' statements. Do not let Admin silently decide a private financial dispute.

## Product state model (proposed)

| Stage | Booking state | Payment state | Owner action |
|---|---|---|---|
| Inquiry | Quotation requested | Not applicable | Organizer requests |
| Quotation | Quotation sent | Not applicable | Talent replies |
| Acceptance | Awaiting initial payment | Initial payment due | Organizer accepts and transfers |
| Evidence | Awaiting Talent confirmation | Initial evidence submitted | Organizer uploads |
| Confirmation | Confirmed | Initial payment received | Talent confirms actual receipt |
| Event | Upcoming / In progress | Final payment not yet due | Reminder and event coordination |
| Post-event | Event completed | Final payment due / evidence submitted | Talent marks event done; Organizer pays |
| Closed | Fully completed | Fully received | Talent confirms final receipt |

## Notifications

- Organizer: quotation received, quotation revised, payment evidence status, booking confirmed, H-7/H-3/H-1 event reminders, event marked completed, final payment due, final payment confirmation.
- Talent: new quotation request, quotation accepted, payment evidence uploaded, booking confirmed, H-7/H-3/H-1 reminders, final payment evidence uploaded, payment confirmation recorded.

## Data and audit requirements

Retain the accepted quotation version and all later revisions; record who accepted, when, and what version. Retain transfer evidence metadata, Talent receipt confirmation/rejection, event completion action, notifications and status history. Never overwrite an earlier payment or confirmation event. Access to bank details and evidence must be restricted to the booking participants and authorized operations staff.

## Approval and implementation boundary

This approved product decision authorizes non-production branch implementation and test updates only. Production, database schema migrations, live APIs, paid providers and production booking behavior remain outside this approval. Implementation must remain consistent with direct Organizer-to-Talent payments and the existing non-billable/no-production-change guardrails.
