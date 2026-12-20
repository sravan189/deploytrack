# Code0 development log

Code0 (shown as CodeZero in VS Code) was used on the published working copy. These are the three repository-review tasks actually performed with its Git Tree; the independent checks and outcomes are listed for each.

| Activity | Code0 contribution | Independent check | Outcome |
| --- | --- | --- | --- |
| Release filter review | Git Tree showed the latest commit and its changes to the React list and filter styles. Its diff exposed the new status and date state. | Compared the displayed changes with the request parameters in the component and ran lint and the production build. | Status and date controls are published. |
| Service actions review | Git Tree opened the earlier service actions commit and listed the changed client and deployment route files. | Read the component and route source, then ran the backend tests and lint. | Service edit/archive controls and paginated lists are published. |
| Published baseline review | Git Tree displayed the initial public commit and its file list, including the README, server, client and hosting manifest. | Checked the public repository and its default branch through GitHub CLI. | The public repository contains the MERN source and deployment manifest. |

