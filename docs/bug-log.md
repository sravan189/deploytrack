# Bug log

| ID | Found in | Symptom | Cause | Fix | Verification |
| --- | --- | --- | --- | --- | --- |
| B-1 | Workspace branding review, 2026-12-20 | Dashboard showed “Northstar Labs”, which could be mistaken for the project owner's organization. | The initial sidebar contained an invented sample workspace label. | Replaced it with “My Workspace” and changed the avatar initial to W. | Source search confirms the Northstar label is gone; production build passed. |
| B-2 | Typography review, 2026-12-20 | The intended font sizing rules did not reach several visible dashboard elements. | Several CSS selectors referenced component class names that the React UI does not use. | Rewrote overrides against the actual sidebar, welcome banner, metric, table, and auth selectors; removed the unused DM Sans/Manrope import. | Lint and production build passed. Browser rendering still needs manual review. |
| B-3 | Fresh setup review, 2026-12-20 | Local frontend API requests defaulted to Vite `/api`, but Vite had no route proxy for the Express API. | The development server configuration only set the frontend port. | Added a Vite `/api` proxy to `http://localhost:5000` and a client environment example. | Production build passed; proxy smoke check is recorded in the test report. |
