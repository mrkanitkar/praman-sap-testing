# Agents Guide

The plugin includes 5 AI agents, each specialized for a different phase of SAP test automation.

## Agent Overview

| Agent | Model | Color | Role |
|-------|-------|-------|------|
| **sap-explorer** | Sonnet | Yellow | App discovery — control enumeration, navigation flows, data model |
| **sap-architect** | Sonnet | Blue | Test plan design — structured test scenarios with trade-offs |
| **test-generator** | Sonnet | Green | Test code generation following 7 mandatory rules |
| **test-healer** | Opus | Red | Failure diagnosis and confidence-scored fix generation |
| **code-reviewer** | Sonnet | Purple | Generated test quality review against plan and standards |

## Agent Interaction Flow

```
User → /praman-coverage
         │
         ├── /praman-plan
         │    ├── sap-explorer (2-3 in parallel) → app discovery
         │    └── sap-architect (1-2 in parallel) → test plan design
         │
         ├── /praman-generate
         │    ├── test-generator (1 per scenario) → .spec.ts files
         │    └── code-reviewer (1 per file) → compliance audit
         │
         └── /praman-heal
              └── test-healer (1 per failure batch) → diagnosis + fixes
```

## sap-explorer

**When it triggers**: Dispatched by `/praman-plan` during the exploration phase. Also invoked directly when you ask Claude to discover controls on a page.

**What it reads before starting** (preflight):
- `skills/cli-syntax/SKILL.md` — CLI command syntax and Rule 0
- `skills/verification/SKILL.md` — 7 mandatory rules
- `skills/ui5-controls/SKILL.md` — Selector syntax and control types

**What it does**:
1. Opens the SAP system in a persistent browser session
2. Authenticates (or restores saved auth state)
3. Enumerates all UI5 controls via `sap.ui.require('sap/ui/core/ElementRegistry')`
4. Detects V2 (Smart controls) vs V4 (MDC controls)
5. Maps navigation flows (FLP tiles, list-to-detail, dialogs)
6. Inspects value help dialogs (columns, entity sets, sample data)
7. Classifies controls by category (actions, inputs, tables, dialogs)
8. Produces a structured architecture report

**What it produces**: A markdown report with:
- App metadata (name, OData version, entity sets, UI5 version)
- Control inventory tables (IDs, types, properties, stability)
- Navigation map
- Selector recommendations

**How to invoke manually**:

```
Use the sap-explorer agent to enumerate controls on the Create Purchase Order dialog
```

```
Ask the sap-explorer to discover the Manage Sales Orders app structure
```

## sap-architect

**When it triggers**: Dispatched by `/praman-plan` after exploration data is available.

**What it reads before starting**:
- Explorer reports (output from sap-explorer agents)
- `skills/verification/SKILL.md` — Rule compliance requirements
- `skills/fiori-elements/SKILL.md` — Fiori Elements patterns

**What it does**:
1. Analyzes the explorer report for testable scenarios
2. Prioritizes scenarios: P0 (critical business flows), P1 (important), P2 (edge cases)
3. Designs step-by-step test flows for each scenario
4. Maps selectors to stable control IDs
5. Identifies data requirements and cleanup patterns
6. Documents trade-offs and assumptions
7. Validates the plan against the 7 mandatory rules

**What it produces**: A `specs/{app}.plan.md` file with scenario specifications, selector inventory, and data requirements.

**How to invoke manually**:

```
Use the sap-architect agent to design a test plan for the purchase order creation flow
```

## test-generator

**When it triggers**: Dispatched by `/praman-generate` for each scenario in the plan.

**What it reads before starting**:
- `skills/cli-syntax/SKILL.md` — Rule 0 and CLI syntax
- `skills/verification/SKILL.md` — 7 mandatory rules
- `skills/ui5-controls/SKILL.md` — Selector syntax and proxy methods
- The test plan from `specs/{app}.plan.md`
- Existing `.spec.ts` files for project conventions

