# Release 1 Requirements-to-Screen-to-API-to-Database-to-Test Traceability

**Status:** Working traceability baseline for review; not an implementation sign-off  
**Branch:** `feature/release1-feature-reconciliation`

| Requirement ID | Business requirement | Screen / journey | Domain/API contract | Database records | Test coverage / status |
|---|---|---|---|---|---|
| BOOK-01 | Organizer sends inquiry; Talent reviews and negotiates | Explore, Talent profile, Inquiry, Booking detail | `GET/POST /api/bookings` now provides authenticated participant list and Organizer inquiry creation; review/negotiation transition APIs pending | `bookings`, `booking_events`; migration not applied | API source added; live DB, UI integration, authorization tests and E2E remain pending |
| QUO-01 | Quotation revisions are versioned; accepted terms are immutable | Booking detail / quotation | `POST /api/bookings/[bookingId]/quotations` supports Talent quotation issue; database command validates participant, status, IDR amount and appends versions. Organizer final acceptance and post-acceptance immutability remain pending | `quotation_versions`, `bookings`, `booking_events`; migration not applied | API and SQL source added; database execution, UI integration, acceptance command and E2E pending |
| AGR-01 | Agreement is versioned and independently signed by Organizer and Talent | Agreement section in booking detail | `src/domain/agreement.ts`; signature-provider callback verification API pending | agreements, agreement_versions, agreement_signatures, provider_events | Domain tests cover both signers/version matching; legal/provider and server verification pending |
| AGR-02 | Executed agreement copy is released only after the mutually designated milestone is fully Talent-confirmed | Agreement copy access / booking detail | `canReleaseExecutedAgreementCopy`; authenticated release API pending | agreement_copy_releases, payment_milestones, payment_receipts | Domain gate implemented; secure document storage and authorization tests pending |
| PAY-01 | Organizer pays Talent directly; platform never holds or disburses performance funds | Payment milestones in booking detail | `src/domain/direct-payment.ts`; no payment initiation API | payment_schedules, payment_milestones, payment_transfers | Direct-payment domain only; no live bank integration |
| PAY-02 | Evidence is not proof of receipt; only assigned Talent confirms actual receipt | Booking Detail transfer evidence, rejection and receipt confirmation controls | `createTransfer`, `confirmTalentReceipt`, `rejectTransferEvidence` | payment_transfers, payment_evidence, payment_receipts | Domain tests and local UI actions cover evidence, assigned Talent, partial/full confirmation; authenticated server enforcement pending |
| PAY-DM-01 | One transfer references one milestone | Payment evidence upload | Transfer-to-milestone validation | payment_transfers | Domain validation implemented; persistence/API pending |
| PAY-DM-02 | Multiple transfers for one milestone require Talent consent | Split-payment consent | Split consent validation | payment_split_consents, payment_transfers | Domain test case added; server authorization and concurrency tests pending |
| PAY-DM-03 | Reallocation between milestones requires both parties' approval | Payment adjustment proposal | `approveReallocation` | payment_reallocations, payment_approvals | Domain test case added; balance enforcement and persistence pending |
| PAY-DM-04 / 08 | Reversal is a separate event; preserve original receipt and recalculate net confirmed | Booking Detail payment history and reversal controls | `recordPaymentReversal`, `calculateMilestoneSnapshot` | payment_reversals, payment_receipts, payment_events | Domain tests and local UI cover reversal and net outstanding; replacement transfer after rejection/reversal tested; append-only server ledger pending |
| PAY-DM-05 / 06 | Release milestone and schedule changes require mutual approval and version history | Booking Detail payment governance panel | `approveScheduleProposal`, `materializeApprovedSchedule`; local preview approval flow | payment_schedule_versions, payment_schedule_proposals, payment_approvals | Domain tests and local UI preview cover two-party approval and stale version; durable version history, authenticated approvals and agreement amendment workflow pending |
| PAY-DM-07 | Payment dispute closes only after both parties acknowledge | Booking Detail dispute panel; Admin facilitation note | `acknowledgePaymentDispute`; local preview open/acknowledge flow | payment_disputes, payment_dispute_acknowledgements | Domain tests and local UI preview cover mutual acknowledgement and identity; Admin payment monitoring preview includes illustrative queue, filters, timeline and local facilitation notes; shared booking data, server identity enforcement and durable audit history pending |
| PAY-DM-09 | Evidence is PDF/JPG/JPEG/PNG, max 10 MB/file, private to authorized participants | Payment evidence upload / view | Evidence metadata validation; secure upload/download API pending | payment_evidence, storage_objects, access_audit_events | Metadata validation implemented; MIME sniffing, malware scan, private storage, authorization and retention tests pending |
| PAY-DM-10 | Release 1 currency IDR; integer rupiah only | Quotation and payment forms | `rupiah` validation | All money-bearing records use integer IDR | Domain tests cover invalid numeric values; database constraints and API tests pending |
| COMP-01 | Booking completes only after independent Organizer and Talent confirmations | Event completion section | `src/domain/completion.ts` | completion_confirmations, booking_events | Domain tests cover dual confirmation and Admin restriction; server identity checks pending |
| REV-01 | Reviews only from parties of completed booking | Review form / profile reviews | `canSubmitReview` | reviews, review_moderation_events | Domain tests cover eligibility; review-window and edit policy pending |
| P-12 | Managed Coordination is optional, Organizer-paid, fixed-fee, and scoped | Coordination request / Admin operations | Scoped authorization and coordination API pending | coordination_orders, coordination_authorizations, coordination_activity | Domain/API/UI not implemented; fee trigger, invoice, tax and cancellation decisions pending |
| AUTH-01 | Roles and resource ownership enforced server-side; role switch is not security | Login, account, all private screens | Supabase Auth/session and authorization layer pending | profiles, memberships, role_assignments, authorization_audit | Not implemented; critical production blocker |
| MEDIA-01 | Stories expire after 24 hours; Reels remain on profile; Story archive is private | Feed, Talent Studio, Story viewer/archive | Media publication and expiry API pending | media_assets, posts, stories, visibility_settings | Local preview only; persistent storage, expiry worker and privacy tests pending |\n| MEDIA-02 | All saved Talent portfolio photos/videos are public by default; no per-work Featured selection required | Talent Studio portfolio manager; read-only shared public profile gallery | Public portfolio media query/upload/publish API pending | talent_portfolio_works, talent_media, Supabase Storage public/private buckets | Gallery UI implemented; browser object URLs/local React state only. Storage/RLS/persistence design documented in `docs/RELEASE1_TALENT_MEDIA_STORAGE_DESIGN.md`; backend and cross-device acceptance tests pending |

