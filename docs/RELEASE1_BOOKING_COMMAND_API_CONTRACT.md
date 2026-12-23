# Release 1 Booking Command API Contract

**Status:** Contract specification for review; endpoints are not deployed.  
**Authentication:** Supabase Auth session; server derives actor from `auth.uid()`.  
**Money:** Integer IDR only.  
**Payments:** Direct Organizer-to-Talent transfer; the platform does not receive or hold performance funds.

## Shared response envelope

Successful commands return the authoritative booking snapshot and event cursor:

```json
{
  "bookingId": "uuid",
  "version": 12,
  "status": "awaiting_initial_receipt",
  "eventCursor": "opaque-cursor",
  "result": {}
}
```

Errors use stable codes:
- `UNAUTHENTICATED` — no valid session.
- `NOT_A_PARTICIPANT` — actor is not the assigned Organizer or Talent.
- `FORBIDDEN_ACTION` — participant role cannot perform this command.
- `INVALID_STATE` — workflow precondition is not met.
- `VALIDATION_ERROR` — malformed or invalid data.
- `VERSION_CONFLICT` — `expectedVersion` is stale; return current version, do not apply mutation.
- `IDEMPOTENCY_CONFLICT` — key was reused with a different request body.
- `FILE_REJECTED` — file failed size, MIME, signature, malware or policy validation.

Every mutation requires `expectedVersion` and an `idempotencyKey` (UUID). A retry with the same key and identical body returns the original result and must not duplicate events, transfers, receipts or notifications.

## Commands

### 1. Organizer creates inquiry

`POST /api/bookings`

Request: talent profile ID, event title/type, event date/time, IANA timezone, venue/city, event requirements, expected budget (optional), notes.

Server: verifies Organizer session, resolves Talent profile to an eligible Talent user ID, creates booking in `inquiry_sent`, appends event, queues Talent notification.

### 2. Talent responds and sends quotation

`POST /api/bookings/{bookingId}/quotation`

Request: availability (`available` or `unavailable`), quoted total IDR, initial payment amount, final payment amount, due dates, payment instructions, quotation expiry, note.

Server: assigned Talent only; verifies integer amounts, initial + final = total, valid due dates, availability and booking state. Saves immutable quotation version and notifies Organizer.

### 3. Organizer accepts original or submits one counter-offer

- `POST /api/bookings/{bookingId}/quotation/accept`
- `POST /api/bookings/{bookingId}/counter-offer`

Counter request: amount IDR and optional note. Unique constraint/transaction lock ensures only one counter-offer can ever be submitted for that quotation. No second negotiation route is provided.

### 4. Talent decides counter-offer

`POST /api/bookings/{bookingId}/counter-offer/decision`

Request decision: `accept_counter_offer` or `retain_original`.

Assigned Talent only, exactly once. Server fixes the final quotation amount and notifies Organizer. Organizer then accepts or declines that final quotation; no further counter-offer is allowed.

### 5. Contract and signatures

- `POST /api/bookings/{bookingId}/agreement`
- `POST /api/bookings/{bookingId}/agreement/signature`

Agreement references the accepted quotation version and immutable document hash. Each participant signs independently through the selected signature provider. Store provider envelope/reference, signer identity, signed timestamp and verification evidence. A button click or typed name is not a legally verified e-signature. Provider and legal validation are release gates.

### 6. Initial payment evidence and Talent receipt

- `POST /api/bookings/{bookingId}/payment-transfers`
- `POST /api/bookings/{bookingId}/payment-transfers/{transferId}/receipt`

Organizer uploads transfer evidence for the initial milestone. Evidence upload creates a submitted transfer, never a received status. Only assigned Talent can confirm actual bank receipt or reject the evidence with a reason. Booking becomes confirmed only after agreement execution and full initial milestone receipt confirmation.

### 7. H-7 reminders

Scheduler command is internal, not callable by either participant:
- Select confirmed bookings whose event local date is exactly seven calendar days away in the booking's IANA timezone.
- Queue a unique reminder per booking, recipient and reminder rule.
- Recalculate pending reminders after a mutually approved event-date/timezone change.
- Retry delivery safely; never create duplicate reminder events.
- Delivery failure is visible to operations and does not alter booking status.
- Reminder is sent to Talent; Organizer reminder is optional and separately configured.

### 8. Talent declares event completion and uploads proof

`POST /api/bookings/{bookingId}/event-completion`

Assigned Talent only. Request: completion statement and one or more photo/video evidence files. Server validates file content and links each object to the completion record. This creates a completion claim, not a completed booking.

### 9. Organizer pays remaining amount; Talent confirms

- `POST /api/bookings/{bookingId}/final-payment`
- `POST /api/bookings/{bookingId}/final-payment/receipt`

Organizer uploads final transfer evidence. Assigned Talent confirms actual receipt. Booking reaches `completed` only when the event completion claim and proof exist, the final milestone is fully Talent-confirmed, and all required agreement conditions are satisfied.

## File upload protocol

Use a two-step private upload flow:
1. Authenticated server command authorizes booking participant, expected evidence purpose, size and allowed MIME; returns a short-lived upload authorization for a generated opaque object key.
2. Client uploads directly to private Storage; server finalization verifies object ownership, actual byte size, file signature/MIME, checksum, booking state and evidence purpose before inserting immutable evidence metadata.

Never trust filename, browser MIME, claimed size, object key, user ID or bucket name from the client. Never expose permanent public URLs. Download requires participant authorization and a short-lived signed URL.

Payment evidence: PDF/JPG/JPEG/PNG, max 10 MB per file (existing approved rule). Event evidence: allowed photo/video formats and max size/duration must be finalized before implementation; do not assume unlimited video upload.

## Concurrency and audit

- Lock booking aggregate row or use optimistic version compare-and-swap inside one transaction.
- Insert booking event and notification outbox row in the same transaction as the mutation.
- Append-only events record event type, booking ID, authenticated actor, server timestamp, aggregate version, idempotency key and minimized structured metadata.
- Do not store payment account credentials or full bank statements.
- Do not store raw signature secrets or provider access tokens in event payloads.
- Do not store uploaded file bytes in database rows.
- Do not let Admin act as Organizer or Talent.

## Release gates

No endpoint or storage flow is considered production-ready until:
- RLS and server authorization tests pass using separate Organizer, Talent and unrelated-user accounts.
- File validation and private download tests pass.
- Idempotency, concurrency and replay tests pass.
- H-7 timezone, daylight-saving and rescheduling tests pass.
- Legal/privacy retention and signature-provider validation are complete.
- User explicitly authorizes schema migration, provider activation and production rollout.
