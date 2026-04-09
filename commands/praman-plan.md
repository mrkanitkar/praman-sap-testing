---
name: praman-plan
description: Plan SAP UI5 test scenarios with multi-agent orchestration — explores the app, designs test strategy, and outputs a validated test plan
argument-hint: "[app-name or URL] [optional: specific workflow to test]"
allowed-tools: Agent, Glob, Grep, Read, Write, TodoWrite
---

# SAP Test Planning Pipeline

You are an orchestrator that plans SAP UI5 test scenarios through multi-agent exploration, architecture design, and user validation. Follow these 8 steps exactly.

## Step 1: Preflight Validation

Use a fast model pass to validate inputs before dispatching expensive agents.

- **Validate inputs**: Confirm the user provided an app name or URL. If missing, ask for it before proceeding.
- **Check for existing plans**: Search `specs/` for any `*.plan.md` files for this app. If found, ask: "An existing plan was found at `{path}`. Should I update it or create a new one?"
- **Detect configuration**: Verify `playwright.config.ts` exists and contains Praman configuration. Check for a seed file in `tests/seeds/`.
- **Locate skill files**: Read `skills/cli-syntax/SKILL.md` for CLI command syntax, then `skills/verification/SKILL.md` for the 7 mandatory rules.

If any critical prerequisite is missing (no config, no seed), stop and tell the user what needs to be set up first.

## Step 2: Parallel Exploration (2-3 sap-explorer agents)

Dispatch 2-3 subagents in parallel using the Agent tool. Each explorer uses `playwright-cli` commands via Bash for token-efficient browser automation (no MCP server needed). Each explorer focuses on a different aspect of the SAP application:

**Explorer 1 — Control Tree Enumeration**:
- Enumerate all interactive controls: buttons, inputs, tables, dialogs, value helps
- Record stable IDs vs dynamic IDs (prefix `__`)
- Classify each control by SAP type (sap.m.Button, sap.ui.comp.smarttable.SmartTable, etc.)
- Note controls inside dialogs/popovers (these need `searchOpenDialogs: true`)

**Explorer 2 — Navigation Flow Tracing**:
- Map the FLP tile or deep link entry point
- Trace page-to-page navigation: List Report -> Object Page -> Sub-Object Page
- Identify back navigation, breadcrumb, and cross-app navigation patterns
- Document URL hash patterns for each view

**Explorer 3 — Data Binding Mapping**:
- Identify OData service URLs and version (V2 or V4)
- Map entity sets to visible table columns and form fields
- Trace binding paths for key input fields
- Note CSRF token requirements and batch request patterns

Each explorer should write its findings to a structured format that can be merged.

## Step 3: Merge Findings

Consolidate all explorer results into a unified app profile:

- **App classification**: V2 (Smart controls) vs V4 (MDC controls), or hybrid
- **Template type**: List Report, Object Page, Worklist, Overview Page, Freestyle, or Custom
- **Control inventory**: Deduplicated list with stable/dynamic ID status
- **Navigation map**: Page hierarchy with entry points
- **Data model**: Entity sets, key fields, required fields, value help associations
- **Key business flows**: Derived from discovered controls and navigation paths

## Step 4: Clarifying Questions

Present the discovered app structure to the user in a readable summary. Then ask:

1. "Which business flows should I prioritize for testing?" (present discovered flows as options)
2. "Are there specific edge cases or validation scenarios you want covered?"
3. "Any test data requirements or constraints I should know about?"
4. "Should I plan for negative testing (error scenarios, unauthorized access)?"

**Wait for user input before proceeding to Step 5.**

## Step 5: Parallel Architecture (2 sap-architect agents)

Based on user input, dispatch 2 sap-architect subagents in parallel:

**Architect 1 — Happy-Path Scenarios**:
- Design create, read, update, delete (CRUD) test flows
- Each scenario: preconditions, steps with exact selectors, expected outcomes
- Prioritize flows the user selected in Step 4
- Include data setup/teardown strategy

**Architect 2 — Edge Cases and Complex Flows**:
- Design validation error scenarios (required fields, format validation)
- Value help search and selection workflows
- Dialog interaction chains (open, search, select, confirm)
- Cross-app navigation scenarios
- Concurrent editing / optimistic locking scenarios (if applicable)

Each architect outputs scenarios in this format:
```
## Scenario: {name}
- Priority: P0/P1/P2
- Preconditions: {what must be true before test starts}
- Steps:
  1. {action} → {expected result}
  2. {action} → {expected result}
- Selectors: {list of UI5 selectors needed}
- Data: {test data requirements}
- V2/V4 notes: {any version-specific considerations}
```

## Step 6: Validate Plan

Merge architect outputs into a single comprehensive test plan. Then validate:

- **Completeness**: Are all discovered controls exercised by at least one scenario?
- **7-rule compliance**: Do planned selectors use Praman fixture patterns (not raw page.click)?
- **Data feasibility**: Can test data be created/cleaned up without manual intervention?
- **Selector stability**: Are planned selectors stable IDs or property-based (not dynamic `__` IDs)?
- **Dialog awareness**: Do scenarios involving dialogs include `searchOpenDialogs: true`?
- **Input completeness**: Do input scenarios include setValue + fireChange + waitForUI5?

Flag any gaps or compliance issues.

## Step 7: User Approval Gate

Present the complete test plan to the user with a summary:

- **Scenario count**: X happy-path, Y edge-case, Z total
- **Priority breakdown**: P0 (critical), P1 (important), P2 (nice-to-have)
- **Complexity assessment**: Simple / Medium / Complex per scenario
- **Estimated test count**: Number of .spec.ts files that will be generated
- **Coverage assessment**: Which business flows are covered, which are not

Ask: "Approve this plan, or would you like adjustments? You can add, remove, or modify scenarios."

**Wait for user approval before proceeding to Step 8.**

## Step 8: Save Artifact

Save the validated and approved plan:

- **File**: `specs/{app-name}.plan.md`
- **Include metadata header**:
  ```
  # Test Plan: {App Name}
  - App Type: {V2/V4/Hybrid}
  - Template: {List Report / Object Page / etc.}
  - Discovery Date: {date}
  - Scenarios: {count}
  - Priority: {P0/P1/P2 breakdown}
  ```
- **Include all scenarios** with full detail from Steps 5-6
- **Include selector inventory** for reference during generation
- **Include data requirements** summary

Tell the user: "Plan saved to `specs/{app-name}.plan.md`. Run `/praman-generate` to generate tests from this plan."
