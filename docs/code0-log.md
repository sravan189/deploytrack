# Code0 development log

CodeZero was used in VS Code on the published working copy. These are the actual tools and results observed; no AI generated changes are claimed.

| Activity | Code0 contribution | Independent check | Outcome |
| --- | --- | --- | --- |
| Release filter review | Git Tree showed the latest commit and its changes to the React list and filter styles. Its diff exposed the new status and date state. | Compared the displayed changes with the request parameters in the component and ran lint and the production build. | Status and date controls are published. |
| Service actions review | Git Tree opened the earlier service actions commit and listed the changed client and deployment route files. | Read the component and route source, then ran the backend tests and lint. | Service edit/archive controls and paginated lists are published. |
| Published baseline review | Git Tree displayed the initial public commit and its file list, including the README, server, client and hosting manifest. | Checked the public repository and its default branch through GitHub CLI. | The public repository contains the MERN source and deployment manifest. |
| Function tracing attempt | The Functions view reported that the repository had not been indexed. | Read the local deployment route and client source directly. | No Code0 trace was available; the source review was performed independently. |

The Code0 chat attempt earlier could not use its configured Copilot CLI. On 2026-12-20, a read-only rubric review was also attempted in the Code0 chat view; it failed before returning findings because the configured `gpt-5.5` model is not supported with the connected Chat API account. No chat output or AI-generated code is attributed to Code0. The final test review and schema tests in this repository were completed and verified independently in the local workspace.
