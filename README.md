# DeployTrack

DeployTrack helps small engineering teams keep service releases and incidents connected. It provides a shared record of which version was deployed to which environment, what failed, and which service is affected.

**Live app:** [deploytrack-8v6m.onrender.com](https://deploytrack-8v6m.onrender.com) · **Health:** [API status](https://deploytrack-8v6m.onrender.com/api/health) · **Source:** [GitHub repository](https://github.com/sravan189/deploytrack)

## Features

- JWT registration, sign-in, one-day sessions, bcrypt password hashing and protected API routes.
- Service registry with search, filtering, pagination, editing and admin-only archival.
- Deployment log with semantic version validation, environment filters, duplicate release guard and guarded status transitions.
- Incident tracking with severity, linked-deployment validation, resolution notes and role-aware status changes.
- MongoDB aggregation dashboard with success rate, environment totals, incident severity counts and recent deployments.
- Seed data, request validation, centralized errors, loading/empty/error UI states, responsive layout and REST Client requests.

## Technology stack

- **Frontend:** React 18, Vite 6, Lucide icons, responsive CSS.
- **Backend:** Node.js 22, Express 4, Mongoose 8, Zod, JWT and bcryptjs.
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
```

Open http://localhost:5173. API health is at http://localhost:5000/api/health. For the live demo, create an account from the sign-in page. The seed command creates local demo accounts `admin@deploytrack.dev` and `engineer@deploytrack.dev`, both with password `DeployTrack2026!`; it is not run against the public database. Change or remove these demo credentials before exposing a locally seeded database.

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
| GET | `/api/dashboard/summary` | Aggregated dashboard |

Success responses use `{ success: true, data, meta? }`. Errors use `{ success: false, error: { code, message, details? } }`. Lists default to 10 and cap at 50.

## Business rules

- Deployments require an active service and semantic version; service + environment + version must be unique.
- Deployment states follow pending → success/failed and success → rolled_back. Failed and rolled-back states are terminal.
- Incidents follow open → investigating → resolved. Resolution notes are required; `resolvedAt` is set automatically. Admins may reopen a resolved incident.
- A linked deployment must belong to the same service as its incident.
- Engineers can update services they created and incidents they reported; admins can update any and archive services.
- Service archival preserves deployment and incident history.

## Testing and debugging

`npm test` runs 25 Node test-runner checks: health and auth responses, route validation, service and deployment permissions, archived-service and duplicate-release guards, incident linkage, Mongoose schema rules, and lifecycle transitions. Eight tests exercise Express routes through Supertest with model methods stubbed, so they verify HTTP behavior without MongoDB; they are not database integration tests. `npm run lint` and `npm run build` pass locally. The complete manual checklist and its current status are in [`docs/test-report.md`](docs/test-report.md). The full register-to-incident workflow has not been verified end to end against a live database. Use [`docs/api.http`](docs/api.http) for repeatable manual HTTP checks.

## Hosting

### Gemini release notes

The deployment form can polish a draft with Gemini. Enter notes and select **Polish with Gemini** to send the draft, version and environment to Google. Review the result before saving. Set `GEMINI_API_KEY` in the server environment to enable it; `GEMINI_MODEL` optionally overrides the default `gemini-2.5-flash`. Obtain a key from [Google AI Studio](https://aistudio.google.com/apikey). Without a key, the app returns a configuration error. Live Gemini generation is not part of the verified smoke checks.

The included `render.yaml` describes the single Node web service that builds the React client and serves it alongside the Express API. The currently configured service is live at the link above, connected to MongoDB Atlas, and uses `/api/health` as its health check. Its runtime secrets are set in Render and are not committed here. Atlas currently allows Render connections through a broad `0.0.0.0/0` access-list entry because the free Render service has no fixed outbound IP range; the database user is limited to `readWrite` on the `deploytrack` database.

## Screenshots and demo

The deployed dashboard uses a dark navigation rail, release overview, metrics and recent activity. The supplied recording shows Frigga's CodeZero account sign-in page; it is an account onboarding reference, not a DeployTrack screen. The live app and its health endpoint are linked above. A live dashboard screenshot is included below; no demo video is included yet.

![DeployTrack live dashboard](docs/screenshots/live-dashboard.jpg)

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
- MongoDB-backed API integration tests, React component tests and a full browser workflow remain unverified; see the manual test report. Seed users are for local demo only.
- Atlas currently accepts connections from any IP; replace this with a narrower Render egress range if the hosting plan provides fixed outbound addresses.

## Submission checklist

1. Run tests, lint, build and manual HTTP workflow against your MongoDB.
2. Record a short demo video; one live dashboard screenshot is committed. Review the honest Code0 activity log.
3. Review the [public repository](https://github.com/sravan189/deploytrack) and [live app](https://deploytrack-8v6m.onrender.com); the health endpoint is [here](https://deploytrack-8v6m.onrender.com/api/health).
4. Rehearse the implementation decisions in your own words; the interview requires explaining every component.

## License

MIT
