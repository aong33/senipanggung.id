# SeniPanggung.id — Release 1 Application Preview

Mobile-first social discovery and booking facilitation platform for independent stage talent, Organizers (currently labelled event coordinators in parts of the preview), and platform administrators.

## Product experience in this frontend

- Social home feed and talent discovery.
- Explore directory with category, city, and filter controls.
- Talent profile and portfolio previews.
- Organizer event and talent inquiry flow.
- Booking workspace, quotation preview, and booking communication.
- Talent Studio, content portfolio, availability calendar, and booking management.
- Admin overview for illustrative operational controls.

## Design baseline

Current approved UI direction: light and neutral backgrounds, restrained slate-blue accents, green reserved for status, and Manrope typography. Avoid blue-tinted decorative surfaces, gold/yellow accents, and dark backgrounds. Keep the supplied brand logo and brand-kit palette as the source of truth.

## Run locally

`npm install && npm run dev`

Available scripts currently listed in `package.json`:
- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run typecheck`
- `npm test` (domain tests; not yet executed in this environment)

The repository contains domain and end-to-end test sources, but successful execution of the complete suite must be confirmed in CI before release.

## Current technical status

This repository currently contains a Next.js frontend preview with illustrative data and browser-local state. It is not yet a production application.

- Authentication and role enforcement are not connected.
- Persistent backend storage and application APIs are not connected.
- Portfolio media is not uploaded to persistent storage.
- Booking, quotation, agreement, payment tracking, completion, review, and coordination actions are not yet backed by authoritative server-side records.
- Admin metrics and operational controls are illustrative.
- Payment, electronic-signature, messaging, and other provider integrations are not activated.

## Approved Release 1 payment and booking principles

SeniPanggung.id facilitates discovery and booking workflows; it is not the principal seller of performance services.

- Organizer and Talent negotiate and agree performance-service terms directly.
- Organizer transfers performance payments directly to Talent, outside SeniPanggung.id.
- The platform does not receive, hold, escrow, or disburse performance payments.
- Transfer evidence is not proof of settlement. Only the assigned Talent can confirm actual receipt.
- One transfer applies to one payment milestone. Multiple transfers for one milestone require Talent's explicit consent.
- Partial receipt does not complete a milestone.
- The executed agreement copy is released only after Talent confirms full receipt of the mutually designated release milestone.
- Agreement execution and platform release of the executed copy are separate events.
- Payment reversals, amendments, adjustments, and disputes must preserve an auditable event history.
- Booking completion requires independent confirmation from both Organizer and Talent.
- Eligible reviews are enabled only after the booking is Completed.
- Optional Managed Coordination is a fixed-fee service paid by the Organizer, separate from performance payments. Its commercial parameters remain pending.

## Important implementation boundary

Legacy UI copy and lifecycle states may still refer to deposits, escrow, payouts, refunds, BAP approval, or settlement. These are not approved as active Release 1 platform financial operations and must be reconciled before production. Do not interpret legacy UI labels, demo data, or local state as approved business rules.

No Supabase project, paid infrastructure, paid provider, production deployment, or production database operation is authorized by this repository preview. Keep all work non-billable and non-production unless the project owner explicitly approves a change.

## Production readiness

The application is **not production ready**. Before release it requires, at minimum:

1. Requirements-to-screen-to-API-to-database-to-test traceability reconciliation.
2. Server-side authentication, authorization, resource ownership, and role enforcement.
3. Persistent data model and reviewed migrations aligned with the approved direct-payment model.
4. Secure storage, privacy controls, audit history, and retention policies.
5. Booking, quotation, agreement, direct-payment tracking, completion, review, and coordination workflows implemented as server-authoritative state transitions.
6. Unit, integration, security, accessibility, responsive, and end-to-end testing.
7. Operational monitoring, backup/recovery, incident response, support, and legal/provider validation.
8. Explicit production release approval.

See `docs/RELEASE1_READINESS_REGISTER.md` for the non-production readiness work plan, `docs/DOMAIN_IMPLEMENTATION_STATUS.md` for domain modules and limitations, and `docs/RELEASE1_TRACEABILITY.md` for the requirement-to-screen-to-API-to-database-to-test mapping.
