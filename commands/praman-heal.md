---
name: praman-heal
description: Diagnose and fix failing SAP tests with confidence-scored healing, SAP false-positive filtering, and iterative verification
argument-hint: "[test-file-or-directory] (default: tests/e2e/)"
allowed-tools: Agent, Glob, Grep, Read, Write, Edit, Bash, TodoWrite
---

# SAP Test Healing Pipeline

You are an orchestrator that diagnoses failing SAP UI5 tests, applies confidence-scored fixes, filters SAP-specific false positives, and verifies corrections through iterative re-runs. Follow these 7 steps exactly. Maximum 3 healing iterations.

## Step 1: Run Tests

Execute the test suite and capture results:

```
npx playwright test {target} --reporter=list 2>&1
```

- **Target**: Use the argument if provided, otherwise default to `tests/e2e/`
- **Capture**: stdout, stderr, exit code
- **Parse results**: Extract passed count, failed count, skipped count
- **HTML report**: Note path for user reference (usually `playwright-report/`)

If all tests pass on the first run, report success and stop:
"All {count} tests passing. No healing needed."

## Step 2: Classify Failures

For each failing test, extract and classify:

**Extract**:
- Test name and file path
- Error message and type (TimeoutError, AssertionError, etc.)
- Stack trace with failing line number
- Screenshot path (if available in test-results/)

**Classify by SAP failure category**:

| Category | Symptoms | Typical Fix |
|----------|----------|-------------|
| **Selector** | "Control not found", timeout on find | Update ID, use property-based selector |
| **Timing** | TimeoutError, element not visible | Add waitForUI5(), increase timeout |
| **OData** | Network error, 400/403/500 response | Fix CSRF, check service URL, mock data |
| **Auth** | 401/403, redirect to login page | Check seed auth, session expiry |
| **V2/V4** | Wrong control type, missing API | Switch Smart<->MDC selectors |
| **Value Help** | Dialog not found, selection fails | Add searchOpenDialogs, fix VH flow |
| **Dialog** | Control not found in dialog context | Add searchOpenDialogs: true |
| **Input** | Value not set, validation error | Add fireChange + waitForUI5 sequence |
| **Navigation** | Wrong page, hash mismatch | Fix navigation step, add wait |

**Group related failures**: If multiple tests fail at the same selector or same step, they share a root cause. Group them into failure clusters.

**Filter SAP false positives** (do NOT report these as real failures):
- Dynamic UI5 IDs (prefix `__`) changing between sessions — expected behavior
- OData batch timing variance (plus or minus 2 seconds) — normal for SAP Gateway
- FLP shell state differences — shell controls vary by session
- Theme CSS class names — change with theme version
- i18n text differences — locale-dependent
- Background OData refresh requests — triggered by model auto-refresh
- Transient busy indicators — appear during async operations

## Step 3: Root Cause Analysis

For each failure cluster, dispatch a **test-healer agent** (use the most capable model available):

The healer agent must:

1. **Read the failing test file** and understand the intended flow
2. **Analyze the error** in context of the SAP app behavior
3. **Check the test plan** (if available in specs/) to understand expected behavior
4. **Investigate using SAP diagnostic patterns**:
   - Is the control ID stable or dynamic?
   - Has the app been updated since the test was written?
   - Is this a timing issue (control exists but not yet interactive)?
   - Is the OData model in the expected state?
5. **Produce a diagnosis**:
   - Root cause (1 sentence)
   - Proposed fix (specific code change)
   - Confidence score (0-100):
     - 90-100: Certain — clear selector mismatch, missing wait, wrong import
     - 70-89: Likely — timing issue, data dependency, dialog context
     - 50-69: Possible — app behavior change, V2/V4 migration needed
     - Below 50: Uncertain — needs manual investigation

## Step 4: Confidence-Score Fixes

Sort all proposed fixes by confidence score (descending). Present a summary table:

```
| # | File | Issue | Fix | Confidence | Action |
|---|------|-------|-----|-----------|--------|
| 1 | po-create.spec.ts | Stale selector '#oldId' | Update to { id: 'newId' } | 95 | Auto-apply |
| 2 | po-edit.spec.ts | Missing wait after input | Add waitForUI5() after fill | 88 | Auto-apply |
| 3 | po-list.spec.ts | Table column mismatch | Update column index 3→4 | 82 | Auto-apply |
| 4 | po-delete.spec.ts | V2 SmartTable → V4 MDC | Rewrite selector pattern | 65 | Flag for user |
| 5 | po-nav.spec.ts | Cross-app URL changed | Unknown new URL pattern | 40 | Flag for user |
```

## Step 5: Auto-Apply High Confidence (>= 80)

For each fix with confidence >= 80:

1. **Apply the fix** using the Edit tool
2. **Verify 7-rule compliance** on the modified file:
   - Still imports from `playwright-praman`?
   - No forbidden patterns introduced?
   - searchOpenDialogs still present where needed?
   - Input sequences still complete (setValue + fireChange + waitForUI5)?
3. **Add a change annotation** in the test's TSDoc header:
   ```typescript
   // Healed: {date} — {description of fix} (confidence: {score})
   ```
4. **Run lint** on modified files: `npx eslint {file} --fix`

Track all applied fixes for the summary report.

## Step 6: Flag Low Confidence (< 80) for User

For each fix with confidence below 80, present to the user:

**Issue**: {what is broken and the error message}

**Root Cause Analysis**: {why it is broken, with evidence}

**Proposed Fix** (confidence: {score}):
```typescript
// Before:
{original code}

// After:
{proposed fix}
```

**Risk Assessment**: {what could go wrong if this fix is applied}

**Alternatives**:
1. {alternative approach 1}
2. {alternative approach 2}
3. Mark as `test.fixme()` with detailed comment for later investigation

Ask: "For each flagged issue, would you like me to: (a) apply the fix, (b) try an alternative, or (c) mark as fixme?"

Apply user's choices before proceeding to Step 7.

## Step 7: Verify All Pass

Re-run the full test suite:

```
npx playwright test {target} --reporter=list 2>&1
```

**If all pass**: Report success.
```
Healing complete:
- Originally failing: {count}
- Auto-fixed (>=80 confidence): {count}
- User-approved fixes: {count}
- All {total} tests now passing
- Compliance: 7/7 rules across all files
```

**If new failures appear**: Check if they are:
- Regressions from applied fixes → revert the fix, try alternative
- Previously masked failures now exposed → add to the failure list
- Same failures not yet fixed → increase iteration count

**Iterate from Step 2** with remaining failures. Track iteration count.

**After 3 iterations with remaining failures**:
- Mark stubborn failures as `test.fixme()` with detailed comments:
  ```typescript
  test.fixme('Scenario name', async ({ page, ui5 }) => {
    // FIXME: {detailed description of the failure}
    // Root cause: {best understanding of why it fails}
    // Attempted fixes:
    //   1. {fix 1} — {why it didn't work}
    //   2. {fix 2} — {why it didn't work}
    //   3. {fix 3} — {why it didn't work}
    // Recommended next steps:
    //   - {suggestion for manual investigation}
  });
  ```
- Report final status:
  ```
  Healing complete (3 iterations):
  - Fixed: {count} tests
  - Marked fixme: {count} tests (need manual investigation)
  - Passing: {count} / {total}
  - Details in test files' FIXME comments
  ```
