# V2 vs V4 Patterns

SAP Fiori Elements apps come in two flavors that fundamentally affect how you write selectors and interact with controls. Getting the wrong version causes "Control not found" errors.

## How to Tell if Your App is V2 or V4

Run this detection script during exploration:

```bash
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate(() => {
    let odataVersion = 'unknown';
    let hasSmartControls = false;
    let hasMDCControls = false;

    // Check OData model type
    try {
      const core = sap.ui.getCore();
      const models = core.oModels || {};
      for (const name in models) {
        const modelType = models[name].getMetadata().getName();
        if (modelType.indexOf('v4.ODataModel') !== -1) { odataVersion = 'V4'; break; }
        else if (modelType.indexOf('v2.ODataModel') !== -1) { odataVersion = 'V2'; }
      }
    } catch(e) {}

    // Check control types
    const registry = sap.ui.require('sap/ui/core/ElementRegistry').all();
    for (const id of Object.keys(registry)) {
      const type = registry[id]?.getMetadata?.().getName() || '';
      if (type.indexOf('sap.ui.comp') === 0) hasSmartControls = true;
      if (type.indexOf('sap.ui.mdc') === 0) hasMDCControls = true;
    }

    return { odataVersion, hasSmartControls, hasMDCControls };
  });
}"
```

| Result | App Version | Control Style |
|--------|------------|---------------|
| `odataVersion: 'V2'`, `hasSmartControls: true` | V2 | Smart Controls |
| `odataVersion: 'V4'`, `hasMDCControls: true` | V4 | MDC Controls |
| Both `hasSmart` and `hasMDC` true | Hybrid | Mixed — flag for review |

## Control Mapping

| Concept | V2 Smart Control | V4 MDC Control |
|---------|-----------------|----------------|
| Input field | `sap.ui.comp.smartfield.SmartField` | `sap.ui.mdc.Field` |
| Table | `sap.ui.comp.smarttable.SmartTable` | `sap.ui.mdc.Table` |
| Filter bar | `sap.ui.comp.smartfilterbar.SmartFilterBar` | `sap.ui.mdc.FilterBar` |
| Value help | `sap.ui.comp.valuehelpdialog.ValueHelpDialog` | `sap.ui.mdc.ValueHelp` |
| Date picker | `sap.m.DatePicker` (inside SmartField) | `sap.ui.mdc.Field` with `sap.m.DatePicker` inner |
| Combo box | `sap.m.ComboBox` (inside SmartField) | `sap.ui.mdc.Field` with dropdown |

## ID Conventions

### V2 Stable IDs

V2 apps use fragment-qualified IDs:

```
application--fragment--controlName
```

Examples:
```
application--createDialog--supplierField
application--createDialog--materialInput
application--listReport--smartFilterBar
```

### V4 MDC IDs

V4 Fiori Elements apps use long, structured IDs with service namespace prefixes:

```
fe::APD_::${SRVD}.ActionName
APD_::FieldName
APD_::FieldName-inner
APD_::FieldName-inner-vhi
```

In test code, always use a `SRVD` constant and an `IDS` map:

```typescript
const SRVD = 'com.sap.gateway.srvd.zui_purchaseorder_m.v0001';
const IDS = {
  dialog: `fe::APD_::${SRVD}.CreateAction`,
  dialogOk: `fe::APD_::${SRVD}.CreateAction::Action::Ok`,
  materialField: 'APD_::Material',
  materialInner: 'APD_::Material-inner',
  materialVHIcon: 'APD_::Material-inner-vhi',
  supplierField: 'APD_::Supplier',
  supplierInner: 'APD_::Supplier-inner',
} as const;
```

## Inner Control Suffixes

Both V2 and V4 use inner controls, but with different suffix patterns.

### V2 SmartField Suffixes

SmartFields wrap an inner control (Input, ComboBox, DatePicker). Target the inner control for interaction, the SmartField for assertions:

