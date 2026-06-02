# Rule 0: Control Method Verification

Rule 0 is the most important rule in this plugin. It prevents the single most common agent failure: **calling methods that don't exist on a UI5 control**.

## The Problem

AI agents frequently assume that all UI5 controls support the same methods. For example, an agent might generate `press()` for an `IconTabFilter`, but `IconTabFilter` has no `press()` method. The generated test fails, the user has to manually debug, and the agent wastes time retrying.

Real examples of method mismatches:

| Control Type | Agent Assumed | Actually Available |
|-------------|--------------|-------------------|
| `sap.m.IconTabFilter` | `press()` | `fireSelect()` — no `press()` or `firePress()` |
| `sap.m.ObjectStatus` | `press()` | No press method — use DOM click via snapshot ref |
| `sap.ui.comp.smartfield.SmartField` | `setValue()` | Use inner control (`-input` suffix) for `setValue()` |
| `sap.m.SegmentedButtonItem` | `press()` | `setSelected(true)` + `fireSelect()` |

## The 4-Step Protocol

Before clicking, filling, pressing, or calling ANY method on a control, follow this protocol:

### Step 1: Identify

Run this script to check if the element is a UI5 control and enumerate its methods:

```bash
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate((selector) => {
    try {
      // Try sap.ui.require('sap/ui/core/ElementRegistry') lookup first
      let ctrl = sap.ui.require('sap/ui/core/ElementRegistry').get(selector);
      if (ctrl) {
        const type = ctrl.getMetadata().getName();
        const methods = ['press', 'firePress', 'setValue', 'getValue', 'getText',
          'setSelectedKey', 'fireChange', 'getEnabled', 'getVisible', 'getRequired',
          'isOpen', 'close', 'getShowValueHelp', 'getItems', 'getSelectedKey',
          'setSelected', 'fireSelect', 'getContextByIndex', 'getBinding'];
        const available = methods.filter(m => typeof ctrl[m] === 'function');
        return { isUI5: true, controlId: selector, controlType: type, availableMethods: available };
      }

      // Try DOM element with data-sap-ui attribute
      const el = document.querySelector(selector);
      if (!el) return { found: false, selector };
      const ui5Id = el.getAttribute('data-sap-ui') || el.closest('[data-sap-ui]')?.getAttribute('data-sap-ui');
      if (ui5Id) {
        ctrl = sap.ui.require('sap/ui/core/ElementRegistry').get(ui5Id);
        if (ctrl) {
          const type = ctrl.getMetadata().getName();
          const methods = ['press', 'firePress', 'setValue', 'getValue', 'getText',
            'setSelectedKey', 'fireChange', 'getEnabled', 'getVisible', 'getRequired',
            'isOpen', 'close', 'getShowValueHelp', 'getItems', 'getSelectedKey',
            'setSelected', 'fireSelect', 'getContextByIndex', 'getBinding'];
          const available = methods.filter(m => typeof ctrl[m] === 'function');
          return { isUI5: true, controlId: ui5Id, controlType: type, availableMethods: available };
        }
      }
      return { found: true, isUI5: false, hint: 'Not a UI5 control — use Playwright native' };
    } catch (e) { return { error: e.message }; }
  }, 'CONTROL_ID_OR_CSS_SELECTOR');
}"
```

Replace `'CONTROL_ID_OR_CSS_SELECTOR'` with the actual control ID or CSS selector.

### Step 2: Record

After running the check, write down:

```
Control: application--myButton
Type: sap.m.Button
Available: [press, firePress, getText, getEnabled, getVisible]
Will use: press
```

### Step 3: Interact

Use ONLY a method that appeared in the `availableMethods` list. If your intended method is not available, use an alternative:

| Wanted Method | Not Available? | Use Instead |
|--------------|----------------|-------------|
| `press()` | Not on this control | `firePress()`, or DOM click via snapshot ref |
| `setValue()` | Read-only control | Check inner control with `-input`/`-inner` suffix |
| `setSelectedKey()` | Not a dropdown | Check if it has `getItems()`, use different approach |
| `fireChange()` | No change event | Try `fireEvent('change')` or skip if read-only |
| `press()` on `IconTabFilter` | Never available | Use `fireSelect()` instead |
| `press()` on `SegmentedButtonItem` | Never available | Use `setSelected(true)` + `fireSelect()` |

### Step 4: Validate

After the interaction completes, verify the method you used matches what you recorded:

```
Used: press
Recorded: press
Match: YES
```

If they don't match, stop and re-check.

## Example: IconTabFilter Tab Selection

This is the most common Rule 0 failure. Here's the correct approach:

```bash
# Step 1: Identify
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate((id) => {
    const ctrl = sap.ui.require('sap/ui/core/ElementRegistry').get(id);
    if (!ctrl) return { error: 'not found' };
    const type = ctrl.getMetadata().getName();
    const methods = ['press', 'firePress', 'fireSelect', 'setSelected', 'getKey'];
    const available = methods.filter(m => typeof ctrl[m] === 'function');
    return { type, available };
  }, 'application--iconTabBar-filter1');
}"

# Result: { type: 'sap.m.IconTabFilter', available: ['fireSelect', 'setSelected', 'getKey'] }
# Note: NO press() or firePress()!
```

```bash
# Step 2: Record
# Control: application--iconTabBar-filter1
# Type: sap.m.IconTabFilter
# Available: [fireSelect, setSelected, getKey]
# Will use: fireSelect (since press is not available)
```

```bash
# Step 3: Interact — use fireSelect, NOT press
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate((id) => {
    const ctrl = sap.ui.require('sap/ui/core/ElementRegistry').get(id);
    ctrl.fireSelect();
    return { success: true };
  }, 'application--iconTabBar-filter1');
}"
```

In the generated test file, this becomes:

```typescript
// IconTabFilter does NOT have press() — use DOM click via snapshot ref
// or use the parent IconTabBar's setSelectedKey
const tabBar = await ui5.control({ id: 'application--iconTabBar' });
await tabBar.setSelectedKey('filter1');
await ui5.waitForUI5();
```

## When to Skip Rule 0

Rule 0 checks are required for **interactions** (press, fill, setValue, click). You can skip the check for:

- **Read-only operations**: `getProperty()`, `getText()`, `getValue()`, `getEnabled()`, `getVisible()`
- **Standard Playwright navigation**: `page.goto()`, `page.waitForLoadState()`
- **Snapshot commands**: `playwright-cli -s=sap snapshot --filename=snap.yml`
- **Non-UI5 elements**: Elements confirmed as non-UI5 in a previous check

## Common Mistakes

| Mistake | Why It Fails | Fix |
|---------|-------------|-----|
| Assuming all buttons have `press()` | `OverflowToolbarButton` may not | Always check `availableMethods` |
| Calling `setValue()` on a SmartField | SmartField wraps an inner control | Use inner control with `-input` suffix |
| Using `press()` on `IconTabFilter` | `IconTabFilter` has `fireSelect()` only | Check methods, use `fireSelect()` |
| Skipping Rule 0 "to save time" | Test fails, debugging takes 10x longer | The check takes 2 seconds, debugging takes 10 minutes |
