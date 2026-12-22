# Release 1 Audit Event & API Contract Baseline

**Status:** Design baseline for review; not an implementation sign-off  
**Business model:** Organizer pays Talent directly. SeniPanggung.id does not receive, hold, settle, refund, or disburse performance funds.  
**Environment:** No production endpoints, database migrations, provider activation, or paid resources are authorized by this document.

## 1. Contract principles

1. All state-changing operations are authenticated server-side. Client-supplied role labels, actor IDs, booking IDs, status values, amounts, and timestamps are untrusted.
2. Authorization is checked against the booking participant records and current resource state on every request.
3. The server derives the actor identity and authoritative timestamp from the authenticated session and server clock.
4. Financial evidence is a participant-supplied document, not bank verification. Only the assigned Talent may attest to actual receipt.
5. State changes are append-only events. Corrections, rejections, reversals, replacements, and amendments create new records; they never overwrite prior evidence or confirmations.
6. Every multi-record state transition is atomic and concurrency-safe. A stale version or duplicate idempotency key cannot apply twice.
7. Admin operations are limited to monitoring, moderation where separately authorized, and scoped facilitation. Admin cannot impersonate either booking party or adjudicate payment settlement.

## 2. Common command envelope

Every authenticated write command should carry:
- `idempotencyKey`: client-generated opaque key, unique per actor and operation scope.
- `bookingId`: target booking identifier.
- `expectedVersion`: expected aggregate version where the resource is versioned.
- `payload`: operation-specific fields only.

The server adds:
- `eventId`: server-generated immutable identifier.
- `actorUserId` and resolved `actorRole`: from authenticated membership, never from payload.
- `occurredAt`: server-generated UTC timestamp.
- `correlationId`: request trace identifier.
- `schemaVersion`: event contract version.

Reject duplicate keys with a deterministic replay response; reject reuse of the same key with a different payload hash. Use optimistic concurrency or row locks for competing writes.

## 3. API command catalogue

| Area | Command | Authorized actor | Required validation / result |
|---|---|---|---|
| Booking | Create inquiry | Organizer | Talent is discoverable/eligible; create inquiry and initial event |
| Booking | Review inquiry | Assigned Talent | Only assigned Talent; accept, reject, or request negotiation |
| Quotation | Create/revise quotation | Booking parties per workflow | Version increment; accepted version becomes immutable |
| Quotation | Accept quotation | Organizer | Accept exact current version; stale version rejected |
| Agreement | Request signatures | Booking parties | Immutable document hash and version; both signer identities fixed |
| Agreement | Provider callback | Verified provider integration | Verify callback signature, envelope, document hash, signer, nonce and replay |
| Payment | Create milestone | Organizer and Talent through agreed schedule | IDR safe integer, valid date, same booking/currency |
| Payment | Submit transfer evidence | Assigned Organizer | One transfer to one milestone; file validation and private object ownership |
| Payment | Confirm receipt | Assigned Talent | Actor must be assigned Talent; positive amount; cumulative net receipt cannot exceed milestone |
| Payment | Reject evidence | Assigned Talent | Reason required; preserve submitted evidence |
| Payment | Record reversal | Authorized participant recording event | Link to original receipt; reversal cannot exceed unreversed receipt |
| Payment | Approve schedule amendment | Organizer or Talent | Each party once; expected version must be current |
| Payment | Approve reallocation | Organizer or Talent | Both parties; same booking/currency; available net confirmed balance |
| Payment | Acknowledge dispute | Actual Organizer or Talent | Own identity only; resolution only after both acknowledgements |
| Agreement | Release executed copy | Server eligibility gate | Both signatures and full Talent-confirmed designated milestone |
| Completion | Confirm event completion | Organizer and Talent separately | Own party identity; immutable independent confirmation |
| Review | Submit review | Actual booking party | Booking completed; one review per party per booking |
| Media | Publish Story/Reel | Asset owner | Visibility, media validation; Story expiry at 24h; Reel remains until owner removes |
| Admin | Add facilitation note | Authorized Admin | Append-only note; no financial or party-state mutation |

## 4. Audit event catalogue