## Screen implementation notes

- The booking detail preview has been relabelled to Agreement execution and dual-party completion confirmation and uses the typed booking lifecycle module.
- The direct-payment domain foundation is connected to a Booking Detail local-preview panel for milestone creation, evidence metadata selection, Talent receipt confirmation/rejection, split-payment consent, reversal records, agreement-copy release eligibility, mutual payment-schedule amendment approvals, and two-party payment-dispute acknowledgement. It remains component-local state; no server APIs or persistent records are connected. Agreement and completion modules remain isolated domain foundations.
- The current role selector is a prototype convenience and must never be carried into production as authorization.
- Admin Payment Monitoring Workspace now includes an illustrative queue for overdue, partial, disputed, reversed and completed cases, search/status filters, event timeline and local-only facilitation notes. It is not connected to Booking Detail state, authenticated APIs, or durable audit storage. The API and append-only audit event contract is documented in `docs/RELEASE1_AUDIT_EVENT_API_CONTRACT.md`.\n- Portfolio, Story, Reel, chat, availability, Open Call and admin metrics remain illustrative/local-preview features. Public profile gallery renders every media item present in local portfolio state, but uploads are not yet persistent or shareable across devices.

## API and database boundary

The database names above are proposed logical record groups, not an approved physical schema. They do not authorize migrations. Before implementation, map every record to the reviewed Conceptual Data Model, physical schema, row-level security policy, retention rule, and audit-event contract. Any prior Schema v1.1 payment/escrow assumptions must be reconciled with the direct-payment business model before schema approval.

## Exit criteria

A requirement is not complete merely because a screen or pure function exists. Production traceability requires a verified chain from requirement to screen, authenticated server API, constrained database records, automated tests, and operational controls. No item in this matrix should be marked production-complete until that entire chain has evidence.


