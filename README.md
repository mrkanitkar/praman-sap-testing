# Praman SAP Testing Plugin

Agent-first SAP UI5 and Fiori test automation for Claude Code and Claude Cowork, powered by Playwright.

## Overview

This plugin extends Claude with deep SAP UI5/Fiori testing expertise. It discovers app structure, designs test strategies, generates compliant Playwright tests, and heals failing tests — all through natural language commands. Five specialized agents collaborate through a multi-phase pipeline, enforcing 7 mandatory compliance rules on every generated test.

## Installation

### Claude Code (CLI)

```bash
# Add the marketplace (one-time)
claude plugin marketplace add mrkanitkar/praman-sap-testing

# Install the plugin
claude plugin install praman-sap-testing@praman-sap-testing
```

Verify it loaded — type `/praman-` in Claude Code and autocomplete should show 4 commands.

### Claude Cowork (Desktop App)

1. Open Claude Desktop and switch to the **Cowork** tab
2. Click **Customize** in the left sidebar
3. Click **Browse plugins**
4. Search for **praman-sap-testing** and click **Install**

For organizations not on the public marketplace, an admin can upload the plugin
via **Organization settings → Plugins → Add plugins → Upload a file**.
Download `praman-sap-testing.zip` from the
[latest release](https://github.com/mrkanitkar/praman-sap-testing/releases/latest).

### Local Development

Test from a local clone without installing:

```bash
git clone https://github.com/mrkanitkar/praman-sap-testing.git
claude --plugin-dir ./praman-sap-testing
```

**Source:** [github.com/mrkanitkar/praman-sap-testing](https://github.com/mrkanitkar/praman-sap-testing)

## Prerequisites

- **Node.js** 20+ LTS
- **Playwright** 1.48+ (`npm install -D @playwright/test`)
- **@playwright/cli** installed globally (`npm install -g @playwright/cli@latest`)
- **playwright-praman** npm package installed in target project
- Access to a running **SAP system** (S/4HANA, BTP, or other Fiori-enabled)

## Setup

### Environment Variables

Set these before running any plugin command:

| Variable | Required | Description |
|----------|----------|-------------|
| `SAP_CLOUD_BASE_URL` | Yes | SAP Fiori Launchpad URL (e.g., `https://mycompany.fiorilaunchpad.sap.com`) |
| `SAP_CLOUD_USERNAME` | Yes | SAP login username |
| `SAP_CLOUD_PASSWORD` | Yes | SAP login password |

```bash
export SAP_CLOUD_BASE_URL="https://your-sap-system.example.com"
export SAP_CLOUD_USERNAME="your-username"
export SAP_CLOUD_PASSWORD="your-password"
```

### Project Setup

Your Playwright project should have `playwright-praman` installed:

```bash
npm install -D playwright-praman
```

Ensure your `playwright.config.ts` includes a project for seed authentication and one for generated tests.

## Commands

| Command | Description |
|---------|-------------|
| `/praman-plan [app-name or URL]` | Explore an SAP app and design a test strategy |
| `/praman-generate [plan-file]` | Generate Playwright tests from a test plan |
| `/praman-heal [test-file-or-dir]` | Diagnose and fix failing tests with confidence scoring |
| `/praman-coverage [app-name or URL]` | Full pipeline: plan + generate + heal in sequence |

## Agents

| Agent | Model | Color | Purpose |
|-------|-------|-------|---------|
| sap-explorer | sonnet | yellow | SAP app discovery — control enumeration, navigation flows, data model |
| sap-architect | sonnet | blue | Test plan design — structured test specifications with trade-offs |
| test-generator | sonnet | green | Test code generation following 7 mandatory Praman rules |
| test-healer | opus | red | Failure diagnosis and confidence-scored fix generation |
| code-reviewer | sonnet | magenta | Generated test compliance review against plan and standards |

## Skills

| Skill | When it activates |
|-------|-------------------|
| cli-syntax | Any agent issuing `playwright-cli` commands |
| sap-authentication | SAP login, IDP redirects, SSO, certificate auth |
| ui5-controls | Finding, interacting with, or asserting UI5 controls |
| fiori-elements | List Report, Object Page, Analytical List Page patterns |
| odata-testing | OData V2/V4 calls, batch requests, CSRF tokens |
| navigation | FLP navigation, deep links, cross-app, WorkZone frames |
| bridge-injection | Bridge init failures, empty control discovery |
| verification | Final compliance check before presenting results |

## Browser Automation

This plugin uses `@playwright/cli` for token-efficient browser automation (4-10x fewer tokens than MCP). All browser interaction runs through CLI commands via Bash.

Key commands — always use `-s=sap` for persistent sessions:

```bash
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent
playwright-cli -s=sap snapshot --filename=snap.yml
playwright-cli -s=sap run-code "async page => { ... }"
playwright-cli -s=sap state-save sap-auth.json
playwright-cli -s=sap state-load sap-auth.json
playwright-cli -s=sap close
```

## 7 Mandatory Praman Rules

Every generated test must comply with:

1. `import { test, expect } from 'playwright-praman'` — only import source
2. Praman fixtures for ALL UI5 elements — never `page.click('#__...')`
3. Playwright native ONLY for verified non-UI5 elements
4. Auth in seed file only — never `sapAuth.login()` in test body
5. `setValue()` + `fireChange()` + `waitForUI5()` for every input
6. `searchOpenDialogs: true` for dialog controls
7. TSDoc compliance header in every generated test

## Confidence-Scored Healing

The test-healer agent scores every fix from 0-100:

| Tier | Score | Action |
|------|-------|--------|
| Gold | 90-100 | Auto-applied |
| Silver | 70-89 | Auto-applied with note |
| Bronze | < 70 | Flagged for user review |

## Documentation

Comprehensive documentation is available in the [`docs/`](docs/) directory:

| Guide | Description |
|-------|-------------|
| [Installation](docs/installation.md) | Prerequisites, env vars, playwright config, auth setup |
| [Commands](docs/commands.md) | All 4 commands with examples and pipeline flow |
| [Agents](docs/agents.md) | 5 agents: roles, triggers, outputs, manual invocation |
| [Skills](docs/skills.md) | 8 skills: routing, activation, key content |
| [Mandatory Rules](docs/mandatory-rules.md) | 7 rules with before/after code examples |
| [Rule Zero](docs/rule-zero.md) | Control method verification protocol |
| [Forbidden Patterns](docs/forbidden-patterns.md) | 19 zero-tolerance patterns |
| [V2 vs V4](docs/v2-vs-v4.md) | SmartField vs MDC patterns and ID conventions |
| [Quality Gate](docs/quality-gate.md) | Post-generation auto-fix pipeline |
| [Troubleshooting](docs/troubleshooting.md) | Common errors and fixes |
| [Walkthrough](docs/walkthrough.md) | End-to-end example: plan, generate, heal |
| [Claude Cowork](docs/cowork.md) | Cowork-specific installation, chat-first usage, team collaboration |

Also available at [praman.dev/docs](https://praman.dev/docs/guides/claude-code-plugin-overview).

## License

Apache-2.0
