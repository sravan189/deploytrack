# DeployTrack product specification

## Problem

Small engineering teams need one reliable place to answer three release questions: what version is running in each environment, what changed, and which incidents are connected to a service or deployment. DeployTrack keeps those records linked so release and incident history can be reviewed without searching chat threads or spreadsheets.

## Users and permissions

- **Engineer:** registers, records and updates their services, deployments and reported incidents.
- **Admin:** performs engineer actions, archives services and reopens resolved incidents.
- **Unauthenticated visitor:** can register, sign in and read API availability only.

Authorization is enforced by the API. Hiding or showing a UI control is not a security boundary.

## Core workflows

1. Register or sign in, then review service, deployment and incident totals.
2. Add a service and record a semantic version in `dev`, `staging` or `production`.
3. Move a pending release to success or failure; a successful release may be rolled back.
4. Report an incident against a service and optionally link a deployment from that same service.
5. Move an incident from open to investigating to resolved, with resolution notes required.
6. Search and filter registries, inspect recent activity, and use pagination for longer histories.
7. Find a service, release version, commit SHA or incident title from global search and jump to its register.
8. Review release volume and service posture over a selected 7, 30 or 90 day window.

## Acceptance criteria

- A new account can sign in and use protected API routes; invalid input returns a field-level client error and a consistent API error envelope.
- Service, deployment and incident records persist in MongoDB and are scoped to authorized users.
- A duplicate service name or duplicate service/environment/version release is rejected, including concurrent duplicate release writes.
- Invalid lifecycle changes are rejected; an incident cannot link to a deployment belonging to another service.
- A release records its semantic version, environment, commit SHA and human-written notes; an incident can link to a deployment of its selected service.
- Global search returns matching services, release versions or commit SHAs, and incident titles. Selecting a result opens its register with matching filters.
- The command center calculates release volume, change failure rate, resolution time, environment coverage, incident queue and latest production posture from stored records.
- The change log combines release and incident records with their current status. Its activity is not presented as a full audit trail.
- The API connection indicator reflects `/api/health` and reports checking, connected or unavailable.
- Loading, empty and failure states are understandable, and the main workflows remain usable on narrow screens.
- README setup steps, automated checks, screenshots and known limitations match what has actually been verified.

## Architecture

```text
React + Vite
  pages and forms -> fetch client with bearer token -> JSON REST API
                                             |
Node + Express                              |
  routes -> auth and validation -> business rules
                                             |
MongoDB via Mongoose: users, services, deployments, incidents
```

The browser owns presentation and form state. Express owns input validation, authentication, authorization and lifecycle rules. Mongoose schemas define record shape and indexes; MongoDB stores the source of truth. Dashboard aggregates are computed from those records. Render serves the built React app and API from one Node service.

## Design direction

Use a restrained operations-console layout: clear hierarchy, compact but readable tables, status colors that agree with release and incident state, responsive navigation and keyboard-accessible global search. Avoid placeholder company names and decorative status claims. State labels must describe observed data. In particular, the API indicator must come from `/api/health`; the dashboard must not present a live state while the API is unavailable.

## Scope boundaries

This assessment version does not include deployment-provider webhooks, notifications, tenant isolation, uploads, real-time collaboration or a refresh-token system.

## Verification plan

- `npm test`: server validation, authorization, lifecycle and MongoDB-backed workflow checks.
- `npm run lint`: server and client static checks.
- `npm run build`: production client bundle.
- Manual browser review: sign-up, sign-in, service/deployment/incident workflows, empty and failure states, and a narrow viewport.
- Live smoke check: public app, `/api/health`, and a write/read workflow against the deployment's configured MongoDB account.
