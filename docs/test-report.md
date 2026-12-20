# Test report

## Automated checks run locally

On 2026-12-20, `npm test` passed 25 Node tests, `npm run lint` passed for the client and server, and `npm run build` produced the production client bundle. A local smoke check sent a request through Vite's `/api` proxy to a temporary HTTP upstream on port 5000 and received the expected response.

The eight Supertest route checks call the Express application with controlled Mongoose model stubs. They cover invalid service input and pagination, admin-only service archival, archived-service and duplicate-deployment guards, invalid deployment transitions, incident/service link validation, and engineer delete permissions. They do not verify MongoDB persistence.

## Manual workflow status

These checks still need to be run in a browser with a connected MongoDB database. No result below is marked passed without that execution.

| Scenario | Expected result | Status |
| --- | --- | --- |
| Register with an existing email | Conflict response and visible form error | Not run |
| Sign in with a wrong password | Generic authentication error | Not run |
| Open a protected page signed out | Redirect to sign in | Not run |
| Create a service with a one-character name | Validation error; no record saved | Automated route validation; DB result not run |
| Create duplicate service names with different casing | Second request rejected | Not run |
| Record an invalid deployment version | Validation error | Automated model/route rules; browser not run |
| Record the same service/version/environment twice | Conflict response | Automated route guard; DB uniqueness not run |
| Move deployment pending to success, then rollback | Allowed transitions and finish time | Transition rule tested; browser/DB not run |
| Move failed deployment back to success | Rejected | Automated route test passed |
| Deploy to an archived service | Conflict response | Automated route test passed |
| Resolve incident without notes | Validation error | Model validation tested; browser not run |
| Link incident to another service's deployment | Rejected | Automated route test passed |
| Delete an incident as an engineer | Forbidden response | Automated route test passed |
| Open dashboard with an empty database | Zero values and empty states | Not run |
| Request a malformed MongoDB ID | Client error, not server error | Not run |
| Stop MongoDB and call the API | Clean unavailable response | Health endpoint behavior tested with disconnected Mongoose; shutdown scenario not run |
| Use an expired or tampered token | Unauthorized response and session cleared | Invalid token response tested; browser logout not run |
| Resize to 375 px | No horizontal overflow; forms usable | Not run in browser |

## Scope

The local checks establish server validation, route guards, model rules and build health. They do not establish a full signup-to-incident workflow, real MongoDB read/write behavior, or cross-browser layout behavior.