## Simplified booking flow decision — 23 December 2026

| Requirement | Screen / journey | Domain implementation | Test coverage | Status |
|---|---|---|---|---|
| Organizer requests quotation; Talent responds with availability, total fee, payment instructions, initial amount and final balance | Quotation request and Talent quotation response | `src/domain/simple-booking-flow.ts` validates IDR totals, split, availability and payment instructions | `tests/domain/simple-booking-flow.test.ts` | Domain foundation added; screen integration pending |
| Initial payment is required by default; Talent may explicitly quote zero initial payment | Accept quotation / payment step | `acceptSimpleQuotation`, `confirmZeroInitialPaymentBooking` | Standard and zero-initial paths covered | Domain foundation added |
| Organizer uploads evidence; only Talent confirms actual receipt | Payment evidence and Talent confirmation | `submitInitialPaymentEvidence`, `confirmSimplePaymentReceipt` | Evidence amount and Talent identity validation covered | Domain foundation added; persistent evidence/API pending |
| Talent confirms booking after agreed initial payment (or explicitly offered zero initial payment) | Booking confirmation | `confirmSimplePaymentReceipt`, `confirmZeroInitialPaymentBooking` | Positive and zero initial cases covered | Domain foundation added |
| Talent marks event completed; Organizer pays balance; Talent confirms receipt | Event completion and final payment | `markSimpleEventCompleted`, `submitFinalPaymentEvidence`, `confirmSimplePaymentReceipt` | Final balance and receipt path covered | Domain foundation added; reminders/API pending |
| Booking is fully complete only after event completion and Talent-confirmed final payment | Booking summary | Separate event and payment stages in `SimpleBookingSnapshot` | Completion state tests | Domain foundation added |

The approved decision is recorded in `docs/RELEASE1_SIMPLIFIED_BOOKING_DECISION.md`. This new module is additive and not yet wired into the existing Booking Detail screen or persistent backend. Do not treat the old agreement-signature/dual-completion flow as removed from the UI until screen integration and regression tests are complete.


### Portfolio media domain validation update — 23 December 2026

- Added `src/domain/portfolio-media.ts` as a pure, testable rule module.
- Added `tests/domain/portfolio-media.test.ts` covering default public visibility for all saved photo/video works regardless of Featured selection, legacy single-media records, the 1–3 media limit, and invalid/empty selections.
- Talent Studio now uses the shared public-portfolio selector and validates media selection before saving.
- Upload UI rejects unsupported MIME types and more than three media items; server-side validation remains mandatory and is not implemented until backend authorization/storage is approved.
- These rules do not make browser-local object URLs persistent. Cross-device public media remains blocked on Supabase Storage, metadata, RLS, and upload APIs.

## Shared booking records and evidence storage follow-up

The design-only baseline is documented in `docs/RELEASE1_SHARED_BOOKING_DATA_DESIGN.md`.

| Requirement ID | Shared-data requirement | Planned records / controls | Current status |
|---|---|---|---|
| BOOK-SHARED-01 | Organizer and Talent see the same booking aggregate across accounts/devices | bookings, booking_events, participant-scoped RLS, versioned server commands | Design documented; backend not provisioned |
| QUO-NEG-01 | Exactly one Organizer counter-offer; Talent accepts counter or retains original | Booking detail / quotation | `POST /api/bookings/[bookingId]/quotations` supports Organizer counter and Talent decision; unique booking constraint plus row lock enforce one-time flow | `booking_counter_offers`, `quotation_versions`, `booking_events`; migration not applied | API and SQL source added; database execution, UI integration, concurrency and E2E tests pending |
| QUO-ACC-01 | Organizer accepts final quotation before agreement preparation | Booking detail / quotation | `POST /api/bookings/[bookingId]/quotations` action `accept` calls `accept_booking_quotation`; Organizer role, current stage and latest quotation validated under booking row lock | `bookings`, `quotation_versions`, `booking_events`; migration not applied | SQL/API source added; UI integration, live database execution and E2E pending |
| FILE-PAY-01 | Payment evidence is private and visible only to booking participants | private Storage bucket, payment_evidence metadata, signed download URLs | Design documented; actual bytes are not stored by current browser-local prototype |
| FILE-EVENT-01 | Talent uploads private photo/video event proof | event_completions, event_evidence, private Storage | Design documented; upload backend pending |
| PAY-RECEIPT-01 | Only assigned Talent can confirm actual receipt | payment_receipts, authenticated server command, append-only event | Domain/UI preview only; server enforcement pending |
| NOTIFY-H7-01 | Event reminders start at H-7 and follow event timezone/date changes | booking_notifications outbox and retry-safe worker | Design documented; scheduler not implemented |

