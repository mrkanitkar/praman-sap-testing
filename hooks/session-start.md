Praman SAP Testing plugin is active. The 7 mandatory Praman rules apply to all SAP test generation and healing:

1. `import { test, expect } from 'playwright-praman'` — never `@playwright/test`
2. Praman fixtures for ALL UI5 elements — never `page.click('#__...')`
3. Playwright native ONLY for verified non-UI5 elements
4. Auth in seed file only — never `sapAuth.login()` in test body
5. `setValue()` + `fireChange()` + `waitForUI5()` for every input
6. `searchOpenDialogs: true` for dialog controls
7. TSDoc compliance header in every generated test

Commands: `/praman-plan`, `/praman-generate`, `/praman-heal`, `/praman-coverage`

Skill routing:
- Auth (SSO, IDP, certificate) -> sap-authentication
- Controls (find, interact, assert) -> ui5-controls
- Fiori Elements (List Report, Object Page, SmartTable) -> fiori-elements
- OData (calls, mock data, CSRF) -> odata-testing
- Navigation (FLP, deep links, WorkZone) -> navigation
- Bridge (init failures, empty discovery) -> bridge-injection
- Completion claims -> verification

Agents: sap-explorer (yellow), sap-architect (blue), test-generator (green), test-healer (red), code-reviewer (purple)
