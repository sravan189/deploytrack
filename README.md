# DeployTrack

DeployTrack helps small engineering teams keep service releases and incidents connected. It provides a shared record of which version was deployed to which environment, what failed, and which service is affected.

## Features

- JWT registration, sign-in, one-day sessions, bcrypt password hashing and protected API routes.
- Service registry with search, filtering, pagination, editing and admin-only archival.
- Deployment log with semantic version validation, environment filters, duplicate release guard and guarded status transitions.
- Incident tracking with severity, linked-deployment validation, resolution notes and role-aware status changes.
- MongoDB aggregation dashboard with success rate, environment totals, incident severity counts and recent deployments.
- Seed data, request validation, centralized errors, loading/empty/error UI states, responsive layout and REST Client requests.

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
git clone <your-public-repository-url>
cd deploytrack
npm install
```

Copy `.env.example` to `server/.env`. Configure `MONGODB_URI`, `JWT_SECRET` (at least 32 characters), and `CLIENT_ORIGIN`.

```bash
npm run dev       # API and client
npm test          # backend unit tests
npm run lint      # ESLint
npm run build     # production frontend build
npm run seed      # idempotent demo records
```

Open http://localhost:5173. API health is at http://localhost:5000/api/health. Seed demo credentials: `admin@deploytrack.dev` and `engineer@deploytrack.dev`, password `DeployTrack2026!`. Change or remove demo accounts before using a shared deployment.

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

The current automated tests cover incident input validation. Use [`docs/api.http`](docs/api.http) with VS Code REST Client for repeatable HTTP checks. Manual pass: register and sign in, create a service, create and advance a deployment, report and resolve an incident, confirm dashboard counts, then test malformed IDs, duplicate release, archived-service deployment and resolution without notes. Database API integration tests and component tests remain a gap.

## Hosting

### Gemini release notes

The deployment form can polish a draft with Gemini. Enter notes and select **Polish with Gemini** to send the draft, version and environment to Google. Review the result before saving. Set `GEMINI_API_KEY` in the server environment to enable it; `GEMINI_MODEL` optionally overrides the default `gemini-2.5-flash`. Obtain a key from [Google AI Studio](https://aistudio.google.com/apikey). Without a key, the app returns a configuration error. Live Gemini requests have not been verified without an account key.

The included `render.yaml` describes a single Node web service that builds the React client and serves it alongside the Express API. In your hosting account, connect the repository and create a Blueprint from this file. Supply `MONGODB_URI` from your MongoDB Atlas database when prompted. The blueprint generates `JWT_SECRET`; keep both values in the host's environment settings. The service health check is `/api/health`. No hosted service is provisioned by committing the file.

## Screenshots and demo

The interface uses a dark navigation rail, indigo release banner, metric cards and restrained status colors. The sign-in screen also follows the supplied CodeZero recording's light-blue split layout and connected-node artwork. Capture screenshots from the running app into `docs/screenshots/` before publishing. No hosted demo is claimed yet.

## Code0 development log

Code0 is required by the assessment. The work in this repository has not yet been performed through the Code0 extension; the table is a plan, not a claim. After using Code0, record the real prompt, output, independent check and outcome in each row.

| Activity | Code0 contribution | Independent verification | Outcome |
| --- | --- | --- | --- |
| Auth and protected API review | Pending actual use | Trace registration, JWT issuance and protected route behavior | Pending |
| Deployment lifecycle | Pending actual use | Check semver, duplicate key and allowed/blocked transitions | Pending |
| Incident linking and resolution | Pending actual use | Try cross-service link and resolution without notes | Pending |
| Dashboard aggregation | Pending actual use | Reconcile metrics with seeded records | Pending |
| Debug/refactor pass | Pending actual use | Run build, lint and workflows; inspect the changes | Pending |

## Known limitations

- No refresh-token rotation or httpOnly cookie; the demo stores a one-day JWT in localStorage.
- UI role controls are not complete; backend authorization is authoritative.
- No CI/CD integration, email notifications, tenant isolation, file uploads or live sockets.
- Automated API integration and React component tests are still needed. Seed users are for local demo only.
- No screenshot is committed yet; capture it after running the app against a configured database.

## Submission checklist

1. Run tests, lint, build and manual HTTP workflow against your MongoDB.
2. Capture real screenshots and complete the Code0 log after using Code0.
3. Create your public GitHub repository, push the project, and add the actual URL/demo link here.
4. Rehearse the implementation decisions in your own words; the interview requires explaining every component.

## License

MIT
