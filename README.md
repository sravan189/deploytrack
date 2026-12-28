# DeployTrack

DeployTrack is a release governance and reliability workbench for engineering teams. It connects service ownership, production change proposals, independent review, deployment outcomes, and incident response so teams can see the operational context behind a go/no-go decision.

**Live service:** [deploytrack-8v6m.onrender.com](https://deploytrack-8v6m.onrender.com) · **Source:** [GitHub repository](https://github.com/sravan189/deploytrack)

Render auto-deploys `main` when repository webhooks are active. If the live page is still on an older build, put the service's Render deploy-hook URL in the local `.render-deploy-hook` file (this file is git-ignored) and run `npm run deploy:render`. The helper validates the host and never prints the hook.

## Product workflows

- **Change control:** propose a change with scope, service, environment, impact, planned window, commit, validation controls, and a rollback plan.
- **Explainable risk:** the API calculates a 0–100 risk score from target environment, service criticality, impact, category, unchecked controls, and recent failed or rolled-back releases. The UI shows each contributing factor.
- **Independent review:** authors submit a complete proposal; administrators approve it or request changes with a rationale. Authors cannot approve their own changes.
- **Decision history:** creation, edits, submissions, and review decisions append timestamped events to the proposal.
- **Service inventory:** searchable service catalog with owning team, criticality tier, availability target, repository, and technology context, plus edit permissions and administrative archival.
- **Release register:** semantic versions, commit provenance, environment, release notes, date/status filters, duplicate protection, and guarded lifecycle transitions.
- **Incident response:** severity/status queue, service and release links, required resolution notes, and role-aware actions.
- **Command center:** review backlog, release activity, release failure rate, recorded production release outcomes, incident triage, environment coverage, and upcoming change windows.
- **Global search:** keyboard search (`Ctrl+K`) across services, releases, incidents, and change proposals.
- **Operations export:** download the currently filtered activity history as a UTF-8 CSV with UTC timestamps and spreadsheet-formula protection.

## Architecture

```text
React + Vite
  Command center · Change control · Services · Releases · Incidents · Operations history
                         │ JSON REST + bearer token
Node.js + Express        │
  routes → Zod validation → permissions and lifecycle rules
                         │ Mongoose
MongoDB                  ├─ users
                         ├─ services
                         ├─ change requests + decision events
                         ├─ deployments
                         └─ incidents
```

The application is a modular MERN monolith. The API owns validation, authorization, change-risk calculation, state transitions, and persisted records. The React app presents those decisions and handles review workflows. Render serves the production client and API from one Node service.

## Run locally

Requirements: Node.js 20 or newer, npm, and MongoDB Community or Atlas.

```bash
git clone https://github.com/sravan189/deploytrack.git
cd deploytrack
npm install
```

Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI`, `JWT_SECRET` (at least 32 characters), and `CLIENT_ORIGIN`. Then run:

```bash
npm run dev       # Express API on :5000 and Vite on :5173
npm test          # route, workflow and MongoDB Memory Server tests
npm run lint      # server and client ESLint
npm run build     # production client bundle
npm run seed      # idempotent demo records in the configured database
npm run demo      # isolated in-memory MongoDB demo on :5050
```

Open http://localhost:5173. For a disposable demo, open http://localhost:5050 after `npm run demo` and sign in with `admin@deploytrack.dev` / `DeployTrack2026!`. The demo database is in memory and is discarded when the process exits. Do not expose the seeded demo account on a public database.

## Main API routes

Protected routes require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API and MongoDB readiness |
| POST | `/api/auth/register` | Create an engineer account |
| POST | `/api/auth/login` | Authenticate and issue a one-day token |
| GET/POST | `/api/services` | Search/list and create services |
| GET/PATCH | `/api/services/:id` | Read and edit a service |
| PATCH | `/api/services/:id/archive` | Admin archive |
| GET/POST | `/api/changes` | Filter/list and propose a change |
| GET | `/api/changes/summary` | Filter-independent review queue counts |
| GET/PATCH | `/api/changes/:id` | Read or edit an author's draft/returned proposal |
| POST | `/api/changes/:id/submit` | Submit validated controls for review |
| POST | `/api/changes/:id/decision` | Admin approval or request for changes |
| GET/POST | `/api/deployments` | Filter/list and record releases |
| PATCH | `/api/deployments/:id/status` | Advance a guarded release transition |
| GET/POST | `/api/incidents` | Filter/list and report incidents |
| GET/PATCH/DELETE | `/api/incidents/:id` | Read, update or admin delete |
| GET | `/api/dashboard/summary?days=7\|30\|90` | Aggregated operating view |
| GET | `/api/search?q=<term>` | Search operational records |

## Verification

`npm test` runs Node's test runner for server workflows and client CSV export safety. It covers authentication, service and release validation, change-risk calculation, change submission and reviewer permissions, incident resolution, dashboard aggregation, role checks, CSV escaping, UTC timestamps, and formula-injection protection. `npm run lint` and `npm run build` are the static and production-bundle checks. See [`docs/test-report.md`](docs/test-report.md) for the latest results and the limits of local verification.

## Screenshots and demonstration

![DeployTrack command center](docs/screenshots/command-center.png)

[Desktop change-control view](docs/screenshots/change-control.png) · [Mobile command center](docs/screenshots/command-center-mobile.png)

[Watch the 14-scene application workflow demonstration](docs/media/deploytrack-demo.webm). It covers the command center, global search, service catalog, change proposal and risk review, approval, release recording, incident response, operations history and CSV export, and the desktop/mobile layouts.

## Code0 development experience

The assessment requires the Code0 VS Code extension. The [Code0 development log](docs/code0-log.md) records specific Git Tree reviews and the independent checks performed. Do not treat Code0 output as verified behavior: the API rules are tested separately in the server workflow suite.

## Known limits

- This assessment build is a single workspace. It does not implement tenant isolation or configurable separation-of-duty roles.
- Change events are append-only through the application API but are not cryptographically immutable or a certified compliance audit log.
- Change risk uses stored application history and explicit review controls; it is not a live production telemetry or SLO measurement.
- There are no deployment webhooks, SSO, refresh-token rotation, email notifications, uploads, or real-time collaboration.
- The one-day bearer token is stored by the browser client. Backend authorization remains authoritative.
- Seed accounts are for local demonstration only.

## Assessment references

- [Product specification](docs/product-spec.md)
- [Test report](docs/test-report.md)
- [Code0 development log](docs/code0-log.md)
- [REST Client examples](docs/api.http)

## License

MIT