**Important:** Browser localStorage is a prototype cache only. It is not a shared system of record, and the current prototype saves file names/sizes but not uploaded file bytes. No production database migration, Storage bucket, paid service or production deployment has been created.

## Booking command API and file protocol

See `docs/RELEASE1_BOOKING_COMMAND_API_CONTRACT.md` for the request/response contract, authorization rules, idempotency, concurrency, private file upload protocol, H-7 reminder behavior and release gates.

| Requirement ID | Command/API | Required enforcement | Current status |
|---|---|---|---|
| BOOK-CMD-01 | Create inquiry | Organizer identity from Auth; server resolves Talent account; append event + notification atomically | Contract documented; endpoint pending |
| QUO-CMD-01 | Talent quotation and availability | Assigned Talent only; immutable quote versions; initial + final = total | Contract documented; endpoint pending |
| QUO-NEG-CMD-01 | One counter-offer and Talent final decision | One-time transactional guard; role checks; fixed final price | Pure domain rules/tests added; server endpoint and DB constraint pending |
| AGR-CMD-01 | Agreement and independent signatures | Immutable accepted quote reference; verified signature provider callback | Contract documented; provider/legal validation pending |
| PAY-UPLOAD-01 | Initial/final transfer evidence | Private storage; content signature validation; upload does not imply receipt | Contract documented; storage/API pending |
| PAY-RECEIPT-CMD-01 | Talent confirms actual receipt | Assigned Talent only; immutable receipt attestation | Domain preview only; server endpoint pending |
| EVENT-PROOF-01 | Talent completion declaration and evidence | Assigned Talent only; private validated photo/video evidence | Contract documented; storage/API and video limits pending |
| NOTIFY-H7-CMD-01 | H-7 Talent reminder | IANA timezone calendar logic; idempotent outbox; reschedule recalculation | Contract documented; scheduler/worker pending |

## Shared booking data dictionary

The logical field catalogue and database constraints are documented in `docs/RELEASE1_SHARED_BOOKING_DATA_DICTIONARY.md`. It remains a review artefact pending reconciliation against the approved Schema v1.1 source; it is not an executable migration.

| Requirement | Data model coverage | Validation gate |
|---|---|---|
| Participant ownership | Booking Organizer/Talent IDs; child rows linked by booking ID | RLS tests with Organizer, Talent and unrelated account |
| Versioned quotation | Immutable quotation versions; one negotiation row per quotation version | Unique constraint and transactional concurrency test |
| Contract execution | Agreement version hash; distinct signer identities | Provider callback verification and legal review |
| Direct payments | Milestones, transfers, evidence metadata, immutable Talent receipt | Upload never marks receipt; only assigned Talent can confirm |
| Event completion | Talent completion claim and private evidence metadata | Assigned Talent only; validated proof required |
| H-7 notification | Timezone-aware notification outbox and dedupe key | Date/timezone/reschedule and retry tests |
| Auditability | Append-only booking event stream and aggregate version | Replay, idempotency and stale-version conflict tests |

**Open design decisions:** negotiation reset per new quotation version; support for 100% initial payment; event media limits; evidence retention; signature provider; Admin access. These must be resolved before physical schema approval.

## Booking UX refinements — 28 December 2026

