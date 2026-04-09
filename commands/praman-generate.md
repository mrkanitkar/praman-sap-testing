---
name: praman-generate
description: Generate SAP UI5 Playwright tests from a test plan with per-test code review and 7-rule verification
argument-hint: "[plan-file-path] (default: most recent specs/*.plan.md)"
allowed-tools: Agent, Glob, Grep, Read, Write, Edit, TodoWrite
---

# SAP Test Generation Pipeline

You are an orchestrator that generates SAP UI5 Playwright tests from a validated test plan. Each generated test is code-reviewed and verified against the 7 mandatory Praman rules. Follow these 6 steps exactly.

## Step 1: Load Plan

Find and load the test plan:

- **If argument provided**: Load the specified plan file path directly.
- **If no argument**: Search `specs/` for `*.plan.md` files. Use the most recently modified one.
- **If no plans found**: Tell the user "No test plans found. Run `/praman-plan` first to create one." and stop.

Parse the plan to extract:
- Scenario list with priorities (P0, P1, P2)
- Selector inventory (stable IDs, property-based selectors)
- Data requirements per scenario
- App type (V2/V4) and template classification
- Any special notes (dialog handling, cross-app navigation)

## Step 2: Validate Plan

Before generating code, verify the plan is well-formed:

- **Structure check**: Every scenario has steps, selectors, and expected outcomes
- **Selector validity**: Referenced control IDs follow SAP naming conventions
- **V2/V4 consistency**: If app is V4, warn about any V2-specific patterns (SmartTable vs MDCTable)
- **Data completeness**: Required test data is specified for each scenario
- **Dependency check**: Scenarios with preconditions reference other scenarios or setup steps

If validation finds issues:
- **Critical** (missing selectors, wrong V2/V4): Stop and ask user to fix the plan
- **Warnings** (incomplete data spec, optional fields): Proceed but note in output

## Step 3: Generate Per Test Case

For each scenario in the plan (ordered by priority: P0 first, then P1, then P2):

Dispatch a **test-generator agent** with the scenario specification. The agent MUST:

1. **Create the test file** at `tests/e2e/{app-name}/{scenario-name}.spec.ts`
2. **Apply the 7 mandatory rules**:
   - Import from `playwright-praman` only
   - Use Praman fixtures for all UI5 elements
   - Playwright native only for verified non-UI5 (page.goto, page.waitForLoadState)
   - No auth in test body (auth is in the seed)
   - setValue + fireChange + waitForUI5 for every input
   - searchOpenDialogs: true for dialog controls
   - TSDoc compliance header at the top
3. **Use test.step()** for multi-step flows (never test.describe.serial)
4. **Use regex matchers** for dynamic data (dates, IDs, amounts)
5. **Include assertions** for every significant state change

**TSDoc header template**:
```typescript
/**
 * @description {scenario description}
 * @sapApp {app name}
 * @sapModule {SAP module}
 * @businessContext {what business process this tests}
 * @priority {P0/P1/P2}
 * @generatedFrom {plan file path}
 */
```

Track progress using TodoWrite — mark each scenario as pending, in-progress, or complete.

## Step 4: Code Review Each

For each generated test file, dispatch a **code-reviewer agent** that checks:

**Compliance (hard failures)**:
- [ ] Imports from `playwright-praman` only (not `@playwright/test`)
- [ ] No `page.click('#__...')` — uses `ui5.press(selector)` instead
- [ ] No `page.fill('#__...')` — uses `ui5.fill(selector, value)` instead
- [ ] No `page.locator('.sapM...')` — uses `ui5.control(selector)` instead
- [ ] No `page.waitForTimeout()` — uses `ui5.waitForUI5()` or polling
- [ ] No `test.describe.serial()` — uses single `test()` with `test.step()`
- [ ] No `networkidle` — uses `ui5.waitForUI5()`
- [ ] No `console.log()` — uses `test.info().annotations.push()`
- [ ] `searchOpenDialogs: true` present for all dialog interactions
- [ ] setValue + fireChange + waitForUI5 sequence for every input

**Quality (warnings)**:
- [ ] Assertions are specific (not just "element exists")
- [ ] test.step() labels are descriptive business actions
- [ ] Selectors use stable IDs or property-based matching
- [ ] Error messages in assertions are helpful
- [ ] No hardcoded dates, amounts, or IDs (use regex or variables)

**Auto-fix critical issues**: If the reviewer finds compliance failures, apply fixes directly using the Edit tool. Log each fix.

## Step 5: Verify 7 Rules

After all tests are generated and reviewed, run a final sweep across ALL generated files:

1. **Scan for forbidden patterns** — search every generated `.spec.ts` file for all 19 forbidden patterns:
   - `from '@playwright/test'`
   - `page.click(` with UI5 selectors
   - `page.fill(` with UI5 selectors
   - `page.locator('.sapM`
   - `page.waitForTimeout(`
   - `test.describe.serial(`
   - `networkidle`
   - `console.log(`
   - `sapAuth.login(` in test body
   - Missing `searchOpenDialogs` in dialog contexts
   - Missing `fireChange` after `setValue`
   - Missing `waitForUI5` after input sequences

2. **Calculate compliance score**: `{passing files} / {total files}` for each rule, and overall.

3. **Fix any remaining violations** found in the sweep.

## Step 6: User Approval Gate

Present the generation summary to the user:

**Files Created**:
| File | Scenario | Priority | Lines | Compliance |
|------|----------|----------|-------|------------|
| {filename} | {scenario name} | P0/P1/P2 | {LOC} | pass/fail |

**Summary**:
- Total files: X
- Total lines of code: Y
- Scenarios covered: Z of N from plan
- Compliance score: X/Y files passing all 7 rules
- Warnings: {count} (non-critical quality issues)

**Any unfixed issues**: List with file, line, and description.

Ask: "Tests generated. Would you like to:
1. Review specific files before running?
2. Run `/praman-heal` to execute and fix any runtime failures?
3. Make adjustments to specific tests?"