**What it does**:
1. Creates the test file with gold-standard header (TSDoc + IDS constants)
2. Structures the test with `test.step()` blocks matching plan steps
3. Uses only Praman fixtures for UI5 interactions
4. Applies the complete input sequence (fill + fireChange + waitForUI5)
5. Adds `searchOpenDialogs: true` for all dialog interactions
6. Implements value help polling loops (never `waitForTimeout`)
7. **Runs the mandatory quality gate** (Step 6):
   - Reads back the written file
   - Greps for all 19 forbidden patterns
   - Checks 7-rule compliance mechanically
   - Auto-fixes violations (max 3 iterations)
   - Appends compliance annotation

**What it produces**: A `.spec.ts` file at `tests/e2e/{app}/{scenario}.spec.ts` that passes all quality checks.

**How to invoke manually**:

```
Use the test-generator agent to create a test for the purchase order creation scenario
```

## test-healer

**When it triggers**: Dispatched by `/praman-heal` when tests fail.

**What it reads before starting**:
- `skills/cli-syntax/SKILL.md` — Rule 0 and CLI syntax
- `skills/verification/SKILL.md` — 7 mandatory rules
- The failing test files and their error output

**What it does**:
1. Runs the failing tests and captures diagnostics
2. Classifies each failure (selector stale, timing, OData error, auth expired, V2/V4 mismatch, etc.)
3. Performs root cause analysis using SAP diagnostic scripts
4. Assigns confidence scores (0-100) to each proposed fix
5. Auto-applies fixes with confidence >= 80
6. Presents medium/low confidence fixes for user review
7. Re-runs tests to verify (max 3 iterations)
8. Runs final compliance sweep (7 rules + 19 forbidden patterns)

**Confidence scoring**:

| Category | Typical Confidence | Example Fix |
|----------|-------------------|-------------|
| Dialog context missing | 95 | Add `searchOpenDialogs: true` |
| Import error | 95 | Change to `'playwright-praman'` |
| Auth expired | 90-95 | Regenerate auth state |
| Selector stale | 85-95 | Update control ID or use property selector |
| Value help timing | 85-90 | Add polling loop |
| Timing race | 80-90 | Add `waitForUI5()` |
| V2/V4 mismatch | 70-85 | Switch Smart→MDC selectors |
| OData error | 60-75 | May need backend investigation |

**What it produces**: Fixed test files with a healing report.

**How to invoke manually**:

```
Use the test-healer agent to fix the failing purchase order tests
```

## code-reviewer

**When it triggers**: Dispatched by `/praman-generate` after each test file passes the automated quality gate.

**What it reads before starting**:
- The generated test file
- The test plan (if available)
- `skills/verification/SKILL.md`

**What it does**:
1. **Plan alignment** — Compares test steps to planned steps, checks assertion coverage
2. **7-rule audit** — Grep-based scan for all rule violations
3. **Quality assessment** — Selector stability, timing robustness, data resilience, structure
4. **Forbidden patterns scan** — All 19 patterns checked
5. **V2/V4 compliance** — Verifies correct control type usage

**What it produces**: A structured review report with:
- Compliance score (X/7 rules passing)
- Critical issues (must fix) with line numbers and fixes
- Warnings (should fix) with suggestions
- Info (nice to have)
- False positives excluded with reasoning

**How to invoke manually**:

```
Use the code-reviewer agent to audit the generated purchase order tests
```

## Agent Tools

Each agent has access to specific tools:

| Agent | Tools |
|-------|-------|
| sap-explorer | Glob, Grep, Read, Bash, TodoWrite, WebFetch |
| sap-architect | Glob, Grep, Read, Write, TodoWrite |
| test-generator | Glob, Grep, Read, Write, Edit, TodoWrite, Bash |
| test-healer | Glob, Grep, Read, Write, Edit, Bash, TodoWrite |
| code-reviewer | Glob, Grep, Read, TodoWrite |

Note: Only `test-generator` and `test-healer` have the `Edit` tool — they're the only agents that modify test files.
