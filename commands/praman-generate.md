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

## Step 4: Per-File Quality Gate (MANDATORY — Run After EACH File)

**CRITICAL**: This is the most important step. The test-generator agent has its own internal quality gate (Step 6 in its prompt), but you MUST also verify from the orchestrator level. Do NOT skip this step.

For each generated test file, run this automated verification:

### 4a: Read Back and Grep Scan

Read the written file and scan for ALL 19 forbidden patterns using Grep:

```bash
# Run these greps on each generated file — ANY match is a violation
grep -n "from '@playwright/test'" {file}
grep -n "from \"@playwright/test\"" {file}
grep -n "page\.click(" {file}
grep -n "page\.fill(" {file}
grep -n "page\.type(" {file}
grep -n "page\.waitForTimeout(" {file}
grep -n "page\.waitForSelector(" {file}
grep -n "page\.\$(" {file}
grep -n "sapAuth\.login(" {file}
grep -n "test\.describe\.serial" {file}
grep -n "page\.keyboard\." {file}
grep -n "page\.mouse\." {file}
grep -n "setTimeout" {file}
grep -n "console\.log" {file}
grep -n "require(" {file}
```

### 4b: Verify Praman Fixture Usage

Count fixture vs non-fixture UI interactions:

```bash
# MUST have these (Praman fixtures):
grep -c "ui5\.\(press\|fill\|control\|select\|table\|waitForUI5\)" {file}

# MUST NOT have these for UI5 elements:
grep -c "page\.\(click\|fill\|type\|locator\)" {file}
```

If the Praman fixture count is 0 or the `page.*` count exceeds the `ui5.*` count, the file is NOT in gold format. Auto-fix or regenerate.

### 4c: Verify Structural Compliance

Check these rules mechanically:

1. **Import**: `grep "from 'playwright-praman'" {file}` — MUST match exactly once
2. **No auth in body**: `grep "sapAuth.login" {file}` — MUST NOT match
3. **Input sequence**: For every `ui5.fill(`, verify `fireChange` and `waitForUI5` appear within 5 lines below
4. **Dialog context**: After any VH trigger or dialog open, all subsequent interactions MUST have `searchOpenDialogs: true`
5. **TSDoc header**: First line must be `/**` with `@description` tag

### 4d: Auto-Fix Loop (Max 3 Iterations)

If ANY violations are found:

1. **Fix each violation** using the Edit tool:
   - `page.click('#id')` → `ui5.press({ id: 'id' })`
   - `page.fill('#id', val)` → `ui5.fill({ id: 'id' }, val)` + `fireChange()` + `waitForUI5()`
   - `from '@playwright/test'` → `from 'playwright-praman'`
   - `page.waitForTimeout(N)` → `await ui5.waitForUI5()`
   - Missing `searchOpenDialogs` → add `searchOpenDialogs: true` to selector
   - Missing `waitForUI5` after fill → add `await ui5.waitForUI5()` on next line
2. **Re-read the file** after fixes
3. **Re-run the grep scan** (back to 4a)
4. **Maximum 3 iterations** — if still failing, flag to user with exact violations

### 4e: Dispatch Code-Reviewer Agent

After the automated scan passes, dispatch a **code-reviewer agent** for semantic review:

**Compliance (hard failures)**:

- [ ] All UI5 interactions use Praman fixtures
- [ ] `searchOpenDialogs: true` present for all dialog interactions
- [ ] setValue + fireChange + waitForUI5 sequence for every input
- [ ] No hardcoded generated IDs (`__button0`, `__input3`)

**Quality (warnings)**:

- [ ] Assertions are specific (not just "element exists")
- [ ] test.step() labels are descriptive business actions
- [ ] Selectors use stable IDs or property-based matching
- [ ] Error messages in assertions are helpful
- [ ] No hardcoded dates, amounts, or IDs (use regex or variables)

**Auto-fix critical issues**: If the reviewer finds compliance failures, apply fixes directly using the Edit tool. Log each fix.

## Step 5: Final Sweep Across All Files

After ALL tests are generated and pass individual quality gates, run a final cross-file sweep:

1. **Batch forbidden pattern scan** — search every generated `.spec.ts` file:

   ```bash
   grep -rn "from '@playwright/test'" tests/e2e/
   grep -rn "page\.click\|page\.fill\|page\.type\|page\.waitForTimeout" tests/e2e/
   grep -rn "sapAuth\.login\|console\.log\|test\.describe\.serial" tests/e2e/
   ```

2. **Calculate compliance score**: `{passing files} / {total files}` for each rule, and overall.

3. **Fix any remaining violations** found in the sweep. A single violation in any file means that file failed its quality gate and must be re-processed through Step 4.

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