| Requirement ID | User requirement | Screen behavior | Current implementation / limitation |
|---|---|---|---|
| PAY-EVIDENCE-VIEW-01 | Talent must view Organizer's screenshot/photo/PDF before confirming receipt | Talent sees a preview action beside initial and final payment evidence before the receipt-confirmation button | Browser-local preview opens original File in a new tab. After refresh or on another device, localStorage only contains filename/size; original bytes are unavailable. Shared private Storage and authenticated download remain required for cross-account production use. |
| AGR-PDF-01 | After both parties sign, a contract PDF is available | Booking contract section shows PDF action only after both signature flags are set | Printable contract opens in browser; user selects Save as PDF. This is a preview document, not legally verified e-signature output. A signature provider and server-generated immutable PDF remain release requirements. |
| BOOK-MENU-01 | All booking steps must be accessible from Booking menu, not only Messages | Booking list detail action explicitly says “Buka proses booking”; opens the same booking workflow panel | Implemented in Booking menu for local preview. Booking records remain local browser state, not shared server records. |

## Booking UX refinements — Organizer and Talent access

- Talent navigation includes a first-class **Pesan** destination; both roles use the same conversation workspace.
- Organizer can initiate contact from Talent feed cards and public Talent profile. The contact action starts the inquiry flow and then routes to the conversation/booking context.
- Booking menu remains the canonical entry point for the entire booking workflow; each row opens the full booking detail panel, not only a message thread.
- Talent event-completion submission now enters an Organizer review stage. Organizer can preview the uploaded photo/video evidence and explicitly approve the event completion before the final-payment upload step becomes available.
- Booking date labels use Indonesian `DD-MM-YYYY` presentation. Date values remain ISO `YYYY-MM-DD` internally to avoid timezone/date parsing ambiguity.
- Current interactions remain frontend/local preview. Cross-account inbox, shared media preview and durable booking state require authenticated backend, private storage and database implementation.


## Document upload finalization — implementation note

- `POST /api/bookings/[bookingId]/documents` prepares a private signed upload URL after checking the authenticated booking participant and permitted document type.
- `POST /api/bookings/[bookingId]/documents/finalize` verifies the uploaded object exists in the private bucket, checks its actual MIME type and size, verifies the booking participant and document-type permission again, and registers the document metadata for the shared historical timeline.
- `GET /api/bookings/[bookingId]/history` returns participant-scoped events and short-lived signed download links for registered documents.
- Booking Detail now calls prepare → Supabase Storage signed upload → `POST /documents/finalize` for initial payment evidence, event proof, and final payment evidence. The frontend accepts the same MIME types and 50 MB maximum configured by the private bucket policy. This is source-level integration only; actual uploads remain blocked until the schema and bucket exist.
- Supabase project `senipanggung-id` was inspected on 2026-12-30: project is ACTIVE_HEALTHY, but the public schema has no tables and migration history is empty. Therefore these APIs cannot yet operate end-to-end. No migration or Storage bucket was created/applied in this work.
- Before applying the review-only SQL, review SECURITY DEFINER RPC functions in the exposed `public` schema and the public Talent profile view. Do not deploy this SQL until authorization and RLS have been independently validated.

- Latest frontend review found and fixed a mismatch: event proof accepts image/video, while the shared file validator previously accepted only PDF/JPG/PNG and 10 MB. It now matches the server allowlist (PDF, JPEG, PNG, WebP, MP4, WebM; maximum 50 MB).

## Quotation and one-time negotiation command APIs — 30 December 2026

Added authenticated server routes for the approved quotation sequence:

- `POST /api/bookings/[bookingId]/quotation`: Talent issues a versioned IDR quotation through the `issue_booking_quotation` database command.
- `POST /api/bookings/[bookingId]/counter-offer`: Organizer submits the single allowed counter-offer through `submit_booking_counter_offer`.
- `POST /api/bookings/[bookingId]/counter-offer/decision`: Talent accepts the counter-offer or retains the original quotation through `decide_booking_counter_offer`.
- `POST /api/bookings/[bookingId]/accept-quotation`: Organizer accepts the final quotation through `accept_booking_quotation`.

All routes require an authenticated Supabase session, validate booking UUID and request values, and delegate participant/role/state checks to the corresponding SQL command functions. The database functions lock the booking row and append immutable booking history events.

These routes are code-only at this stage. They cannot operate until the review-only SQL migration has been independently reviewed and explicitly applied, and the UI has been connected to these endpoints. The current UI still uses local preview state for quotation and negotiation. No migration was applied and no paid resource was created.