| Inner Control Type | Suffix | Example ID | Use For |
|-------------------|--------|------------|---------|
| Input (text) | `-input` | `fieldId-input` | `setValue()`, `fireChange()` |
| ComboBox | `-comboBoxEdit` | `fieldId-comboBoxEdit` | `setSelectedKey()`, `fireChange()` |
| DatePicker | `-picker` | `fieldId-picker` | `setValue()`, `fireChange()` |
| Display (read-only) | `-inner` | `fieldId-inner` | `getText()` (read-only) |

```typescript
// V2: Fill a SmartField — target inner control
const innerInput = await ui5.control({ id: 'fragment--supplierField-input' });
await innerInput.setValue('ACME');
await innerInput.fireChange({ value: 'ACME' });
await ui5.waitForUI5();

// V2: Read SmartField value — target wrapper
const smartField = await ui5.control({ id: 'fragment--supplierField' });
const value = await smartField.getValue();
```

### V4 MDC Field Suffixes

MDC Fields always use `-inner` for the editable input:

| Suffix | Purpose | Example ID |
|--------|---------|------------|
| `-inner` | Editable input control | `APD_::Material-inner` |
| `-inner-vhi` | Value help icon button | `APD_::Material-inner-vhi` |
| (no suffix) | Outer MDC Field wrapper | `APD_::Material` |

```typescript
// V4: Fill an MDC Field — target inner control
const materialInner = await ui5.control({ id: IDS.materialInner });
await materialInner.setValue('MAT-001');
await materialInner.fireChange({ value: 'MAT-001' });
await ui5.waitForUI5();

// V4: Open value help — click VHI icon
await ui5.press({ id: IDS.materialVHIcon });
```

## OData URL Patterns

| Version | URL Pattern | Example |
|---------|------------|---------|
| V2 | `/sap/opu/odata/sap/SERVICE_NAME` | `/sap/opu/odata/sap/API_PURCHASEORDER_PROCESS_SRV` |
| V4 | `/sap/opu/odata4/sap/SERVICE_NAME/srvd/NAMESPACE/SERVICE/0001` | `/sap/opu/odata4/sap/zui_purchaseorder_m/srvd/com.sap.gateway.srvd.zui_purchaseorder_m.v0001/PurchaseOrder/0001` |

## Selector Examples: Same Action, V2 vs V4

### Press "Create" button

```typescript
// V2 — stable fragment ID
await ui5.press({ id: 'application--listReport--createButton' });

// V4 — Fiori Elements standard action ID
await ui5.press({ id: `fe::StandardAction::${SRVD}::Create` });

// Universal fallback — works for both
await ui5.press({ controlType: 'sap.m.Button', properties: { text: 'Create' } });
```

### Fill a field

```typescript
// V2 — SmartField inner control
await ui5.fill({ id: 'fragment--supplierField-input' }, 'ACME');

// V4 — MDC Field inner control
await ui5.fill({ id: 'APD_::Supplier-inner' }, 'ACME');
```

### Select from table

```typescript
// V2 — SmartTable wraps sap.m.Table or sap.ui.table.Table
const smartTable = await ui5.control({ id: 'application--smartTable' });
const innerTable = await ui5.control({ id: 'application--smartTable-ui5table' });

// V4 — MDC Table wraps sap.ui.table.Table
const mdcTable = await ui5.control({ id: 'fe::table::PurchaseOrderItems::LineItem' });
```

## Common Mistakes

| Mistake | Symptom | Fix |
|---------|---------|-----|
| Using V2 selectors on V4 app | "Control not found: SmartField" | Detect V2/V4 first, use MDC selectors |
| Missing `-inner` suffix on V4 | "setValue is not a function" | MDC Field wrapper doesn't have setValue — use `-inner` |
| Hardcoding V4 SRVD namespace | Tests break when service changes | Use `const SRVD = '...'` at top of file |
| Missing `-comboBoxEdit` suffix on V2 | "setSelectedKey is not a function" | SmartField wrapper doesn't have setSelectedKey — use `-comboBoxEdit` |
| Mixing V2 and V4 patterns | Random failures | Detect version first, be consistent |
