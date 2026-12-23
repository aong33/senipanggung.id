# Release 1 Shared Booking Records & Evidence Storage Design

**Status:** Design-only baseline; no migration or provider provisioning authorized.  
**Business model:** Organizer transfers performance payments directly to Talent. SeniPanggung.id never receives, holds, settles, refunds, or disburses those funds.  
**Target stack:** Supabase Auth, PostgreSQL, private Storage; Next.js server-side command handlers.

## 1. Objective

Replace browser-local booking state with one authoritative booking aggregate shared by the assigned Organizer and Talent. Both parties must see the same quotation, one-time negotiation, contract-signing state, payment evidence, Talent receipt attestations, event proof, and completion history from separate accounts/devices.

The browser may cache read-only display data. It must not be the authority for status, actor identity, price, payment confirmation, or permissions.

## 2. Core records

| Table | Purpose | Important constraints |
|---|---|---|
| `bookings` | Booking identity and current aggregate version | Organizer and Talent user IDs fixed; event details; status; integer IDR; version; timestamps |
| `booking_events` | Append-only activity/audit stream | Server-generated actor/time; unique idempotency key per actor/scope; immutable payload |
| `quotations` | Quotation header and version | One current version; accepted version immutable |
| `quotation_versions` | Snapshot of original quote and final decision | Original amount, initial amount, remaining amount, payment instructions, expiry, version |
| `quotation_negotiations` | One Organizer counter-offer and Talent decision | Unique booking/quotation; one counter-offer only; decision is accept counter or retain original |
| `agreements` | Contract identity and immutable document versions | Exact final quotation version; document hash |
| `agreement_signatures` | Independent Organizer/Talent signatures | One valid signature per signer per agreement version; provider evidence verified server-side |
| `payment_milestones` | Initial and final payment schedule | IDR integer; agreed due date; milestone amount; no platform custody |
| `payment_transfers` | Organizer-submitted transfer records | One transfer maps to one milestone; idempotent create |
| `payment_evidence` | Private uploaded screenshot/PDF metadata | Private object key, checksum, MIME, size, uploader, timestamp; immutable |
| `payment_receipts` | Talent's receipt confirmation or rejection | Only assigned Talent; confirmation amount; timestamp; reversal is a separate event |
| `event_completions` | Talent's successful-event declaration | Assigned Talent; description and submitted time |
| `event_evidence` | Photo/video proof of performance | Private object key, MIME, size, uploader; linked to completion |
| `booking_notifications` | In-app/email notification outbox | Unique event/recipient/channel; retry-safe delivery state |

All IDs are opaque UUIDs. Store money as integer IDR (BIGINT), never floating point. Store timestamps as UTC timestamptz. Keep human-facing Indonesian formatting in the UI only.

## 3. Simplified booking state machine

1. Organizer sends inquiry.
2. Talent sends availability and quotation with payment schedule/instructions.
3. Organizer either accepts original quotation or submits exactly one counter-offer.
4. Talent either accepts the counter-offer or retains the original amount. Talent's decision is final; Organizer then accepts or declines that final quotation. No second negotiation.
5. Both parties sign the same immutable agreement version.
6. Organizer submits initial transfer evidence; assigned Talent confirms actual receipt. Only then booking is confirmed.
7. From H-7, reminders are sent to Talent (and optionally Organizer) based on event timezone/date; reminder delivery does not change booking state.
8. After the event, Talent declares successful completion and uploads photo/video proof.
9. Organizer submits remaining transfer evidence; Talent confirms receipt.
10. Booking completes only after final payment receipt confirmation and successful-event submission are present.

Transfer evidence is not proof of settlement. A Talent receipt confirmation is a participant attestation, not bank verification. Payment remains direct between the parties.

## 4. Authorization / RLS

- Organizer may read bookings where `organizer_user_id = auth.uid()`; Talent may read bookings where `talent_user_id = auth.uid()`.
- Only the assigned Organizer can create inquiry, submit one counter-offer, accept final quotation, submit payment evidence, and confirm Organizer-side event details.
- Only assigned Talent can answer availability, create quotation, decide the single counter-offer, sign as Talent, confirm receipt, submit event completion and upload event proof.
- Both parties may read the booking's shared activity, quotation, agreement status, payment milestones and evidence metadata.
- Private file downloads require a server-authorized short-lived signed URL after participant membership check. Never expose public buckets or permanent object URLs.
- Admin access is explicit, audited and least-privilege. Admin cannot sign, confirm receipt, or impersonate a party.
- Ignore client-supplied actor IDs, role labels, timestamps, booking status, receipt state and storage keys. Derive identity from Auth and timestamps from server clock.
- RLS is defense in depth; all mutations also validate participant identity and current aggregate version in server-side commands.

