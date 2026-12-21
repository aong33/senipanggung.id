# SeniPanggung.id — Source Code Baseline Findings

**Version:** 0.1  
**Branch:** `work/release1-production-readiness`  
**Review type:** Static source inspection; no code execution or production access  
**Status:** Findings for remediation planning

## 1. Scope reviewed

- `package.json`
- `README.md`
- `src/app/layout.tsx`
- `src/app/page.tsx` (main interactive client component)
- `src/app/globals.css`
- `next.config.ts`
- `tsconfig.json`

This is a source-level review only. No local install, build, browser test, penetration test, database test, or provider test has been executed.

## 2. Confirmed implementation characteristics

### 2.1 Frontend and state

- The application is a Next.js 15.5.9 / React 19.1.2 / TypeScript 5.8.3 frontend.
- The main application experience is implemented in a large client-side component at `src/app/page.tsx`.
- Booking, profile, availability, social content, messages and admin examples use in-memory React state and illustrative data.
- The current UI explicitly labels multiple areas as local preview/demo and indicates that actions are not persisted.
- The role selector changes the active client-side role. It is suitable only for a prototype and is not an authentication or authorization control.
- No Supabase client, middleware, API route, or backend integration was found at the inspected paths.

### 2.2 Business lifecycle mismatch

The current lifecycle transition map includes legacy states:
- `awaiting_deposit`
- `deposit_paid`
- `bap_pending`
- `settlement_pending`

The transition map also allows a path from `disputed` to `settlement_pending`, which assumes a settlement workflow not approved for the direct-payment Release 1 model.

The current `DemoBooking` shape includes:
- `spkCoordinatorSigned`
- `spkTalentSigned`
- `bapCoordinatorApproved`
- `bapTalentApproved`

These fields do not yet represent the approved independent electronic-signature evidence, agreement-copy release, payment schedule/milestone, Talent receipt confirmation, or dual completion confirmation domains.

### 2.3 Design system mismatch

- CSS imports Inter from Google Fonts.
- Approved direction calls for Syne typography.
- Midnight Obsidian and Amber Gold tokens are present and broadly aligned.
- Typography and component-level consistency still require a design-system pass.

### 2.4 Dates and illustrative data

- The initial event date is hard-coded as `2026-12-20`, which is in the past relative to the current project date of 2026-12-21.
- Multiple names, metrics, ratings, bookings and activity examples are illustrative.
- Admin dashboard metrics explicitly indicate demo data in some areas, but all illustrative metrics must be consistently distinguished from live data.

### 2.5 Build and quality tooling

- `package.json` currently declares only `dev`, `build`, and `start` scripts.
- No test, lint, typecheck or end-to-end test scripts are declared.
- A Playwright configuration file was not found at the inspected root path.
- No CI workflow was found at `.github/workflows/ci.yml`.

## 3. Findings and remediation priorities

| ID | Severity | Finding | Required remediation |
|---|---|---|---|
| SRC-01 | Critical | Client-side role switching is not secure authorization | Implement real authentication and server-side role/resource authorization before real user data |
| SRC-02 | Critical | No persistent backend or authoritative APIs | Implement approved backend domains and server-side state transitions |
| SRC-03 | Critical | Legacy deposit/escrow/settlement lifecycle conflicts with approved payment model | Replace active lifecycle with booking, agreement, direct payment tracking, completion and dispute domains |
| SRC-04 | Critical | Payment receipt, milestone and agreement-copy release are not represented in the inspected booking model | Add the approved direct-payment conceptual model and server-side invariants |
| SRC-05 | Critical | No server-side agreement, signature or immutable execution evidence found | Implement versioned agreement and signature integration after legal/provider validation |
| SRC-06 | High | Completion model uses BAP approval flags rather than independent Organizer/Talent confirmations | Implement dual completion confirmation and dispute facilitation |
| SRC-07 | High | Large monolithic client component | Extract domain logic, screen components and typed application services |
| SRC-08 | High | No automated test tooling declared | Add unit, integration, accessibility and browser E2E suites |
| SRC-09 | High | No CI workflow found at inspected path | Add non-production CI quality gates |
| SRC-10 | Medium | Inter font conflicts with approved Syne direction | Align typography and design tokens |
| SRC-11 | Medium | Hard-coded initial event date is already past | Use an intentional future sample date or neutral empty state |
| SRC-12 | High | Illustrative admin metrics may be mistaken for live operational data | Keep explicit demo labels until real analytics are connected |

## 4. Recommended remediation sequence

1. Define typed domain states and transition invariants outside the UI.
2. Add unit tests for allowed and prohibited transitions.
3. Replace legacy deposit/escrow states in the preview workflow with policy-aligned labels and stages.
4. Model payment schedules, milestones, transfers, evidence, receipt confirmations, payment events and adjustments.
5. Model agreement execution separately from agreement-copy release.
6. Model independent completion confirmations.
7. Extract UI components and domain services from the monolithic page.
8. Add CI checks that do not require secrets or paid services.
9. Add backend integration only after the physical schema, authorization model and environment plan are reviewed.
10. Validate the protected preview and all critical workflows before any production approval.

## 5. Non-billable execution constraints

All remediation must remain on a working branch and use existing non-billable resources. Do not create Supabase projects, paid infrastructure, paid provider accounts, or production resources. Do not activate payment, e-signature, messaging or AI providers. Do not merge to main or deploy to production without explicit owner approval.

## 6. Review limitation

This report does not claim that every repository file has been inspected. The findings are limited to the files listed in Section 1 and the paths explicitly checked. Further repository inventory and executable validation are required.
