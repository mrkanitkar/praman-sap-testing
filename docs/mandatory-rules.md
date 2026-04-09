# 7 Mandatory Rules

Every SAP test generated, healed, or reviewed by this plugin MUST comply with these 7 rules. Violations are blocking defects — the quality gate will catch them and either auto-fix or flag for manual correction.

## Rule 1: Import Source

**Rule**: Import `test` and `expect` only from `'playwright-praman'`.

**Why**: Praman fixtures (`ui5`, `sapAuth`) are only available from the Praman test runner. Importing from `@playwright/test` gives you a vanilla Playwright `test` object with no SAP capabilities.

```typescript
// WRONG — no ui5 or sapAuth fixtures available
import { test, expect } from '@playwright/test';

// CORRECT — all Praman fixtures available
import { test, expect } from 'playwright-praman';
```

**Common violation**: Copy-pasting from Playwright documentation or examples that use `@playwright/test`.

## Rule 2: Praman Fixtures for All UI5 Elements

**Rule**: Every interaction with a UI5 control MUST use Praman fixtures (`ui5.press()`, `ui5.fill()`, `ui5.control()`, `ui5.select()`, `ui5.table()`).

**Why**: Praman fixtures use the UI5 control API (press, setValue, fireChange) which triggers the proper event chain. Direct DOM clicks (`page.click`) bypass SAP's event system and cause silent data binding failures.

```typescript
// WRONG — bypasses UI5 event system
await page.click('#application--createButton');
await page.fill('#application--supplierInput', 'ACME');

// CORRECT — uses UI5 control API via Praman fixtures
await ui5.press({ id: 'application--createButton' });
await ui5.fill({ id: 'application--supplierInput' }, 'ACME');
```

**Common violation**: Using `page.click()` or `page.locator()` for SAP controls because it "seems simpler."

## Rule 3: Playwright Native Only for Non-UI5

**Rule**: Use Playwright native APIs (`page.goto`, `page.waitForLoadState`, `page.locator`) ONLY for verified non-UI5 elements (plain HTML, FLP shell chrome, iframes).

**Why**: If you use `page.click()` on a UI5 control, the quality gate flags it. Every native API usage must be justified with a comment explaining why the target is not a UI5 control.

```typescript
// CORRECT — non-UI5 element with explanation
// Non-UI5: FLP shell header is plain HTML, not a UI5 control
await page.locator('#shell-header').click();

// CORRECT — standard Playwright navigation
await page.goto('https://system.s4hana.cloud.sap/');
await page.waitForLoadState('domcontentloaded');
```

**Common violation**: Using `page.click()` on SAP buttons without checking if they are UI5 controls first.

## Rule 4: Auth Isolation

**Rule**: Authentication MUST be handled in the seed/setup file — NEVER in the test body.

**Why**: Tests should start from an authenticated state. Putting login logic in tests creates fragile dependencies, increases test duration, and exposes credentials in test code.

```typescript
// WRONG — auth in test body
test('create order', async ({ page, sapAuth }) => {
  await sapAuth.login(page);  // VIOLATION — auth belongs in seed
  await ui5.press({ id: 'createButton' });
});

// CORRECT — auth handled by seed, test starts authenticated
test('create order', async ({ page, ui5 }) => {
  // Auth already done by setup project via storageState
  await ui5.press({ id: 'createButton' });
});
```

**Common violation**: Adding `sapAuth.login()` in the test because "it wasn't working without it" — the fix is to set up the auth seed correctly, not to add login to the test.

## Rule 5: Input Sequence

**Rule**: Every input interaction MUST follow `setValue()` + `fireChange()` + `waitForUI5()`.

**Why**: UI5 input controls rely on the `change` event to trigger OData binding updates. Without `fireChange()`, the value is set in the DOM but never propagated to the OData model. Without `waitForUI5()`, subsequent actions may execute before the binding update completes.

```typescript
// WRONG — missing fireChange and waitForUI5
await ui5.fill({ id: 'supplierInput' }, 'ACME');
// Next action may fail because OData model hasn't updated

// CORRECT — complete input sequence
await ui5.fill({ id: 'supplierInput' }, 'ACME');
await ui5.control({ id: 'supplierInput' }).fireChange();
await ui5.waitForUI5();
```

**Common violation**: Calling `ui5.fill()` and immediately pressing a button. The OData model update hasn't completed, so the save action sends stale data.

## Rule 6: Dialog Context

**Rule**: Every control interaction inside a dialog, popover, or value help MUST include `searchOpenDialogs: true` in the selector.

**Why**: UI5 dialogs are rendered outside the main view's DOM tree. Without `searchOpenDialogs: true`, Praman searches only the main view and returns "Control not found" even though the control exists in the dialog.

```typescript
// WRONG — searches main view only, won't find dialog controls
await ui5.press({ id: 'dialogOkButton' });

// CORRECT — searches open dialogs
await ui5.press({ id: 'dialogOkButton', searchOpenDialogs: true });
await ui5.fill(
  { id: 'dialogSearchField', searchOpenDialogs: true },
  'search term'
);
```

**Common violation**: Forgetting `searchOpenDialogs: true` after opening a value help dialog. The first interaction in the dialog fails with "Control not found."

## Rule 7: TSDoc Compliance Header

**Rule**: Every generated test file MUST have a TSDoc header with `@description`, `@capability`, `@intent`, and `@license` tags.

**Why**: The header documents what the test covers, ties it to the capability registry, and ensures license compliance.

```typescript
/**
 * @description Create purchase order with supplier value help selection
 * @capability tests/e2e/purchase-order/create-with-vh
 * @intent Validate end-to-end PO creation including VH selection and save
 *
 * MARKER: e2egold-v3
 * VERSION: V4-MDC
 * DISCOVERY RESULTS: UI5 1.120, Manage Purchase Orders, S/4HANA Cloud
 * PRAMAN COMPLIANCE REPORT:
 *   UI5 elements discovered: 47
 *   Praman method usage: 100%
 *   Playwright native exceptions: page.goto, page.waitForLoadState
 *
 * @license Apache-2.0
 */
```

**Common violation**: Missing the header entirely, or having a plain `//` comment instead of a TSDoc `/** */` block.

## Quick Compliance Checklist

Use this checklist before presenting any generated or healed test:

- [ ] Rule 1: Only `import ... from 'playwright-praman'`
- [ ] Rule 2: All UI5 interactions use `ui5.*` fixtures
- [ ] Rule 3: Every `page.*` call targets a non-UI5 element with a comment
- [ ] Rule 4: No `sapAuth.login()` in test body
- [ ] Rule 5: Every `ui5.fill()` followed by `fireChange()` + `waitForUI5()`
- [ ] Rule 6: All dialog interactions have `searchOpenDialogs: true`
- [ ] Rule 7: TSDoc header with required tags present
