Praman SAP Testing plugin is active. The 7 mandatory Praman rules apply to all SAP test generation and healing:

1. `import { test, expect } from 'playwright-praman'` — never `@playwright/test`
2. Praman fixtures for ALL UI5 elements — never `page.click('#__...')`
3. Playwright native ONLY for verified non-UI5 elements
4. Auth in seed file only — never `sapAuth.login()` in test body
5. `setValue()` + `fireChange()` + `waitForUI5()` for every input
6. `searchOpenDialogs: true` for dialog controls
7. TSDoc compliance header in every generated test

Browser automation: Uses `@playwright/cli` (NOT `@playwright/mcp`). ALWAYS use `-s=sap` session flag. Key commands: `playwright-cli -s=sap open`, `-s=sap run-code "async page => {...}"`, `-s=sap snapshot --filename=snap.yml`, `-s=sap click e7`, `-s=sap fill e3 "value"`, `-s=sap state-save/state-load sap-auth.json`, `-s=sap close`. All agents MUST read `skills/cli-syntax/SKILL.md` before any CLI interaction.

**RULE 0 (NON-NEGOTIABLE)**: Before clicking, filling, pressing, or calling ANY method on a UI5 control,
you MUST first check what methods the control supports.
Run the Rule 0 identification script from `skills/cli-syntax/SKILL.md` to get `availableMethods`,
record them, then use ONLY a method from that list.
NEVER assume a method exists — if you skip this, you WILL call non-existent methods and waste time.

Commands: `/praman-plan`, `/praman-generate`, `/praman-heal`, `/praman-coverage`

Skill routing:
- Auth (SSO, IDP, certificate) -> sap-authentication
- Controls (find, interact, assert) -> ui5-controls
- Fiori Elements (List Report, Object Page, SmartTable) -> fiori-elements
- OData (calls, mock data, CSRF) -> odata-testing
- Navigation (FLP, deep links, WorkZone) -> navigation
- Bridge (init failures, empty discovery) -> bridge-injection
- Completion claims -> verification

Agents: sap-explorer (yellow), sap-architect (blue), test-generator (green), test-healer (red), code-reviewer (magenta)
