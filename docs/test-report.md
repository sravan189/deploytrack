# Test report

## Verification · 2026-12-27

- `npm.cmd test`: passed, 27 tests, including MongoDB Memory Server workflows for authentication, search, releases, incidents and dashboard aggregation.
- `npm.cmd run lint`: passed for the client and server.
- `npm.cmd run build`: passed; Vite produced the production client bundle.
- `git diff --check`: passed.
- Ran the seeded app locally and recorded a 10-scene browser walkthrough. Reviewed the desktop and 390 px mobile command center. The app uses a disposable in-memory MongoDB for this demo.
- The live Render API health endpoint was previously confirmed healthy. Render continued serving the previous UI bundle after an earlier GitHub push; the redesigned bundle still needs a fresh Render deployment before the live product can be confirmed.

## Tested behavior

Supertest route checks cover validation, pagination, admin-only archival, archived-service and duplicate-release guards, invalid deployment transitions, incident/service link validation, and engineer permissions. MongoDB Memory Server workflows exercise registration and login, case-insensitive service uniqueness and search, release creation and transitions, incident resolution, dashboard aggregates and role checks against a disposable database.

The recorded browser walkthrough covers sign-in, command-center metrics, global search, service catalog, release register and creation, incident queue and linked incident creation, and the change log. Responsive review covered the desktop layout and 390 px wide mobile view. Other browsers and the hosted deployment were not reviewed.

## Scope and limitations

Dashboard measures derive from records currently stored in the database. The change log combines release and incident records and is not an immutable audit trail. The demo database is temporary and resets when its process exits. React component tests, cross-browser review, and a full workflow against the hosted Atlas database have not been run.

The app does not include refresh-token rotation, tenant isolation, deployment webhooks, email notifications, file uploads or live sockets. Backend authorization remains authoritative for role-sensitive actions.