## 5. Storage layout and validation

Use private buckets, subject to provider/legal review:
- `booking-payment-evidence`: PDF/JPG/JPEG/PNG, max 10 MB per file.
- `booking-event-evidence`: JPG/JPEG/PNG and approved video formats, max size/duration to be fixed before implementation.

Object path pattern: `{booking_id}/{milestone_or_completion_id}/{opaque_file_id}`. Never use user-provided filenames as paths. Validate MIME by file signature, extension, size, ownership, booking membership and allowed state server-side. Scan files where supported. Persist checksum and metadata. Downloads are time-limited and audited. Retention/deletion policy requires legal approval.

The current browser-local prototype only persists file names and sizes. It does not persist the file bytes; do not display a restored metadata placeholder as a valid uploaded document.

## 6. Server command/API catalogue

| Command | Actor | Atomic result |
|---|---|---|
| `POST /api/bookings` | Organizer | Create inquiry + event |
| `POST /api/bookings/:id/quotation` | Talent | Create quotation version + event |
| `POST /api/bookings/:id/counter-offer` | Organizer | Consume one negotiation right + event |
| `POST /api/bookings/:id/counter-offer/decision` | Talent | Set final amount to counter or original + event |
| `POST /api/bookings/:id/quotation/accept` | Organizer | Accept exact final version + event |
| `POST /api/bookings/:id/agreement` | Booking parties | Create immutable agreement version |
| `POST /api/bookings/:id/agreement/signature` | Each signer | Verify provider evidence and append signature |
| `POST /api/bookings/:id/payment-transfers` | Organizer | Create transfer and evidence metadata atomically |
| `POST /api/bookings/:id/payment-transfers/:transferId/receipt` | Talent | Confirm/reject receipt; append event |
| `POST /api/bookings/:id/event-completion` | Talent | Create completion declaration and evidence |
| `POST /api/bookings/:id/final-payment` | Organizer | Submit final transfer evidence |
| `POST /api/bookings/:id/final-payment/receipt` | Talent | Confirm final receipt and complete booking |

Every mutation uses `expectedVersion` and `idempotencyKey`. Return the authoritative aggregate and version. Reject stale writes with conflict response; never silently overwrite concurrent changes.

## 7. Notifications

Create durable outbox records in the same transaction as the triggering event. Worker delivery is retryable and idempotent. H-7 reminder schedule uses the event's configured timezone and is recalculated when event date changes with mutual approval. Failed delivery is visible to operations; it does not silently mark a reminder sent.

## 8. Migration / rollout sequence (not authorized yet)

1. Approve data model, retention, video limits, legal basis and privacy notice.
2. Confirm existing Supabase project/environment and credentials; do not create a paid project.
3. Implement schema as a reviewed migration in a non-production branch only after explicit authorization.
4. Add RLS and automated authorization tests before exposing endpoints.
5. Implement private Storage upload/download and server-side validation.
6. Replace localStorage workflow with server commands; retain read-only local cache only.
7. Test two separate accounts and two browsers, concurrency, replay, unauthorized access, file limits and event reminder behavior.
8. Obtain explicit approval before any production migration, paid provider activation or deployment.

## 9. Acceptance criteria

- Organizer and Talent see identical authoritative booking status and activity from separate accounts.
- Reloading or changing devices does not lose booking data or evidence.
- No client can alter another booking or impersonate a participant.
- A second counter-offer is rejected server-side even if crafted outside the UI.
- Contract signatures refer to the same immutable version.
- Evidence files are private, validated and retrievable only by booking participants.
- Organizer upload never changes payment status to received; only Talent's receipt command can do so.
- Event completion requires Talent's proof; final payment requires Organizer evidence and Talent receipt confirmation.
- Every state change is auditable, idempotent and concurrency-safe.
