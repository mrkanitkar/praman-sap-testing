# 19 Forbidden Patterns

These patterns are scanned by the quality gate after every test generation. A single match in any generated `.spec.ts` file is a blocking violation. The quality gate auto-fixes most violations, but understanding them helps avoid wasted iterations.

## Complete Pattern Table

| # | Pattern | Category | Why Forbidden | Correct Alternative |
|---|---------|----------|---------------|---------------------|
| 1 | `import ... from '@playwright/test'` | Import | No Praman fixtures available | `import { test, expect } from 'playwright-praman'` |
| 2 | `page.click(` | Selector | Bypasses UI5 event system | `await ui5.press({ id: IDS.xxx })` |
| 3 | `page.fill(` | Selector | Bypasses UI5 data binding | `await ui5.fill({ id: IDS.xxx }, value)` |
| 4 | `page.type(` | Selector | Same as page.fill | `await ui5.fill({ id: IDS.xxx }, value)` |
| 5 | `page.locator(` with `__` | Selector | Generated IDs are unstable | Use `controlType` + `properties` selector |
| 6 | `page.waitForTimeout(` | Timing | Fixed waits are flaky | `await ui5.waitForUI5()` or polling loop |
| 7 | `page.waitForSelector(` | Timing | Non-UI5 wait pattern | `await ui5.waitForUI5()` |
| 8 | `sapAuth.login(` | Auth | Auth belongs in seed only | Remove — auth handled by setup project |
| 9 | `test.describe.serial` | Structure | Doesn't share page context | Single `test()` with `test.step()` blocks |
| 10 | `page.$(` | Selector | Direct DOM query | `await ui5.control({ id: ... })` |
| 11 | `page.evaluate(...getElementById` | Selector | DOM bypass for UI5 control | `await ui5.control({ id: ... })` |
| 12 | `page.keyboard.` | Input | Direct keyboard events | `await ui5.press()` or `await ui5.fill()` |
| 13 | `page.mouse.` | Input | Direct mouse events | `await ui5.press()` |
| 14 | `setTimeout` | Timing | JS timeout in test code | Polling loop with `waitForUI5()` |
| 15 | `.getControl()` without `searchOpenDialogs` | Dialog | Missing dialog context | Add `searchOpenDialogs: true` to selector |
| 16 | `require(` | Import | CommonJS in ESM project | Use ESM `import` statement |
| 17 | `console.log` | Output | Debug output in test code | `test.info().annotations.push()` |
| 18 | `: any` | Typing | Loose TypeScript typing | Use proper type annotation |
| 19 | `ui5.fill(` without nearby `waitForUI5` | Timing | Missing wait after input | Add `await ui5.waitForUI5()` after fill |

## Patterns by Category

### Selector Patterns (5 patterns)

These patterns use Playwright's DOM-level APIs instead of Praman's UI5-aware fixtures.

```typescript
// FORBIDDEN — patterns 2, 3, 4, 10, 11
await page.click('#application--createButton');
await page.fill('#__input0', 'value');
await page.type('#field', 'text');
const el = await page.$('#control');
await page.evaluate(() => document.getElementById('ctrl'));

// CORRECT — Praman fixtures
await ui5.press({ id: 'application--createButton' });
await ui5.fill({ id: 'application--supplierInput' }, 'value');
const ctrl = await ui5.control({ id: 'application--myControl' });
```

### Timing Patterns (3 patterns)

These patterns use fixed delays instead of UI5-aware waits.

```typescript
// FORBIDDEN — patterns 6, 7, 14
await page.waitForTimeout(5000);
await page.waitForSelector('#loaded');
setTimeout(() => resolve(), 3000);

// CORRECT — UI5-aware waiting
await ui5.waitForUI5();

// CORRECT — polling loop for async data
let loaded = false;
for (let i = 0; i < 10; i++) {
  try {
    const table = await ui5.control({ controlType: 'sap.m.Table', searchOpenDialogs: true });
    const ctx = await table.getContextByIndex(0);
    if (ctx) { loaded = true; break; }
  } catch {
    await ui5.waitForUI5();
  }
}
```

### Input Patterns (2 patterns)

These patterns bypass the UI5 event system for keyboard/mouse input.

```typescript
// FORBIDDEN — patterns 12, 13
await page.keyboard.press('Enter');
await page.mouse.click(100, 200);

// CORRECT — UI5-aware input
await ui5.press({ controlType: 'sap.m.Button', properties: { text: 'Submit' } });
```

### Import/Structure Patterns (3 patterns)

```typescript
// FORBIDDEN — patterns 1, 9, 16
import { test } from '@playwright/test';
const { something } = require('module');
test.describe.serial('tests', () => { ... });

// CORRECT
import { test, expect } from 'playwright-praman';
import { something } from 'module';
test('scenario', async ({ ui5 }) => {
  await test.step('step 1', async () => { ... });
  await test.step('step 2', async () => { ... });
});
```

### Auth Pattern (1 pattern)

```typescript
// FORBIDDEN — pattern 8
test('my test', async ({ sapAuth, page }) => {
  await sapAuth.login(page);  // NEVER in test body
});

// CORRECT — auth in setup project, not in test
test('my test', async ({ ui5 }) => {
  // storageState from setup project provides auth
});
```

### Dialog Pattern (1 pattern)

```typescript
// FORBIDDEN — pattern 15
await ui5.control({ id: 'dialogField' }).getValue();

// CORRECT — searchOpenDialogs for dialog controls
await ui5.control({ id: 'dialogField', searchOpenDialogs: true }).getValue();
```

### Output/Typing Patterns (2 patterns)

```typescript
// FORBIDDEN — patterns 17, 18
console.log('debug:', value);
const result: any = await ui5.control({ id: 'field' });

// CORRECT
test.info().annotations.push({ type: 'debug', description: `value: ${value}` });
const result = await ui5.control({ id: 'field' });
```

### Input Sequence Pattern (1 pattern)

```typescript
// FORBIDDEN — pattern 19 (fill without waitForUI5)
await ui5.fill({ id: 'supplierInput' }, 'ACME');
await ui5.press({ id: 'saveButton' });  // OData model may not have updated!

// CORRECT — complete input sequence
await ui5.fill({ id: 'supplierInput' }, 'ACME');
await ui5.control({ id: 'supplierInput' }).fireChange();
await ui5.waitForUI5();
await ui5.press({ id: 'saveButton' });
```

## How the Quality Gate Uses These Patterns

After every test file is generated, the quality gate runs grep for each pattern:

```bash
grep -n "from '@playwright/test'" tests/e2e/my-test.spec.ts
grep -n "page\.click(" tests/e2e/my-test.spec.ts
grep -n "page\.fill(" tests/e2e/my-test.spec.ts
# ... all 19 patterns
```

Any match triggers the auto-fix loop (max 3 iterations). See [Quality Gate](quality-gate.md) for details.
