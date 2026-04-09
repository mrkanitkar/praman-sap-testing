# Praman SAP Testing — Plugin Rules

## 7 Mandatory Rules

Every SAP test generated, healed, or reviewed by this plugin MUST comply:

1. **Import**: `import { test, expect } from 'playwright-praman'` — never `@playwright/test`
2. **Fixtures**: Praman fixtures (`ui5.press()`, `ui5.fill()`, `ui5.control()`) for ALL UI5 elements
3. **Playwright native**: Only for verified non-UI5 elements (page.goto, page.waitForLoadState, FLP space tabs)
4. **Auth isolation**: Auth lives in the seed file — never `sapAuth.login()` in test body
5. **Input sequence**: `setValue()` + `fireChange()` + `waitForUI5()` for every input
6. **Dialog context**: `searchOpenDialogs: true` for controls inside dialogs/popovers
7. **TSDoc header**: Every test includes a compliance header

## Agent Interaction Model

| Agent | Model | Color | Role |
|-------|-------|-------|------|
| sap-explorer | sonnet | yellow | App discovery and control enumeration |
| sap-architect | sonnet | blue | Test plan design with trade-offs |
| test-generator | sonnet | green | Test code generation (7-rule compliant) |
| test-healer | opus | red | Failure diagnosis with confidence scoring |
| code-reviewer | sonnet | purple | Plan alignment and compliance audit |

## Skill Routing

| User intent | Route to skill |
|-------------|---------------|
| SAP login, SSO, IDP, certificate | sap-authentication |
| Find/interact/assert UI5 controls | ui5-controls |
| List Report, Object Page, SmartTable | fiori-elements |
| OData calls, mock data, CSRF | odata-testing |
| FLP navigation, deep links, WorkZone | navigation |
| Bridge init failures, empty discovery | bridge-injection |
| Claiming work is complete | verification |

## Command Pipeline

```
/praman-plan → /praman-generate → /praman-heal
         └─── /praman-coverage (all three) ───┘
```

## Forbidden Patterns (19 total)

Never use in generated SAP tests:
- `page.click('#__...')` — use `ui5.press(selector)`
- `page.fill('#__...')` — use `ui5.fill(selector, value)`
- `page.locator('.sapM...')` — use `ui5.control(selector)`
- `from '@playwright/test'` — use `from 'playwright-praman'`
- `page.waitForTimeout()` — use `ui5.waitForUI5()` or polling loop
- `test.describe.serial()` — use single `test()` with `test.step()`
- `networkidle` — use `ui5.waitForUI5()`
- `console.log()` — use `test.info().annotations.push()`

## Selector Priority

1. `{ id: 'stableId' }` — fastest, use when app provides stable IDs
2. `{ controlType: 'sap.m.Button', properties: { text: 'Save' } }` — stable across updates
3. `{ controlType: '...', bindingPath: { path: '/Entity' } }` — locale-independent
4. `{ controlType: '...', ancestor: { id: 'formId' } }` — scoped, avoids duplicates

## Browser Automation

Uses `@playwright/cli` for token-efficient browser automation (4-10x fewer tokens than MCP).
All browser interaction is via CLI commands executed through Bash — no MCP server needed.

**CRITICAL**: All agents MUST read `skills/cli-syntax/SKILL.md` before any CLI interaction.

```bash
# Key commands — ALWAYS use -s=sap for persistent sessions:
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent  # Open browser
playwright-cli -s=sap snapshot --filename=snap.yml              # Accessibility tree (compact)
playwright-cli -s=sap click e7                                  # Click element ref from snapshot
playwright-cli -s=sap fill e3 "value"                           # Fill input ref from snapshot
playwright-cli -s=sap run-code "async page => { ... }"          # Execute JS (MUST be async page =>)
playwright-cli -s=sap state-save sap-auth.json                  # Save auth cookies
playwright-cli -s=sap state-load sap-auth.json                  # Restore auth cookies
playwright-cli -s=sap close                                     # Close browser session
```
