# SeniPanggung.id — Release 1 Frontend Preview

Mobile-first social discovery and stage-talent marketplace for **talent**, **event_coordinator**, and **admin** workspaces.

## Product experience in this frontend
- Social home feed with story-style talent discovery, performance posts, likes, saves, and Golden Spotlight curation.
- Explore directory with genre, city, and advanced filter controls.
- Talent profile preview with portfolio identity, ratings, show history, indicative package price, and inquiry action.
- Event Coordinator flow for creating an event, initiating a talent inquiry, viewing booking stages, and reviewing a quotation draft.
- Messaging workspace with event context, conversation preview, and quotation card.
- Talent Studio overview, content portfolio preview, upload/post composer, availability calendar, and booking management.
- Admin overview for users, verification, content moderation, bookings, disputes, and operational controls.

## Design baseline
Golden Spotlight visual system: Midnight Obsidian `#131317`, Amber Gold `#f59e0b`, Manrope display typography with Inter for interface/body text, mobile-first responsive layout.

## Run locally
`npm install && npm run dev`

## Quality checks

- `npm run build` — production build and TypeScript validation.
- `npx playwright install chromium` — install the browser used by end-to-end tests.
- `npm run test:e2e` — run workspace navigation, role switching, availability calendar, discovery filters, inspiration-feed follow interactions, booking entry, profile editing, talent category management, Indonesian Rupiah formatting, and mobile-layout smoke tests.
- GitHub Actions runs the build and browser smoke tests for pull requests targeting `main`.

## Preview behavior and boundaries
This is an interactive frontend prototype using illustrative data and local in-memory state. It is not yet connected to authentication, persistent storage, or backend APIs. Demo actions do not contact real users, publish content, create legal documents, or move funds.

The canonical roles are `talent`, `event_coordinator`, and `admin`. The working deposit default for new quotations is 50%; accepted quotations are immutable and versioned, and checkout must use the accepted version's stored terms. Historical quotation values remain unchanged. The 5% service fee is not activated.

Payment, escrow, payout, refund, digital signature, webhook, messaging-provider, and AI-provider integrations remain disabled / not connected pending separate legal, provider, and implementation approvals. The intended booking lifecycle includes quotation acceptance, SPK signature by both parties, deposit, safeguarded funds, event completion, BAP approval by both parties, and authorized settlement. Disputes block escrow release. These are product workflow requirements, not active financial operations in this preview. No database migrations or production database changes are included in this frontend rebuild.
