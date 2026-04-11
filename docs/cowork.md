# Claude Cowork Plugin Guide

The Praman SAP Testing plugin works in both Claude Code and Claude Cowork. This guide covers Cowork-specific installation and usage.

## Installation

### Prerequisites

- Node.js 20+ LTS
- Playwright 1.48+ (`npm install -D @playwright/test`)
- `@playwright/cli` installed globally (`npm install -g @playwright/cli@latest`)
- `playwright-praman` npm package installed
- Access to a running SAP system

### Environment Variables

```bash
export SAP_CLOUD_BASE_URL="https://your-sap-system.example.com"
export SAP_CLOUD_USERNAME="your-username"
export SAP_CLOUD_PASSWORD="your-password"
```

### Package the Plugin

```bash
cd plugins/praman-sap-testing
bash scripts/package-cowork.sh
# Output: dist/praman-sap-testing.plugin
```

### Install in Cowork

1. Open Claude Desktop and switch to the **Cowork** tab
2. Click **Customize** in the left sidebar
3. Click **Browse plugins**
4. Search for **praman-sap-testing** and click **Install**

For organizations not on the public marketplace, an admin can upload the plugin:

1. Download `praman-sap-testing.zip` from the [latest release](https://github.com/mrkanitkar/praman-sap-testing/releases/latest)
2. Go to **Organization settings → Plugins → Add plugins → Upload a file**
3. Select the downloaded `.zip` file

Verify by asking: "What Praman agents and skills are available?"

### Auth State

Save authenticated browser state before first use:

```bash
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent
# Log in manually, then:
playwright-cli -s=sap state-save sap-auth.json
```

## Usage

### Chat-First Invocation

In Cowork, use natural language instead of slash commands:

| Slash command (Code) | Natural language (Cowork) |
|---------------------|--------------------------|
| `/praman-plan "App"` | "Plan tests for the App" |
| `/praman-generate plan.md` | "Generate tests from the plan" |
| `/praman-heal tests/` | "Fix the failing tests" |
| `/praman-coverage "App"` | "Plan, generate, and heal tests for App" |

### Pipeline Stages

**Phase 1 — Plan**: Ask Cowork to plan tests. The sap-explorer and sap-architect agents discover controls and design scenarios. Review the plan with your team in chat.

**Phase 2 — Generate**: Approve the plan, then ask Cowork to generate. The test-generator produces .spec.ts files. The quality gate scans for all 19 forbidden patterns and verifies all 7 rules.

**Phase 3 — Heal**: If tests fail, describe the error. The test-healer diagnoses with confidence scoring (90+ auto-applied, 70-89 auto-applied with note, below 70 presented for review).

## Team Collaboration

The key advantage of Cowork over Code:

- **Shared visibility** — team members see discovered controls, proposed scenarios, and generated code
- **Collaborative review** — the team can discuss and modify plans before generation
- **Low-confidence fix review** — fixes below 70 confidence are presented to the team

## Differences from Claude Code

| Aspect | Claude Code | Claude Cowork |
|--------|-------------|---------------|
| Interface | Terminal / CLI | Chat / conversational |
| Installation | `claude plugin install` via CLI | GUI: Customize → Browse plugins |
| Invocation | Slash commands | Natural language |
| Collaboration | Single user | Team sessions |
| Generated tests | Identical | Identical |
| Rules & patterns | Identical | Identical |

## What You Get

- 5 Agents: Explorer, Architect, Generator, Healer, Reviewer
- 8 Skills: CLI syntax, auth, controls, Fiori Elements, OData, navigation, bridge, verification
- 7 Mandatory Rules + Rule 0
- 19 Forbidden Patterns with quality gate
- Confidence-scored healing

See [mandatory-rules.md](mandatory-rules.md), [agents.md](agents.md), and [skills.md](skills.md) for details.

## Troubleshooting

**Plugin not loading**: Verify the plugin appears in Customize → Browse plugins. If uploading manually, ensure the file is a `.zip` (rename `.plugin` to `.zip` if needed). The zip must contain `.claude-plugin/plugin.json`, `agents/`, `skills/`, and `commands/` at the root level.

**Agents not activating**: Be specific — say "Plan tests for Manage Purchase Orders" not just "help me test".

**Auth failures**: Ensure `sap-auth.json` exists and is current. Re-save if session expired.

**Can I use both?**: Yes. Code and Cowork plugins read the same project files and produce identical test output.

Also available at [praman.dev/docs/guides/claude-cowork-plugin](https://praman.dev/docs/guides/claude-cowork-plugin).
