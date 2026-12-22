# Release 1 Requirements-to-Screen-to-API-to-Database-to-Test Traceability

**Status:** Working traceability baseline for review; not an implementation sign-off  
**Branch:** `work/release1-production-readiness`

| Requirement ID | Business requirement | Screen / journey | Domain/API contract | Database records | Test coverage / status |
|---|---|---|---|---|---|
| BOOK-01 | Organizer sends inquiry; Talent reviews and negotiates | Explore, Talent profile, Inquiry, Booking detail | Booking lifecycle domain; server booking create/review/negotiation APIs pending | bookings, booking_events, participants | Booking lifecycle lookup implemented; UI still local-only; API/DB/E2E pending |
| QUO-01 | Quotation revisions are versioned; accepted terms are immutable | Booking detail / quotation | Quotation create, revise, accept APIs pending | quotations, quotation_versions, quotation_items, approvals | UI locks accepted quotation preview; server immutability tests pending |
| AGR-01 | Agreement is versioned and independently signed by Organizer and Talent | Agreement section in booking detail | `src/domain/agreement.ts`; signature-provider callback verification API pending | agreements, agreement_versions, agreement_signatures, provider_events | Domain tests cover both signers/version matching; legal/provider and server verification pending |
| AGR-02 | Executed agreement copy is released only after the mutually designated milestone is fully Talent-confirmed | Agreement copy access / booking detail | `canReleaseExecutedAgreementCopy`; authenticated release API pending | agreement_copy_releases, payment_milestones, payment_receipts | Domain gate implemented; secure document storage and authorization tests pending |
| PAY-01 | Organizer pays Talent directly; platform never holds or disburses performance funds | Payment milestones in booking detail | `src/domain/direct-payment.ts`; no payment initiation API | payment_schedules, payment_milestones, payment_transfers | Direct-payment domain only; no live bank integration |
| PAY-02 | Evidence is not proof of receipt; only assigned Talent confirms actual receipt | Booking Detail transfer evidence, rejection and receipt confirmation controls | `createTransfer`, `confirmTalentReceipt`, `rejectTransferEvidence` | payment_transfers, payment_evidence, payment_receipts | Domain tests and local UI actions cover evidence, assigned Talent, partial/full confirmation; authenticated server enforcement pending |
| PAY-DM-01 | One transfer references one milestone | Payment evidence upload | Transfer-to-milestone validation | payment_transfers | Domain validation implemented; persistence/API pending |
| PAY-DM-02 | Multiple transfers for one milestone require Talent consent | Split-payment consent | Split consent validation | payment_split_consents, payment_transfers | Domain test case added; server authorization and concurrency tests pending |
| PAY-DM-03 | Reallocation between milestones requires both parties' approval | Payment adjustment proposal | `approveReallocation` | payment_reallocations, payment_approvals | Domain test case added; balance enforcement and persistence pending |
| PAY-DM-04 / 08 | Reversal is a separate event; preserve original receipt and recalculate net confirmed | Booking Detail payment history and reversal controls | `recordPaymentReversal`, `calculateMilestoneSnapshot` | payment_reversals, payment_receipts, payment_events | Domain tests and local UI cover reversal and net outstanding; replacement transfer after rejection/reversal tested; append-only server ledger pending |
| PAY-DM-05 / 06 | Release milestone and schedule changes require mutual approval and version history | Payment schedule / agreement detail | `approveScheduleProposal`, `materializeApprovedSchedule` | payment_schedule_versions, payment_schedule_proposals, payment_approvals | Domain tests cover mutual approval and stale version; agreement amendment workflow pending |
| PAY-DM-07 | Payment dispute closes only after both parties acknowledge | Payment dispute detail | `acknowledgePaymentDispute` | payment_disputes, payment_dispute_acknowledgements | Domain tests cover mutual acknowledgement and identity; Admin facilitation UI/API pending |
| PAY-DM-09 | Evidence is PDF/JPG/JPEG/PNG, max 10 MB/file, private to authorized participants | Payment evidence upload / view | Evidence metadata validation; secure upload/download API pending | payment_evidence, storage_objects, access_audit_events | Metadata validation implemented; MIME sniffing, malware scan, private storage, authorization and retention tests pending |
| PAY-DM-10 | Release 1 currency IDR; integer rupiah only | Quotation and payment forms | `rupiah` validation | All money-bearing records use integer IDR | Domain tests cover invalid numeric values; database constraints and API tests pending |
| COMP-01 | Booking completes only after independent Organizer and Talent confirmations | Event completion section | `src/domain/completion.ts` | completion_confirmations, booking_events | Domain tests cover dual confirmation and Admin restriction; server identity checks pending |
| REV-01 | Reviews only from parties of completed booking | Review form / profile reviews | `canSubmitReview` | reviews, review_moderation_events | Domain tests cover eligibility; review-window and edit policy pending |
| P-12 | Managed Coordination is optional, Organizer-paid, fixed-fee, and scoped | Coordination request / Admin operations | Scoped authorization and coordination API pending | coordination_orders, coordination_authorizations, coordination_activity | Domain/API/UI not implemented; fee trigger, invoice, tax and cancellation decisions pending |
| AUTH-01 | Roles and resource ownership enforced server-side; role switch is not security | Login, account, all private screens | Supabase Auth/session and authorization layer pending | profiles, memberships, role_assignments, authorization_audit | Not implemented; critical production blocker |
| MEDIA-01 | Stories expire after 24 hours; Reels remain on profile; media visibility is owner-controlled | Feed, Talent Studio, public profile | Media publication and expiry API pending | media_assets, posts, stories, visibility_settings | Local preview only; storage, expiry worker and privacy tests pending |

## Screen implementation notes

- The booking detail preview has been relabelled to Agreement execution and dual-party completion confirmation and uses the typed booking lifecycle module.
- The direct-payment domain foundation is connected to a Booking Detail local-preview panel for milestone creation, evidence metadata selection, Talent receipt confirmation/rejection, split-payment consent, reversal records, and agreement-copy release eligibility. It remains component-local state; no server APIs or persistent records are connected. Payment-governance, agreement, and completion modules remain isolated domain foundations.
- The current role selector is a prototype convenience and must never be carried into production as authorization.
- Portfolio, Story, Reel, chat, availability, Open Call and admin metrics remain illustrative/local-preview features.

## API and database boundary

The database names above are proposed logical record groups, not an approved physical schema. They do not authorize migrations. Before implementation, map every record to the reviewed Conceptual Data Model, physical schema, row-level security policy, retention rule, and audit-event contract. Any prior Schema v1.1 payment/escrow assumptions must be reconciled with the direct-payment business model before schema approval.

## Exit criteria

A requirement is not complete merely because a screen or pure function exists. Production traceability requires a verified chain from requirement to screen, authenticated server API, constrained database records, automated tests, and operational controls. No item in this matrix should be marked production-complete until that entire chain has evidence.
