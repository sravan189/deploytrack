# DeployTrack product specification

## Product direction

DeployTrack is a release governance and reliability workbench for software teams. It connects service ownership, planned production changes, release outcomes, and incidents in one traceable workflow. The product is designed to help a team make a safe go/no-go decision and understand the operational result afterwards.

## Users

- **Engineer:** owns services, proposes changes, records releases, and reports incidents.
- **Reviewer (admin role in this assessment build):** reviews a proposed change, records an approval or requests changes, and can administer service records.
- **Operations lead:** uses the command center, change queue, recorded production release outcomes, incident response, and operational history to prioritize work.

The backend enforces permissions. UI role controls only reflect those rules.

## Core workflows

1. Add a service with its repository and technology context.
2. Propose a change with scope, target environment, planned window, commit, validation checklist, impact, and rollback plan.
3. Review the server-calculated risk score and its contributing factors.
4. Submit the proposal for review. An administrator approves it or requests specific changes; the immutable event history records each decision.
5. Record the resulting deployment and connect any incident to the affected service and release.
6. Review service production posture, change failure rate, incident queue, and release activity from the command center.
7. Search records and inspect the operational history without presenting the history as a compliance-certified audit system.
8. Export the currently filtered operations history as a portable CSV for review and reporting.

## Change review rules

- Proposed changes move through `draft → in_review → approved` or `changes_requested`; rejected proposals remain in their review state with the recorded decision.
- Only administrators can approve or request changes. The author cannot approve their own change.
- A change needs a valid service, concise scope, planned window, rollback plan, and at least one validation control before submission.
- Risk is calculated by the API from target environment, service criticality, impact, change category, unchecked controls, and recent service release outcomes. It is refreshed when a proposal is edited and again at submission. Clients cannot submit or override the score.
- Every creation, submission, edit, and reviewer decision appends a timestamped event to the change record.
- A deployment or incident keeps its existing service relationship; change approval does not claim that a deployment actually ran.

## Architecture

```text
React + Vite
  command center / change review / service registry / releases / incidents
                         │ bearer-token REST client
Node.js + Express        │
  auth → Zod validation → permission and workflow rules
                         │ Mongoose
MongoDB                  ├─ users
                         ├─ services
                         ├─ change requests + append-only event history
                         ├─ deployments
                         └─ incidents
```

The API is the authority for validation, risk calculation, authorization, lifecycle transitions, and persisted event history. The React client presents those facts and supports review decisions. The app remains a modular monolith so the assessment can be run and inspected as one MERN project.

## Acceptance criteria

- Existing registration, login, service, deployment, incident, dashboard, and search workflows continue to work.
- A change proposal persists in MongoDB with a server-calculated risk score and explainable drivers.
- Engineers can submit their own draft and edit only their own draft or changes-requested proposal.
- An administrator can approve or request changes on an in-review proposal; an engineer cannot approve it and an author cannot self-approve.
- Change events persist in order and cannot be edited through the API.
- Review queue, filters, decision details, service context, validation controls, and rollback plan are usable from the UI.
- Loading, empty, validation, success, and API failure states are explicit; forms and navigation remain usable on mobile.
- Documentation and demonstration show the new change-control workflow and use real persisted seeded examples.

## Scope limits

This assessment build does not claim tenant isolation, separation-of-duty policy configuration, cryptographically immutable compliance records, identity-provider SSO, deployment webhooks, email notifications, real-time collaboration, or production-grade SLO ingestion. The demo seed is for local demonstration only.

## Verification

- Automated server tests cover risk scoring, proposal lifecycle, author and reviewer permissions, persistence, and regressions for existing routes.
- Lint and production client build pass.
- Browser review covers proposal creation, review decisions, release and incident workflows, and a narrow viewport.
- Live rollout is confirmed only after the deployed bundle and `/api/health` are checked.
