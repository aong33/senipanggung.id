# Release 1 Shared Booking Data Dictionary & Constraint Catalogue

**Status:** Logical schema specification only. Not an executable migration.  
**Baseline rule:** Reconcile with approved Schema v1.1 before any physical schema change. Do not create duplicate or parallel tables where an existing approved table can be extended safely.

## Common conventions

- Primary keys: UUID generated server-side.
- Foreign keys: explicit and indexed for every booking relationship.
- Currency: `IDR` only; money stored as positive/non-negative BIGINT rupiah, never decimal/floating point.
- Timestamps: UTC `timestamptz`; event date/time retains IANA timezone separately.
- Mutable aggregate: `bookings.version` increments exactly once per successful state-changing command.
- Audit records: append-only; corrections represented by compensating events.
- Actor: server derives from authenticated Supabase Auth subject; never accept actor identity from client payload.
- Files: database stores metadata and opaque private object key only, never binary bytes or permanent public URL.

## Logical records

### bookings
- `id`, `organizer_user_id`, `talent_user_id`, `status`, `version`
- Event: `event_title`, `event_type`, `starts_at`, `ends_at`, `timezone`, `venue_name`, `venue_address`, `city`, `requirements`
- `created_at`, `updated_at`
- Checks: organizer and talent differ; version >= 1; end after start; timezone is a valid IANA identifier at API boundary.
- Indexes: organizer + updated_at; talent + updated_at; status + starts_at.

### booking_events
- `id`, `booking_id`, `aggregate_version`, `event_type`, `actor_user_id`, `actor_role`, `occurred_at`, `idempotency_key`, `payload`
- Unique: (booking_id, aggregate_version); (booking_id, actor_user_id, idempotency_key).
- Append-only. Payload allowlist only; no secrets, bank credentials, raw signature tokens or file bytes.

### quotations / quotation_versions
- Quotation parent: `id`, `booking_id`, `current_version`, `status`.
- Version: `id`, `quotation_id`, `version_number`, `quoted_by_talent_id`, `total_amount_idr`, `initial_amount_idr`, `final_amount_idr`, `payment_instructions`, `expires_at`, `created_at`.
- Checks: all amounts integer and positive; initial + final = total; version unique per quotation; sent versions immutable.
- Payment instructions should be displayed only to the assigned Organizer and Talent; validate and sanitize content. Do not collect bank login credentials.

### quotation_negotiations
- `id`, `quotation_version_id`, `booking_id`, `organizer_user_id`, `talent_user_id`, `counter_amount_idr`, `organizer_note`, `submitted_at`, `talent_decision`, `final_amount_idr`, `decided_at`.
- Unique: quotation_version_id (one counter-offer per quotation version). Business policy should clarify whether a new Talent-issued quotation version resets negotiation entitlement; recommended: each quotation version may receive one counter-offer, but no second round after Talent's decision.
- Only Organizer submits; only assigned Talent decides once. Decision is accept counter or retain original.

### agreements / agreement_versions / agreement_signatures
- Agreement version references exact accepted quotation version and stores immutable document object key + SHA-256 hash.
- Signatures: agreement version, signer user ID, signer role, provider envelope/reference, provider verified timestamp and evidence metadata.
- Unique signer per agreement version; Organizer and Talent must be distinct and match booking participants.
- A typed-name checkbox is not equivalent to verified electronic signature. Provider/legal review required.

### payment_milestones / payment_transfers / payment_evidence / payment_receipts
- Milestone: booking, label (initial/final), amount IDR, due date, schedule version, agreement release flag.
- Transfer: one milestone, Organizer actor, amount IDR, submitted timestamp, status; no client-set received status.
- Evidence: transfer, uploader, opaque private object key, original display filename, detected MIME, byte size, SHA-256 checksum, uploaded timestamp.
- Receipt: transfer, Talent actor, amount IDR, decision (confirmed/rejected), reason, timestamp.
- Only assigned Talent can append receipt confirmation/rejection. Transfer evidence submission must never mark payment received.
- Unique transfer/evidence idempotency key; receipt rows immutable. Reversals are separate compensating records.

### event_completions / event_evidence
- Completion: booking, assigned Talent actor, completion statement, submitted timestamp.
- Evidence: completion, uploader, private object key, detected MIME, byte size, checksum, timestamp.
- Only assigned Talent may submit. At least one validated event-evidence file required before completion claim can be accepted.
- Allowed media formats, maximum bytes, video duration, scanning and retention require explicit product/security decision before implementation.

### booking_notifications
- Booking, recipient, channel, notification type, scheduled time, timezone, delivery status, attempts, last error, unique deduplication key.
- H-7 reminder uniqueness: booking + recipient + event date/version + reminder type. Reschedule invalidates/recalculates pending reminder and retains audit trail.

## Required indexes and delete behavior

- Index all foreign keys and participant lookup columns.
- Use RESTRICT for deleting booking participants and referenced immutable financial/agreement records.
- Prefer soft deactivation for user accounts; preserve contractual/audit records according to approved retention policy.
- Avoid cascading deletes from bookings into evidence, signatures, receipts or audit events.
- Add partial unique indexes for one negotiation per quotation version and one active agreement version per accepted quotation as appropriate.
- Do not add indexes or constraints until checked against Schema v1.1 to avoid name collisions and duplicate policy definitions.

## State ownership and computed status

Do not let the client directly update `bookings.status`. Status is computed by trusted commands from persisted facts:
- `confirmed`: accepted quotation + both verified agreement signatures + initial milestone fully Talent-confirmed.
- `event_completed_pending_final_payment`: Talent completion declaration and valid event proof exist, final payment not fully Talent-confirmed.
- `completed`: completion declaration/proof exist and final milestone is fully Talent-confirmed.
- A transfer evidence upload never causes a received state.
- Rejected evidence, partial receipt, or payment reversal must preserve the timeline and recalculate outstanding balance.

## Decisions still required before physical schema

1. Confirm the approved Schema v1.1 source file and reconcile every proposed entity with it.
2. Define whether a new Talent quotation version permits one fresh Organizer counter-offer; recommended one per version, no repeated rounds.
3. Define whether initial/final split is always required or may be a single 100% initial payment; support both using milestones.
4. Finalize event evidence media types, per-file maximum size, total booking quota and video duration.
5. Approve legal retention periods and deletion/anonymization policy for financial evidence, event media and signed agreements.
6. Confirm signature provider and callback verification contract.
7. Confirm admin roles and exact operational access boundaries.

## Implementation gate

This document is a review artefact. No SQL migration, RLS policy deployment, storage bucket, Supabase project, provider activation or production change is included or authorized.
