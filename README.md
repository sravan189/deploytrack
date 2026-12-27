# DeployTrack

DeployTrack is a release and incident operations console for engineering teams. It connects service ownership, deployed versions, change provenance, and incident response in one reviewable workflow.

**Live app:** [deploytrack-8v6m.onrender.com](https://deploytrack-8v6m.onrender.com) · **Health:** [API status](https://deploytrack-8v6m.onrender.com/api/health) · **Source:** [GitHub repository](https://github.com/sravan189/deploytrack)

## Features

- JWT registration, sign-in, one-day sessions, bcrypt password hashing and protected API routes.
- Service catalog with ownership context, technology stack, repository links, search, filters, pagination, editing and admin-only archival.
- Release register with semantic versions, commit SHA provenance, environment and date filters, duplicate protection and guarded lifecycle transitions.
- Incident response queue with severity and status filters, direct links to the affected service and release, resolution notes and role-aware actions.
- Global keyboard search (`Ctrl+K`) across service names, release versions, commit SHAs and incident titles.
- Command center with 7/30/90-day release trends, change failure rate, mean time to resolve, environment coverage, incident triage and latest production release posture.
- Shared change log that brings release and incident records together, plus clear loading, empty, error and API connection states.
- Request validation, centralized errors, responsive layouts and REST Client requests.

## Technology stack

- **Frontend:** React 18, Vite 6, Lucide icons, responsive CSS.
- **Backend:** Node.js 22, Express 4, Mongoose 9, Zod 4, JWT and bcryptjs.
- **Database:** MongoDB Atlas (MongoDB 8 cluster).
- **Hosting and automation:** Render web service and GitHub Actions (lint, tests and production build).

## Architecture

```text
React + Vite (client :5173)
  pages/components → API client → JSON + Bearer JWT
                       ↓
Node + Express (server :5000)
  routes → auth / validation / error middleware → business rules
                       ↓ Mongoose references and indexes
  MongoDB: users · services · deployments · incidents
```

The four collections use references so deployment and incident histories can grow independently. Service ownership and incident reporter IDs support authorization. A unique compound index enforces one service/environment/version release under concurrent requests.

The assessment scope and acceptance criteria are documented in [`docs/product-spec.md`](docs/product-spec.md). The command center derives operational measures from stored records; its connection state comes from `/api/health`.

## Requirements and setup

- Node.js 20 or newer and npm.
- MongoDB Community or MongoDB Atlas.

```bash
git clone https://github.com/sravan189/deploytrack.git
cd deploytrack
npm install
```

Copy `server/.env.example` to `server/.env` and configure `MONGODB_URI`, `JWT_SECRET` (at least 32 characters), and `CLIENT_ORIGIN`. The client uses `client/.env.example`; its default `/api` URL is proxied by Vite to the local Express server on port 5000.

```bash
npm run dev       # API and client
npm test          # backend unit tests
npm run lint      # ESLint
npm run build     # production frontend build
npm run seed      # idempotent demo records
npm run demo      # isolated MongoDB Memory Server with sample data at :5050
```

Open http://localhost:5173. API health is at http://localhost:5000/api/health. For a disposable seeded demo, run `npm run demo` and open http://localhost:5050. Sign in with `admin@deploytrack.dev` and `DeployTrack2026!`. The demo database runs in memory and is separate from Atlas. The standalone `npm run seed` command is for a database you explicitly configured; change the demo password before exposing any seeded database.

## API

All routes except health and auth require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API readiness |
| POST | `/api/auth/register` | Create engineer account |
| POST | `/api/auth/login` | Authenticate and issue JWT |
| GET | `/api/auth/me` | Current user |
| GET/POST | `/api/services` | Search/list and create services |
| GET/PATCH | `/api/services/:id` | Read and edit service |
| PATCH | `/api/services/:id/archive` | Admin archive |
| GET/POST | `/api/deployments` | Filter/list and create release |
| GET | `/api/deployments/:id` | Read deployment |
| PATCH | `/api/deployments/:id/status` | Guarded status transition |
| GET/POST | `/api/incidents` | Filter/list and report incident |
| GET/PATCH/DELETE | `/api/incidents/:id` | Read, update or admin delete |
| GET | `/api/dashboard/summary?days=7\|30\|90` | Aggregated operational dashboard |
| GET | `/api/search?q=<term>` | Search services, release versions and commit SHAs, and incident titles |

Success responses use `{ success: true, data, meta? }`. Errors use `{ success: false, error: { code, message, details? } }`. Lists default to 10 and cap at 50.

## Business rules

- Deployments require an active service and semantic version; service + environment + version must be unique.
- Deployment states follow pending → success/failed and success → rolled_back. Failed and rolled-back states are terminal.
- Incidents follow open → investigating → resolved. Resolution notes are required; `resolvedAt` is set automatically. Admins may reopen a resolved incident.
- A linked deployment must belong to the same service as its incident.
- Engineers can update services they created and incidents they reported; admins can update any and archive services.
- Service archival preserves deployment and incident history.

## Testing and debugging

`npm test` runs 27 Node test-runner checks. Eight Supertest route tests use controlled model stubs for permission and validation cases. Two additional Supertest workflows use MongoDB Memory Server (MongoDB 7.0.14) to verify registration, authentication, case-insensitive service uniqueness, release creation and duplicate protection, deployment transitions, incident resolution, dashboard aggregation, and role checks against a real disposable MongoDB process. The first run downloads the MongoDB test binary. The full manual browser checklist remains separate in [`docs/test-report.md`](docs/test-report.md). On 2026-12-27, tests, lint and production build passed locally. Use [`docs/api.http`](docs/api.http) for repeatable manual HTTP checks.

## Hosting

The included `render.yaml` describes the single Node web service that builds the React client and serves it alongside the Express API. The currently configured service is live at the link above, connected to MongoDB Atlas, and uses `/api/health` as its health check. Its runtime secrets are set in Render and are not committed here. Atlas currently allows Render connections through a broad `0.0.0.0/0` access-list entry because the free Render service has no fixed outbound IP range; the database user is limited to `readWrite` on the `deploytrack` database.

## Screenshots and demo

The image below shows the local seeded command center. The walkthrough video demonstrates release recording, incident linking, and the change log.

![DeployTrack command center](docs/screenshots/command-center.png)

[Watch the DeployTrack application demonstration](docs/media/deploytrack-demo.webm)

## AI development experience (Code0)

I used Code0's Git Tree to inspect the release-filter changes, service-action changes and published project baseline. For each task, I compared the extension's repository view with the source, API behavior or repository contents and recorded the result. The [Code0 development log](docs/code0-log.md) lists these three specific activities and what I independently checked.

## Specific Code0 tasks

1. Reviewed the release status/date filter changes in the client and checked the matching request parameters.
2. Reviewed the service edit/archive changes and checked the related client and API route files.
3. Reviewed the initial published project baseline and checked the public repository contents and hosting manifest.

## Known limitations

- No refresh-token rotation or httpOnly cookie; the demo stores a one-day JWT in localStorage.
- UI role controls are not complete; backend authorization is authoritative.
- No deployment webhook integration for release records, email notifications, tenant isolation, file uploads or live sockets. GitHub Actions runs lint, tests and the build; Render deploys from GitHub.
- React component tests and the full manual browser workflow remain unverified; MongoDB-backed API workflows run with MongoDB Memory Server. Seed users are for local demo only.
- Atlas currently accepts connections from any IP; replace this with a narrower Render egress range if the hosting plan provides fixed outbound addresses.

## Submission checklist

1. Run tests, lint, build and manual HTTP workflow against your MongoDB.
2. Review the [application demonstration](docs/media/deploytrack-demo.webm), command center screenshot and Code0 activity log.
3. Review the [public repository](https://github.com/sravan189/deploytrack) and [live app](https://deploytrack-8v6m.onrender.com); the health endpoint is [here](https://deploytrack-8v6m.onrender.com/api/health).
4. Rehearse the implementation decisions in your own words; the interview requires explaining every component.

## License

MIT