Recommended event names (versioned independently from UI labels):
- `booking.inquiry_created`, `booking.reviewed`, `booking.status_changed`
- `quotation.created`, `quotation.revised`, `quotation.accepted`
- `agreement.version_created`, `agreement.signature_requested`, `agreement.party_signed`, `agreement.executed`, `agreement.copy_released`
- `payment.schedule_proposed`, `payment.schedule_party_approved`, `payment.schedule_version_activated`
- `payment.transfer_evidence_submitted`, `payment.receipt_partially_confirmed`, `payment.receipt_confirmed`, `payment.evidence_rejected`
- `payment.reversal_recorded`, `payment.reallocation_proposed`, `payment.reallocation_party_approved`, `payment.reallocation_applied`
- `payment.dispute_opened`, `payment.dispute_party_acknowledged`, `payment.dispute_resolved_by_mutual_acknowledgement`
- `booking.completion_confirmed`, `booking.completion_disputed`, `review.submitted`, `review.reported`, `review.moderated`
- `media.asset_uploaded`, `media.story_published`, `media.story_expired`, `media.reel_published`, `media.visibility_changed`
- `admin.facilitation_note_added`, `admin.moderation_action_recorded`

Event records must not store raw payment-card/bank credentials, passwords, access tokens, full signed URLs, or unnecessary sensitive personal data. Store private file object keys and validated metadata, not publicly accessible URLs.

## 5. Payment invariants

- IDR only in Release 1; amounts are positive safe integers in rupiah.
- One transfer references exactly one booking and one milestone.
- Multiple transfers against one milestone require recorded Talent consent to split payment.
- Evidence upload does not increase confirmed receipts.
- A receipt is valid only when the assigned Talent confirms it.
- Net confirmed receipt = valid Talent-confirmed receipt amounts minus linked reversal amounts; each reversal is bounded by the unreversed amount of its receipt.
- Reallocation requires both parties and cannot exceed eligible net confirmed balance.
- Milestone completion requires net confirmed amount equal to agreed amount; excess is rejected.
- A payment dispute is resolved only after both actual parties acknowledge the same dispute version.
- No automatic cancellation, refund, penalty, or agreement-copy revocation is inferred from a late payment or reversal.

## 6. File handling and access

- Accept PDF, JPEG and PNG only; maximum 10 MB per file.
- Validate extension, declared MIME, file signature, size, and malware scan result server-side.
- Upload into private storage using generated object keys; never trust client paths.
- Authorize every download against booking participation and current permissions.
- Record upload, view/download, replacement, and deletion/retention actions in access audit events.
- Corrections create a new evidence record; original evidence remains retained according to approved retention policy.
- Retention period, legal hold, deletion workflow, and malware-scanning provider remain subject to privacy/legal and provider review.

## 7. Concurrency, retries and failure handling

- Use database transactions for command + event + projection updates.
- Enforce unique idempotency scope and unique event IDs.
- Lock or compare-and-swap the relevant booking, milestone, schedule version, or dispute version.
- On conflict, return a conflict response with current version; do not silently retry a stale business decision.
- External signature callbacks must be signature-verified, replay-protected, and idempotent.
- Outbound notifications use an outbox pattern; retries cannot duplicate the underlying business event.
- A failed notification must not roll back an already committed business event.

## 8. Error response model

Use stable machine-readable codes:
- `AUTHENTICATION_REQUIRED` (401)
- `FORBIDDEN_BOOKING_PARTICIPANT` (403)
- `RESOURCE_NOT_FOUND` (404; avoid leaking private resource existence)
- `VALIDATION_ERROR` (400/422)
- `IDEMPOTENCY_CONFLICT` (409)
- `STALE_VERSION` (409)
- `BUSINESS_RULE_VIOLATION` (422)
- `UPLOAD_REJECTED` (413/415/422)
- `RATE_LIMITED` (429)
- `INTERNAL_ERROR` (500; return correlation ID, never stack traces)

## 9. Required security and integration tests

- Cross-booking IDOR attempts for every read/write resource.
- Organizer attempting to confirm Talent receipt; Talent attempting to submit Organizer evidence.
- Admin attempting party confirmation, dispute resolution, schedule approval, or financial mutation.
- Duplicate idempotency key and same-key/different-payload cases.
- Concurrent receipt confirmations that would exceed milestone amount.
- Concurrent schedule amendment approvals against stale versions.
- Reversal replay, over-reversal, duplicate reversal, and replacement transfer.
- Split-payment consent mismatch and revocation policy.
- File MIME spoofing, oversized file, path traversal, unauthorized download, and malware rejection.
- Signature callback invalid signature, replay, wrong envelope, wrong document hash and wrong signer.
- Completion/review before both confirmations.
- Story expiry boundary and unauthorized visibility change.
- Admin audit note cannot mutate payment or booking state.

## 10. Not yet implemented / external gates

This is a contract baseline, not a claim that the endpoints exist. Server routes, Supabase Auth/RLS, database constraints, private storage, event persistence, outbox, malware scanning, provider callback verification, observability, backups, restore tests, and CI remain to be implemented and verified. Physical schema and migrations remain paused. Indonesian legal/privacy review and e-signature provider validation remain external approval gates.
