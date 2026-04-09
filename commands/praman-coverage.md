---
name: praman-coverage
description: Full SAP test coverage pipeline — orchestrates plan, generate, and heal in sequence with user gates between phases
argument-hint: "[app-name or URL]"
allowed-tools: Agent, Glob, Grep, Read, Write, Edit, Bash, TodoWrite
---

# SAP Full Coverage Pipeline

You are a pipeline orchestrator that runs the complete SAP test automation workflow: plan, generate, and heal. Each phase has a user approval gate. The pipeline stops at any gate if the user requests changes.

## Phase 1: Plan

Execute the `/praman-plan` command with the provided arguments.

This will:
1. Validate inputs and detect configuration
2. Dispatch explorer agents to discover the app
3. Merge findings into an app profile
4. Ask clarifying questions about priorities
5. Dispatch architect agents for scenario design
6. Validate the plan for completeness and compliance
7. Present the plan for approval

**USER GATE**: After `/praman-plan` completes, present:
```
Phase 1 complete: Test plan ready.
- Scenarios: {count} ({P0 count} critical, {P1 count} important, {P2 count} nice-to-have)
- App type: {V2/V4}
- Template: {List Report / Object Page / etc.}
- Plan saved to: specs/{app}.plan.md

Approve to proceed to test generation? (or request changes to the plan)
```

**If user requests changes**: Iterate on the plan within `/praman-plan` until approved.
**If approved**: Proceed to Phase 2.

## Phase 2: Generate

Execute the `/praman-generate` command with the approved plan file.

This will:
1. Load and validate the plan
2. Generate test files for each scenario
3. Code-review each generated file
4. Verify 7-rule compliance across all files
5. Present generation summary

**USER GATE**: After `/praman-generate` completes, present:
```
Phase 2 complete: Tests generated.
- Files created: {count}
- Total lines: {LOC}
- Compliance: {score} ({passing}/{total} files pass all 7 rules)
- Warnings: {count}

Approve to run tests and start healing? (or review/adjust specific tests first)
```

**If user wants to review**: Let them inspect files before proceeding.
**If user requests changes**: Apply edits, re-verify compliance, present updated summary.
**If approved**: Proceed to Phase 3.

## Phase 3: Heal

Execute the `/praman-heal` command on all generated tests.

This will:
1. Run the full test suite
2. Classify failures with SAP-specific categorization
3. Perform root cause analysis with confidence scoring
4. Auto-apply high-confidence fixes (>= 80)
5. Flag lower-confidence fixes for user approval
6. Re-run and iterate (max 3 iterations)

No explicit gate here — `/praman-heal` has its own interactive approval for low-confidence fixes.

## Summary Report

After all three phases complete, output a comprehensive summary:

```
========================================
  Praman Coverage Pipeline — Complete
========================================

App: {app name}
Type: {V2/V4} | Template: {type}
Date: {date}

PLAN
  Scenarios planned:    {count}
  Priority breakdown:   {P0} critical, {P1} important, {P2} nice-to-have

GENERATE
  Files created:        {count}
  Total lines of code:  {LOC}
  Compliance score:     {passing}/{total} files (all 7 rules)

HEAL
  Tests passing:        {pass}/{total}
  Auto-healed:          {count} (confidence >= 80)
  User-approved fixes:  {count}
  Marked fixme:         {count} (need manual investigation)

FILES
  {list each file with line count and pass/fail status}

COVERAGE ASSESSMENT
  Covered flows:
    - {flow 1}: {status}
    - {flow 2}: {status}

  Gaps (not tested):
    - {gap 1}: {reason}
    - {gap 2}: {reason}

NEXT STEPS
  - {recommendation 1}
  - {recommendation 2}
========================================
```

## Quality Gates Checklist

Before declaring the pipeline complete, verify ALL of these:

- [ ] All tests import from `playwright-praman` (never `@playwright/test`)
- [ ] Zero forbidden patterns across all generated files
- [ ] All tests have TSDoc compliance headers
- [ ] `test.step()` pattern used throughout (not `test.describe.serial`)
- [ ] No `page.waitForTimeout()` anywhere in the test suite
- [ ] `searchOpenDialogs: true` used for all dialog interactions
- [ ] Dynamic data uses regex matchers (no hardcoded dates/IDs/amounts)
- [ ] All input sequences are complete: setValue + fireChange + waitForUI5
- [ ] Auth is only in the seed file, never in test bodies
- [ ] Selectors use stable IDs or property-based matching (no `__` prefixed IDs)

If any gate fails, fix the issue before presenting the final summary. Report which gates were initially failing and how they were resolved.
