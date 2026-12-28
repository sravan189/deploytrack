# Test report

## Verification · 2026-12-28

- `npm.cmd test`: passed, 31 tests (27 server, 4 client). MongoDB Memory Server workflows cover registration, authentication, releases, incidents, change risk scoring and recalculation at submission, required controls, submission/resubmission, reviewer authorization, self-approval prevention, filter-independent review counts, and dashboard aggregates. Client tests cover CSV quoting, UTC timestamps, formula protection, and empty results.
- `npm.cmd run lint`: passed for the server and client.
- `npm.cmd run build`: passed; Vite produced the release-governance production bundle.
- `git diff --check`: passed before publication.
- The local demo uses a fresh, disposable MongoDB Memory Server and seeded service, release, incident, and change-review records.
- A refreshed 14-scene local browser demonstration was recorded from the updated app, including the operations-history CSV export. Desktop and 390 px mobile layouts were reviewed. The mobile sidebar label clipping found in the first pass was corrected before recording.
- GitHub Actions CI passed for commit `67abcf5` on `main`.
- Render deployed `67abcf5`. The public `/api/health` endpoint returned `status: ok` with MongoDB `connected`. The served frontend bundle was checked for the release metric, latest release status, and CSV export UI.
- Dashboard wording now distinguishes recorded release outcomes from live service health, and the operations history can export the currently filtered rows as a formula-safe CSV.
- The hosted release, change-review, and incident workflows were not exercised with writes against the production database. Their persistence and authorization workflows are covered by the automated MongoDB Memory Server suite.

## Coverage

Eight Supertest route checks use controlled model stubs for service validation, pagination, permissions, duplicate guards, and invalid lifecycle transitions. MongoDB-backed workflows use a disposable MongoDB 7.0.14 process to verify persistence and integration across authentication, search, services, deployments, incidents, change proposals, risk calculation, reviewer decisions, and dashboard response fields.

The refreshed browser recording walks through command center, global search, service catalog, change review queue and risk drivers, change form, approval rationale, release register and creation, incident queue and linked incident creation, operations history and CSV export, and refreshed metrics. Responsive review covered desktop and 390 px mobile. Other browsers and the hosted Atlas database were not used for the manual workflow.

## Limits

The in-app change history is append-only through these API routes, but it is not cryptographically immutable or a certified compliance audit trail. Risk is a deterministic assessment from the proposal and stored deployment outcomes; it does not ingest live telemetry. This assessment app has no tenant isolation, configurable reviewer policy, SSO, refresh-token rotation, deployment webhooks, notifications, file uploads, or real-time collaboration. Backend authorization is authoritative.
