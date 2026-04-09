# Quality Gate

Every generated test file passes through a mandatory quality gate before being presented to the user. The quality gate runs automatically — you don't need to invoke it. This document explains how it works so you can understand the compliance reports.

## How It Works

The quality gate runs in two places:

1. **Per-file gate** (inside `test-generator` agent, Step 6) — after each `.spec.ts` file is written
2. **Orchestrator gate** (inside `/praman-generate` command, Step 4) — verifies from the orchestrator level

Both gates run the same checks. The redundancy is intentional — it catches violations that slip through either layer.

## Gate Sequence

```
Write .spec.ts file
       │
       ▼
Step 1: Read back the written file (not from memory)
       │
       ▼
Step 2: Grep scan for 19 forbidden patterns
       │
       ├── Violations found? → Auto-fix → Re-read → Re-scan (max 3 iterations)
       │
       ▼
Step 3: 7-rule compliance check
       │
       ├── Violations found? → Auto-fix → Re-read → Re-check (max 3 iterations)
       │
       ▼
Step 4: Count fixture usage (ui5.* must dominate page.*)
       │
       ├── page.* count > ui5.* count? → Auto-fix or regenerate
       │
       ▼
Step 5: Code-reviewer agent (semantic review)
       │
       ▼
Step 6: Append compliance annotation
       │
       ▼
Present to user ✓
```

## Step 1: Read Back

The agent re-reads the file it just wrote using the Read tool. This is critical — the agent must verify the actual file on disk, not its memory of what it generated (which may have formatting differences or truncation).

## Step 2: Forbidden Pattern Scan

The gate greps for all 19 forbidden patterns:

```bash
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

Any match is a violation that triggers auto-fix.

## Step 3: 7-Rule Compliance Check

Each rule is checked mechanically:

| Rule | Check Method | Pass Condition |
|------|-------------|----------------|
| 1. Import | `grep 'from.*playwright-praman' {file}` | Matches exactly once |
| 2. Fixtures | Count `ui5.press\|ui5.fill\|ui5.control\|ui5.select\|ui5.table` | > 0 |
| 3. Non-UI5 | Every `page.click()` has a comment above it | Comment explains why |
| 4. Auth | `grep 'sapAuth.login' {file}` | No matches |
| 5. Input sequence | Every `ui5.fill()` followed by `fireChange()` + `waitForUI5()` within 5 lines | All sequences complete |
| 6. Dialogs | After any VH/dialog open, interactions have `searchOpenDialogs: true` | All dialog controls flagged |
| 7. TSDoc | File starts with `/**` containing `@description` | Header present |

## Step 4: Auto-Fix Loop

When violations are found, the gate applies fixes automatically:

| Pattern | Auto-Fix Applied |
|---------|-----------------|
| `page.click('#id')` | → `ui5.press({ id: 'id' })` |
| `page.fill('#id', val)` | → `ui5.fill({ id: 'id' }, val)` + `fireChange()` + `waitForUI5()` |
| `from '@playwright/test'` | → `from 'playwright-praman'` |
| `page.waitForTimeout(N)` | → `await ui5.waitForUI5()` |
| Missing `searchOpenDialogs` | → Add `searchOpenDialogs: true` to selector |
| Missing `waitForUI5` after fill | → Add `await ui5.waitForUI5()` on next line |

After applying fixes:
1. Re-read the file
2. Re-run the grep scan
3. Maximum 3 iterations

If violations persist after 3 iterations, the remaining issues are flagged to the user with exact file, line number, and description.

## Step 5: Code-Reviewer Agent

After the automated scan passes, a `code-reviewer` agent performs semantic review:

**Compliance checks (hard failures)**:
- All UI5 interactions use Praman fixtures
- `searchOpenDialogs: true` for all dialog interactions
- setValue + fireChange + waitForUI5 sequence for every input
- No hardcoded generated IDs (`__button0`, `__input3`)

**Quality checks (warnings)**:
- Assertions are specific (not just "element exists")
- `test.step()` labels are descriptive business actions
- Selectors use stable IDs or property-based matching
- No hardcoded dates, amounts, or IDs (use regex or variables)

## Step 6: Compliance Annotation

After passing all checks, the gate appends an annotation to the test:

```typescript
test.info().annotations.push({
  type: 'praman-compliance',
  description: 'Quality gate: 7/7 rules pass, 0/19 forbidden patterns, auto-fix iterations: 1'
});
```

## Final Cross-File Sweep

After ALL files pass individual gates, `/praman-generate` runs a final batch scan:

```bash
grep -rn "from '@playwright/test'" tests/e2e/
grep -rn "page\.click\|page\.fill\|page\.type\|page\.waitForTimeout" tests/e2e/
grep -rn "sapAuth\.login\|console\.log\|test\.describe\.serial" tests/e2e/
```

Any match in any file means that file failed its quality gate and must be re-processed.

## Reading the Compliance Report

After generation, you see a summary like:

```
Files Created:
| File | Scenario | Priority | Lines | Compliance |
|------|----------|----------|-------|------------|
| create-po.spec.ts | Create PO | P0 | 142 | PASS |
| edit-po.spec.ts | Edit PO | P1 | 98 | PASS |
| delete-po.spec.ts | Delete PO | P2 | 67 | PASS |

Summary:
- Total files: 3
- Compliance score: 3/3 files passing all 7 rules
- Forbidden patterns: 0 found
- Auto-fix iterations: 1 (create-po), 0 (edit-po), 0 (delete-po)
- Warnings: 2 (non-critical quality issues)
```

**PASS** means: 7/7 rules, 0/19 forbidden patterns, code-reviewer approved.

**FAIL** means: specific violations listed with file, line, and description. These must be resolved before running tests.
