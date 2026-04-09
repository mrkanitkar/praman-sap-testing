# Skills Guide

Skills are specialized knowledge packs that agents read before performing specific tasks. They activate automatically based on context — you don't need to invoke them manually.

## Skill Routing

| User Intent | Skill Activated |
|-------------|----------------|
| SAP login, SSO, IDP, certificate auth | `sap-authentication` |
| Find/interact/assert UI5 controls | `ui5-controls` |
| List Report, Object Page, SmartTable, MDC Table | `fiori-elements` |
| OData calls, mock data, CSRF tokens | `odata-testing` |
| FLP navigation, deep links, WorkZone | `navigation` |
| Bridge init failures, empty control discovery | `bridge-injection` |
| CLI command syntax, browser automation | `cli-syntax` |
| Claiming work is complete | `verification` |

## Skill Details

### cli-syntax (Mandatory)

**Trigger**: Read by ALL agents before any browser interaction.

**Key content**:
- **Rule 0**: Mandatory control method check before every interaction (4-step protocol)
- Session management: always use `-s=sap` flag for persistent sessions
- `run-code` wrapper rules: `async page => { ... }`, `return` for output (not `console.log`)
- Browser vs Node context: `sap.*` only inside `page.evaluate()`
- Snapshot rules: always use `--filename` to save to file
- FLP navigation via Hasher
- 9-point CLI parameter checklist
- Agent-fixture boundary: agents use `run-code`, tests use Praman fixtures

**Why it matters**: Incorrect CLI syntax wastes tokens, loses browser state, or produces silent failures. Every browser-interacting agent MUST read this skill first.

### sap-authentication

**Trigger**: When the user asks about SAP login, SSO, IDP, certificate, or session management.

**Key content**:
- 6 authentication strategies: BTP SAML, Basic Auth, Office 365, Client Certificate, Custom IDP, Manual
- Auth state save/restore via `playwright-cli -s=sap state-save/state-load`
- Session expiry detection and re-authentication
- Multi-tenant authentication patterns

**Example files**: `examples/btp-saml-login.md`, `examples/office365-login.md`

### ui5-controls

**Trigger**: When agents need to find, interact with, or assert on UI5 controls.

**Key content**:
- Selector syntax: `{ id }`, `{ controlType, properties }`, `{ controlType, bindingPath }`, `{ controlType, ancestor }`
- Selector priority: stable ID > controlType+properties > bindingPath > ancestor-scoped
- Control type mappings (sap.m, sap.ui.comp, sap.ui.mdc)
- Stable vs generated IDs (never use `__` prefix IDs)
- Proxy method signatures (16 methods: press, setValue, fireChange, etc.)

**Reference files**: `references/selector-strategy.md`
**Example files**: `examples/common-selectors.md`

### fiori-elements

**Trigger**: When working with Fiori Elements apps (List Report, Object Page, Analytical, Overview Page).

**Key content**:
- V2 Smart Controls: SmartTable, SmartField, SmartFilterBar
- V4 MDC Controls: MDCTable, MDCField, FilterBar
- SmartField inner control suffixes: `-input`, `-comboBoxEdit`, `-picker`, `-inner`
- V4 MDC ID conventions: `APD_::`, `fe::APD_::${SRVD}.*`, `-inner`, `-inner-vhi`
- Template-specific patterns (List Report has filter bar + table, Object Page has header + sections)

**Example files**: `examples/list-report-pattern.md`, `examples/object-page-pattern.md`

### odata-testing

**Trigger**: When working with OData service calls, mock data, or CSRF tokens.

**Key content**:
- OData V2 vs V4 URL patterns
- CSRF token handling for write operations
- Batch request monitoring
- Mock data setup for isolated tests
- Error response patterns (400, 403, 500)

**Reference files**: `references/odata-v2-v4-comparison.md`

### navigation

**Trigger**: When working with FLP navigation, deep links, cross-app navigation, or WorkZone.

**Key content**:
- FLP Hasher-based navigation: `sap.ushell.Container.getService('ShellNavigation')`
- Deep link URL patterns
- Cross-app navigation (semantic objects + actions)
- WorkZone iframe handling
- Navigation event listening (UIUpdated)

**Example files**: `examples/flp-navigation.md`

### bridge-injection

**Trigger**: When the Praman bridge fails to initialize or control discovery returns empty results.

**Key content**:
- Bridge lifecycle: `praman-bridge-init.js` → `window.__praman_bridge`
- Bridge readiness check script
- Common failure modes: initScript missing, wrong config path, content security policy blocking
- Diagnostic commands for bridge health check
- Recovery procedures

**Scripts**: `scripts/bridge-health-check.js`

### verification

**Trigger**: Activated when any agent claims work is complete. Also read before presenting generated or healed test files.

**Key content**:
- 7-rule compliance checklist (mechanical verification)
- Each rule with specific grep patterns for violation detection
- "Do not present results until all rules pass"

**Why it matters**: This is the gatekeeper skill. Without it, agents would present non-compliant tests as "done."

## How Skills Work

Skills are NOT invoked like commands. They are:

1. **Auto-discovered** by Claude Code from the `skills/` directory
2. **Auto-activated** when the agent's task matches the skill description
3. **Read as context** by the agent before performing the task

You can reference a skill explicitly:

```
Check the ui5-controls skill for the correct selector syntax for SmartField inner controls
```

But usually you don't need to — the agents know which skills to read.
