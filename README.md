# Praman SAP Testing Plugin

Agent-first SAP UI5 and Fiori test automation for Claude Code, powered by Playwright.

## Installation

```bash
claude plugin add praman-sap-testing
```

## Quick Start

```bash
# Plan tests for an SAP app
/praman-plan

# Generate tests from plan
/praman-generate

# Fix failing tests
/praman-heal

# Full pipeline: plan + generate + heal
/praman-coverage
```

## What This Plugin Does

Praman bridges Claude Code and SAP UI5 applications through:

- **Bridge Injection** — Injects a browser-side bridge (`window.__praman_bridge`) for typed control access
- **Control Discovery** — Enumerates UI5 controls via 3-tier lookup (Element.getElementById → ElementRegistry → Core.byId)
- **Multi-Mode Test Generation** — Generates tests in praman mode (fixtures), playwright mode (helpers), or raw mode (page.evaluate)
- **Confidence-Scored Healing** — Diagnoses and fixes failing tests with confidence-based filtering

## Agents

| Agent | Model | Purpose |
|-------|-------|---------|
| sap-explorer | sonnet | SAP app discovery — control enumeration, navigation flows, data model |
| sap-architect | sonnet | Test plan design — structured test specifications with trade-offs |
| test-generator | sonnet | Test code generation following 7 mandatory rules |
| test-healer | opus | Failure diagnosis and confidence-scored fix generation |
| code-reviewer | sonnet | Generated test quality review against plan and standards |

## Skills

| Skill | Trigger |
|-------|---------|
| sap-authentication | SAP login, IDP, SSO, certificate auth |
| ui5-controls | Finding, interacting, asserting UI5 controls |
| fiori-elements | List Report, Object Page, Analytical patterns |
| odata-testing | OData V2/V4, batches, mock data |
| navigation | FLP navigation, deep links, cross-app |
| bridge-injection | Bridge init failures, empty control discovery |
| verification | Completion claims — enforces 7 mandatory rules |

## Browser Automation

This plugin uses `@playwright/cli` for token-efficient browser automation (4-10x fewer tokens than MCP). All browser interaction runs through CLI commands via Bash — no MCP server needed.

```bash
# Install globally (one-time)
npm install -g @playwright/cli@latest

# Install skills for richer agent context (optional)
npx playwright-cli install --skills
```

Key CLI commands — always use `-s=sap` for persistent sessions:
`open`, `run-code "async page => {...}"`, `snapshot --filename=snap.yml`, `click`, `fill`, `state-save`, `state-load`, `close`.

## Requirements

- Node.js 20+ LTS
- Playwright 1.48+
- `@playwright/cli` installed globally
- `playwright-praman` npm package installed in target project
- Access to a running SAP system

## License

Apache-2.0
