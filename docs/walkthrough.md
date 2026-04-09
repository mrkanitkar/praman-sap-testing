# End-to-End Walkthrough

This walkthrough takes you from zero to passing tests on a "Manage Purchase Orders" V4 Fiori Elements app. It demonstrates the complete pipeline: plan, generate, heal.

## Prerequisites

Before starting, ensure:
- Plugin installed: `claude plugin add praman-sap-testing`
- Environment variables set in `.env.test` (see [Installation](installation.md))
- `@playwright/cli` installed globally
- Auth state saved in `sap-auth.json` (see [Installation](installation.md#auth-state-setup))

## Step 1: Run the Full Pipeline

Start the coverage pipeline:

```
/praman-coverage "Manage Purchase Orders" "create PO with line items and supplier value help"
```

## Step 2: Plan Phase

The pipeline dispatches `sap-explorer` agents to discover the app.

### Explorer Output (abbreviated)

```
App Metadata:
  Name: Manage Purchase Orders
  Semantic Object: PurchaseOrder-manage
  OData Version: V4
  FE Template: List Report + Object Page
  UI5 Version: 1.120.4
  Has MDC Controls: true

Control Inventory:
  Total: 127 controls
  Stable IDs: 89 (70%)
  Interactive: 34 (buttons, inputs, tables)
  Value Helps: 3 (Supplier, Material, Plant)

V4 MDC Fields:
  APD_::Supplier (required, has VH)
  APD_::Material (required, has VH)
  APD_::Plant (required, has VH)
  APD_::OrderQuantity (required)
  APD_::DeliveryDate (required)
```

Next, the `sap-architect` agent designs test scenarios:

```
Test Plan: Manage Purchase Orders
  P0 — Create PO with supplier value help (critical happy path)
  P0 — Create PO with 2 line items (critical data entry)
  P1 — Edit existing PO header fields
  P1 — Delete line item from PO
  P2 — Filter and search in list report
```

**User gate**: You see:

```
Phase 1 complete: Test plan ready.
- Scenarios: 5 (2 P0, 2 P1, 1 P2)
- App type: V4 MDC
- Template: List Report + Object Page
Proceed to generation? [yes/no/modify]
```

Type `yes` to continue.

## Step 3: Generate Phase

The `test-generator` agent creates test files. Here is the complete output for the P0 scenario:

### Generated Test File

```typescript
// tests/e2e/purchase-order/create-with-vh.spec.ts
/**
 * @description Create purchase order with supplier value help selection
 * @capability tests/e2e/purchase-order/create-with-vh
 * @intent Validate end-to-end PO creation including VH selection and save
 *
 * MARKER: e2egold-v3
 * VERSION: V4-MDC
 * DISCOVERY RESULTS: UI5 1.120.4, Manage Purchase Orders, S/4HANA Cloud
 * PRAMAN COMPLIANCE REPORT:
 *   UI5 elements discovered: 127
 *   Praman method usage: 100%
 *   Playwright native exceptions: page.goto, page.waitForLoadState
 *
 * @license Apache-2.0
 */

import { test, expect } from 'playwright-praman';

/** V4 MDC ID constants — service namespace prefix */
const SRVD = 'com.sap.gateway.srvd.zui_purchaseorder_m.v0001';
const IDS = {
  createButton: `fe::StandardAction::${SRVD}::Create`,
  dialogOk: `fe::APD_::${SRVD}.CreateAction::Action::Ok`,
  supplierField: 'APD_::Supplier',
  supplierInner: 'APD_::Supplier-inner',
  supplierVHIcon: 'APD_::Supplier-inner-vhi',
  materialField: 'APD_::Material',
  materialInner: 'APD_::Material-inner',
  plantField: 'APD_::Plant',
  plantInner: 'APD_::Plant-inner',
  quantityField: 'APD_::OrderQuantity',
  quantityInner: 'APD_::OrderQuantity-inner',
  saveButton: `fe::StandardAction::${SRVD}::Save`,
} as const;

test.describe('Purchase Order - Create with Value Help', () => {
  test('Create PO with supplier value help selection', async ({ page, ui5 }) => {

    await test.step('Navigate to Manage Purchase Orders', async () => {
      await page.goto(process.env.SAP_CLOUD_BASE_URL + '#PurchaseOrder-manage');
      await page.waitForLoadState('domcontentloaded');
      await ui5.waitForUI5();
    });

    await test.step('Press Create to open new PO dialog', async () => {
      await ui5.press({ id: IDS.createButton });
      await ui5.waitForUI5();
    });

    await test.step('Select supplier via value help', async () => {
      // Open value help
      await ui5.press({ id: IDS.supplierVHIcon, searchOpenDialogs: true });

      // Poll for VH dialog to open (max 10 attempts)
      let vhOpen = false;
      for (let attempt = 0; attempt < 10; attempt++) {
        try {
          const dialog = await ui5.control({
            controlType: 'sap.m.Dialog',
            searchOpenDialogs: true,
            properties: { title: /Supplier/i }
          });
          if (dialog) { vhOpen = true; break; }
        } catch {
          await ui5.waitForUI5();
        }
      }
      expect(vhOpen, 'Supplier value help should open').toBe(true);

      // Search for supplier
      await ui5.fill({
        controlType: 'sap.m.SearchField',
        searchOpenDialogs: true
      }, 'ACME');
      await ui5.waitForUI5();

      // Poll for data load (max 20 attempts)
      let dataLoaded = false;
      for (let attempt = 0; attempt < 20; attempt++) {
        try {
          const table = await ui5.control({
            controlType: 'sap.m.Table',
            searchOpenDialogs: true
          });
          const ctx = await table.getContextByIndex(0);
          if (ctx) { dataLoaded = true; break; }
        } catch {
          await ui5.waitForUI5();
        }
      }
      expect(dataLoaded, 'Supplier data should load').toBe(true);

      // Select first result
      await ui5.press({
        controlType: 'sap.m.ColumnListItem',
        searchOpenDialogs: true,
        bindingPath: { path: '/0' }
      });
      await ui5.waitForUI5();
    });

    await test.step('Fill material and quantity', async () => {
      const materialInner = await ui5.control({
        id: IDS.materialInner, searchOpenDialogs: true
      });
      await materialInner.setValue('MAT-001');
      await materialInner.fireChange({ value: 'MAT-001' });
      await ui5.waitForUI5();

      const quantityInner = await ui5.control({
        id: IDS.quantityInner, searchOpenDialogs: true
      });
      await quantityInner.setValue('10');
      await quantityInner.fireChange({ value: '10' });
      await ui5.waitForUI5();
    });

    await test.step('Save purchase order', async () => {
      await ui5.press({ id: IDS.saveButton });
      await ui5.waitForUI5();

      // Verify success — order number should appear
      const orderNumber = await ui5.control({
        controlType: 'sap.m.ObjectHeader',
        properties: { title: /^PO-\d+$/ }
      });
      expect(orderNumber).toBeTruthy();
    });

    test.info().annotations.push({
      type: 'praman-compliance',
      description: 'Quality gate: 7/7 rules pass, 0/19 forbidden patterns, auto-fix iterations: 0'
    });
  });
});
```

### Quality Gate Output

```
Quality Gate Results: create-with-vh.spec.ts
  Forbidden patterns: 0/19 found
  Import check: PASS (playwright-praman)
  Fixture count: 14 ui5.*, 2 page.* (goto + waitForLoadState)
  Input sequence: PASS (all fill → fireChange → waitForUI5)
  Dialog context: PASS (all dialog controls have searchOpenDialogs)
  TSDoc header: PASS
  Auto-fix iterations: 0
  Result: PASS ✓
```

**User gate**:

```
Phase 2 complete: Tests generated.
- Files: 5
- Compliance: 5/5 passing all 7 rules
- Forbidden patterns: 0 found across all files
Proceed to healing? [yes/no/review]
```

## Step 4: Heal Phase

Suppose the first test run produces a failure:

```
FAIL create-with-vh.spec.ts
  ✗ Create PO with supplier value help selection (42s)
    Error: Control not found: APD_::Supplier-inner-vhi
    at test.step Select supplier via value help
```

The `test-healer` agent diagnoses:

```
Failure Classification: Selector Stale
Root Cause: V4 MDC value help icon uses 'vhi' suffix on the field inner,
  but this app uses a different pattern: '-inner--vhi' (double dash)
Confidence: 92

Proposed Fix:
  File: create-with-vh.spec.ts
  Line: 53
  Before: supplierVHIcon: 'APD_::Supplier-inner-vhi',
  After:  supplierVHIcon: 'APD_::Supplier-inner--vhi',

Auto-applying fix (confidence 92 >= 80 threshold)...
Re-running test...
```

After the fix:

```
PASS create-with-vh.spec.ts (38s)
  ✓ Create PO with supplier value help selection
```

**User gate**:

```
Phase 3 complete: All tests passing.
- Passed: 5/5
- Healing iterations: 1
- Fixes applied: 1 (confidence: 92)
- Fixed: APD_::Supplier-inner-vhi → APD_::Supplier-inner--vhi (V4 VHI suffix pattern)
```

## Step 5: Summary

The complete pipeline finishes with:

```
/praman-coverage complete.

Plan:     5 scenarios (2 P0, 2 P1, 1 P2)
Generate: 5 files, 5/5 compliance PASS
Heal:     5/5 tests passing (1 fix applied)

Files created:
  tests/e2e/purchase-order/create-with-vh.spec.ts
  tests/e2e/purchase-order/create-with-items.spec.ts
  tests/e2e/purchase-order/edit-header.spec.ts
  tests/e2e/purchase-order/delete-item.spec.ts
  tests/e2e/purchase-order/list-filter.spec.ts
```

## Key Takeaways

1. **The pipeline pauses for your review** at each phase — it's not fully automatic
2. **The quality gate catches most issues** during generation — healing is for runtime failures
3. **V4 apps need IDS constants** with SRVD prefix — don't hardcode long IDs
4. **Value helps need polling loops** — never use `waitForTimeout`
5. **Rule 0 prevents method mismatches** — the agents check before every interaction
6. **Confidence scoring prevents bad fixes** — only high-confidence fixes are auto-applied
