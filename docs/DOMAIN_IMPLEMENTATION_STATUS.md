# Release 1 Domain Implementation Status

**Status:** Non-production domain foundation; review required  
**Branch:** `work/release1-production-readiness`

## Implemented as isolated TypeScript modules

| Domain | Module | Current coverage |
|---|---|---|
| Booking lifecycle | `src/domain/booking-lifecycle.ts` | Typed status vocabulary and allowed transition lookup |
| Direct payment tracking | `src/domain/direct-payment.ts` | IDR integer amounts, milestone/transfer association, evidence metadata validation, split-payment consent gate, Talent receipt confirmations, partial receipt, reversal event, net milestone snapshot, agreement-copy release eligibility flag |
| Agreement | `src/domain/agreement.ts` | Two-party signatures against one agreement version; provider evidence references; copy-release eligibility gate separated from execution |
| Completion and reviews | `src/domain/completion.ts` | Independent Organizer and Talent completion confirmations; Admin cannot substitute; review eligibility after both confirmations |
| Payment governance | `src/domain/payment-governance.ts` | Schedule versioning, strict calendar-date validation, mutual schedule/reallocation approval, and two-party payment-dispute acknowledgement |
| Admin payment monitoring | `src/components/admin-payment-monitoring.tsx` | Illustrative read-only case queue, search/filter, transaction activity timeline, and timestamped local facilitation notes; not connected to persistent payment records |

## Important semantics

- The platform records participant-submitted evidence and Talent attestations. It does not independently verify bank settlement or initiate, receive, hold, or disburse funds.
- Evidence is not equivalent to receipt confirmation.
- A payment transfer references exactly one milestone.
- Multiple transfers for one milestone require an explicit recorded split-payment consent.
- A milestone is fully received only when net Talent-confirmed receipts equal the agreed milestone amount.
- Reversal is a separate event and must not overwrite the original receipt confirmation.
- Agreement execution requires both parties' signatures against the same version.
- Executed-copy release is a separate gate requiring the designated milestone to be fully Talent-confirmed.
- Booking completion and review eligibility require independent confirmation from both parties.

## Limitations — not production controls

These modules are pure domain logic. The frontend now uses the typed booking lifecycle module and the local booking preview has been renamed to Agreement execution and dual-party completion confirmation. Direct-payment and payment-governance modules are not yet wired into the frontend, API, database, authentication, provider callbacks, or persistent audit store. The current function parameters are trusted inputs; production must enforce user identity, role, ownership, idempotency, concurrency, evidence scanning, and append-only storage on the server.

The payment snapshot currently accepts caller-supplied reversal records and status dates; a production ledger must derive those records from an authoritative append-only event store and validate every reversal against remaining unreversed receipt amounts. Agreement provider evidence references are placeholders for server-verified provider callbacks, not proof of legal validity. Split-payment consent identity must be tied to authenticated, separately recorded approvals from both parties. The current payment-governance functions model approval data but do not authenticate the actors or apply transactional locking.

## Verification status

Domain test files and an npm test command have been added. Tests have **not yet been executed** because this environment cannot reach GitHub to clone the branch and no local dependency installation is available. Do not describe these tests as passing until run in a controlled environment.

The end-to-end requirement mapping is maintained in `docs/RELEASE1_TRACEABILITY.md`. It distinguishes domain-only progress from server/API/database/test completion.

## Next implementation sequence

1. Continue reconciling the demo UI with these domain modules; the old SPK/BAP/deposit/settlement vocabulary has been removed from the active booking detail preview, but other prototype screens still require review.
2. Connect the Admin payment monitoring view to authorized server-side payment records, immutable evidence metadata, and append-only audit events; keep Admin actions strictly facilitative.
3. Complete server-side payment schedule amendments, mutual reallocation, dispute acknowledgement, and full audit-event projections.
3. Define server API contracts and the Requirements-to-Screen-to-API-to-Database-to-Test mappings.
5. Prepare physical schema and row-level authorization policies as review artifacts only.
6. Implement authenticated server actions and persistent storage only after backend provisioning is explicitly approved.
7. Run unit, integration, security, accessibility, responsive and end-to-end suites before release review.
