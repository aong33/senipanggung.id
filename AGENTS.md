# Project guidance

## Vercel

- This repository is deployed on Vercel as the Next.js project `senipanggung-id`.
- Vercel project: `prj_mWMLQC2Z3JOJryS8vwXE7A3UTAVQ`.
- Vercel team: `aong33-8470s-projects`.
- Git source: `aong33/senipanggung.id`; production branch: `main`.
- Git integration handles deployments on pushes. Use preview deployments for validation before intentional production releases.
- Use the official Vercel MCP endpoint, `https://mcp.vercel.com`, for authorized project/deployment management. Never store Vercel tokens or credentials in this repository.
- For local CLI workflows, install the Vercel CLI with `npm i -g vercel`, authenticate with `vercel login`, and link the local checkout to the existing project with `vercel link`. Do not create a duplicate Vercel project.
- Pull environment variables only when needed and keep downloaded `.env*` files out of Git. Never print, commit, or expose secret values.
- Before changing project settings, environment variables, domains, access protection, or production deployment behavior, inspect the current configuration and confirm the intended target.
- Verify deployment state is `READY` and check the deployed URL returns HTTP 200 before reporting a successful release.

## SeniPanggung release safeguards

- The current application is a frontend prototype with illustrative, in-memory data. Do not describe demo data as persistent or production business data.
- Do not implement backend services, database migrations, authentication, payment, escrow, payout, refund, or e-signature integrations unless the user explicitly authorizes that scope.
- Keep payment and signature flows disabled or sandbox-only. Do not activate the 5% service fee.
- Keep user-facing simulation actions clearly labelled.
