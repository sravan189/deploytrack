# Test report

## Current verification · 2026-12-27

- `npm.cmd test`: passed, 27 tests including two MongoDB Memory Server workflows.
- `npm.cmd run lint`: passed for server and client.
- `npm.cmd run build`: passed; Vite produced the production client bundle.
- The Mongoose `new` option warnings found in the test run were replaced with `returnDocument: 'after'` in the archive route and seed upserts.
- The overview API indicator now reads `/api/health`, checks on load and every 60 seconds, and displays checking, connected or unavailable state. This was covered by lint and build; there is no dedicated React component test.
- The live Render API health endpoint returned HTTP 200 and reported MongoDB connected. The homepage continued serving the previous JavaScript bundle after the GitHub push, so this commit's UI update was not confirmed live. No Render dashboard or deploy-hook access is configured in this environment.
- A full browser workflow and responsive viewport review were not run in this session.

## Automated checks run locally

On 2026-12-20, `npm test` passed 27 Node tests, `npm run lint` passed for the client and server, and `npm run build` produced the production client bundle. `npm audit --audit-level=high` reported zero vulnerabilities. A local smoke check sent a request through Vite's `/api` proxy to a temporary HTTP upstream on port 5000 and received the expected response.

A headless Chrome screenshot of the local production sign-in page at 1440 by 960 pixels was inspected. It shows the IBM Plex Sans heading styles and no placeholder workspace branding. The live Render page and responsive browser sizes were not available for inspection from this session.

Eight Supertest route checks call the Express application with controlled Mongoose model stubs. They cover invalid service input and pagination, admin-only service archival, archived-service and duplicate-deployment guards, invalid deployment transitions, incident/service link validation, and engineer delete permissions.

Two more Supertest workflows run against MongoDB Memory Server 7.0.14. They verify user registration and login failure, authenticated identity, case-insensitive service uniqueness and search, invalid and duplicate releases, success/rollback status transitions, incident resolution notes, dashboard aggregation, and admin/engineer archive permissions. These tests write and read records in a disposable MongoDB process; they do not touch Atlas or the public deployment. The MongoDB binary is downloaded on the first test run if it is not cached.

## Manual workflow status

These checks still need to be run in a browser with a connected MongoDB database. No result below is marked passed without that execution.

| Scenario | Expected result | Status |
| --- | --- | --- |
| Register with an existing email | Conflict response and visible form error | MongoDB-backed API response tested; browser form not run |
| Sign in with a wrong password | Generic authentication error | MongoDB-backed API response tested; browser form not run |
| Open a protected page signed out | Redirect to sign in | Not run |
| Create a service with a one-character name | Validation error; no record saved | Automated route validation; DB result not run |
| Create duplicate service names with different casing | Second request rejected | MongoDB-backed API test passed |
| Record an invalid deployment version | Validation error | MongoDB-backed API response tested; browser not run |
| Record the same service/version/environment twice | Conflict response | MongoDB-backed API test passed |
| Move deployment pending to success, then rollback | Allowed transitions and finish time | MongoDB-backed API test passed |
| Move failed deployment back to success | Rejected | Stubbed route test passed |
| Deploy to an archived service | Conflict response | MongoDB-backed API test passed |
| Resolve incident without notes | Validation error | MongoDB-backed API test passed |
| Link incident to another service's deployment | Rejected | Automated route test passed |
| Delete an incident as an engineer | Forbidden response | Automated route test passed |
| Open dashboard with an empty database | Zero values and empty states | Not run; populated dashboard aggregation tested |
| Request a malformed MongoDB ID | Client error, not server error | Not run |
| Stop MongoDB and call the API | Clean unavailable response | Health endpoint behavior tested with disconnected Mongoose; shutdown scenario not run |
| Use an expired or tampered token | Unauthorized response and session cleared | Invalid token response tested; browser logout not run |
| Resize to 375 px | No horizontal overflow; forms usable | Not run in browser |

## Scope

The local checks establish server validation, route guards, model rules and build health. They do not establish a full signup-to-incident workflow, real MongoDB read/write behavior, or cross-browser layout behavior.
