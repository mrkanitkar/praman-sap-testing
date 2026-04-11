# Troubleshooting

Common issues when using the Praman SAP Testing plugin, organized by symptom.

## Quick Error Lookup

| Error Message | Likely Cause | Fix |
|--------------|-------------|-----|
| `Control not found: {id}` | Wrong ID, missing `searchOpenDialogs`, V2/V4 mismatch | Check ID exists, add dialog flag, detect V2/V4 |
| `TimeoutError` on `ui5.press/fill` | Control not visible, page not loaded | Add `waitForUI5()` before interaction |
| `window.__praman_bridge is undefined` | Bridge not injected | Check `praman-cli.config.json` initScript |
| `Browser chromium is not installed` | Missing CLI browser | Run `playwright-cli install-browser chromium` |
| `setValue is not a function` | Targeting wrapper instead of inner control | Use `-input` or `-inner` suffix |
| `press is not a function` | Control doesn't support press | Run Rule 0 check, use `fireSelect()` or DOM click |
| `sapAuth is not defined` | Wrong import source | Change to `from 'playwright-praman'` |
| HTTP 401 / redirect to login | Auth state expired | Re-run auth setup, regenerate `sap-auth.json` |
| HTTP 403 on OData call | CSRF token missing or expired | Re-authenticate, check token handling |
| `$batch` failure (HTTP 400) | OData payload validation error | Check field values match entity model |
| `Command not found: /praman-plan` | Plugin not installed | Run `claude plugin install praman-sap-testing@praman-sap-testing` |
| Empty control discovery | Bridge not ready, wrong page | Wait for bridge ready, navigate to app first |

## Bridge Injection Failures

### Symptoms

- `window.__praman_bridge` returns `undefined`
- Control discovery returns empty array
- `run-code` scripts fail with "sap is not defined"

### Diagnosis

```bash
# Check if bridge is injected
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate(() => ({
    bridge: !!window.__praman_bridge,
    bridgeReady: window.__praman_bridge?.ready,
    sap: typeof sap !== 'undefined',
    ui5Version: typeof sap !== 'undefined' ? sap.ui.version : 'N/A'
  }));
}"
```

### Common Causes

**Missing initScript in config**:

Check `.playwright/praman-cli.config.json`:

```json
{
  "browser": {
    "initScript": [
      "./node_modules/playwright-praman/dist/browser/praman-bridge-init.js"
    ]
  }
}
```

If `initScript` is missing or the path is wrong, the bridge is never loaded.

**Forgot `--config` flag on `open`**:

```bash
# WRONG — uses default config, no bridge injection
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent

# CORRECT — uses Praman config with bridge
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent --config=.playwright/praman-cli.config.json
```

**Content Security Policy blocking**:

Some SAP systems have CSP headers that block injected scripts. Check the browser console for CSP errors. Workaround: use `--disable-web-security` in launch options (development only).

**Page not fully loaded**:

The bridge needs UI5 to be loaded. If you run discovery too early, `sap` is undefined. Wait for bridge readiness:

```bash
playwright-cli -s=sap run-code "async page => {
  const maxWait = 30000;
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    const ready = await page.evaluate(() => window.__praman_bridge?.ready);
    if (ready) return { bridgeReady: true, elapsed: Date.now() - start };
    await page.waitForTimeout(500);
  }
  return { bridgeReady: false, elapsed: maxWait };
}"
```

## Authentication Failures

### Session Expired

**Symptom**: Tests redirect to login page, HTTP 401, or auth state file is stale.

**Fix**: Regenerate auth state:

```bash
# Delete old state
rm sap-auth.json

# Re-authenticate
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent --config=.playwright/praman-cli.config.json
# ... login manually or via CLI commands ...
playwright-cli -s=sap state-save sap-auth.json
```

### Wrong Auth Strategy

**Symptom**: Login page loads but credentials are sent to wrong form fields.

**Fix**: Check `SAP_AUTH_STRATEGY` in `.env.test`. Common values:
- `btp-saml` — SAP BTP Cloud (default for `*.cloud.sap` URLs)
- `basic` — On-premise SAP NetWeaver
- `office365` — Azure AD / Microsoft 365 SSO
- `custom` — Non-standard IDP

### Missing Environment Variables

**Symptom**: Agent asks for credentials during exploration.

**Fix**: Verify all required env vars are set:

```bash
source .env.test
echo "URL: $SAP_CLOUD_BASE_URL"
echo "User: $SAP_CLOUD_USERNAME"
echo "Strategy: $SAP_AUTH_STRATEGY"
```

## Selector Issues

### "Control not found" for Dialog Controls

**Symptom**: `Control not found` immediately after opening a dialog or value help.

**Cause**: Missing `searchOpenDialogs: true`.

**Fix**: Add the flag to every selector targeting a dialog control:

```typescript
// WRONG
await ui5.press({ id: 'dialogOkButton' });

// CORRECT
await ui5.press({ id: 'dialogOkButton', searchOpenDialogs: true });
```

### Generated IDs Change Between Sessions

**Symptom**: Test passes today, fails tomorrow with "Control not found: __button3".

**Cause**: IDs prefixed with `__` are framework-generated and change between sessions.

**Fix**: Switch to property-based selectors:

```typescript
// WRONG — generated ID, unstable
await ui5.press({ id: '__button3' });

// CORRECT — property-based, stable
await ui5.press({ controlType: 'sap.m.Button', properties: { text: 'Create' } });
```

### V2/V4 Mismatch

**Symptom**: "Control not found: SmartField" on a V4 app, or "MDCField" on a V2 app.

**Fix**: Detect app version first (see [V2 vs V4 Patterns](v2-vs-v4.md)), then use the correct control types.

## Timing Issues

### Flaky Tests (Pass Sometimes, Fail Sometimes)

**Symptom**: Intermittent `TimeoutError` or "element not visible."

**Common causes**:
1. Missing `waitForUI5()` after data mutation
2. Value help data not loaded before selecting
3. OData response slower than expected

**Fix**: Add `waitForUI5()` after every mutation, use polling loops for async data:

```typescript
// Polling loop for value help data load
let loaded = false;
for (let i = 0; i < 20; i++) {
  try {
    const table = await ui5.control({
      controlType: 'sap.m.Table',
      searchOpenDialogs: true
    });
    const ctx = await table.getContextByIndex(0);
    if (ctx) { loaded = true; break; }
  } catch {
    await ui5.waitForUI5();
  }
}
expect(loaded, 'Data should load in value help').toBe(true);
```

### "strict mode violation"

**Symptom**: Multiple elements match the selector.

**Fix**: Make the selector more specific:

```typescript
// TOO BROAD — matches multiple buttons
await ui5.press({ controlType: 'sap.m.Button', properties: { text: 'OK' } });

// MORE SPECIFIC — scoped to dialog
await ui5.press({
  controlType: 'sap.m.Button',
  properties: { text: 'OK' },
  searchOpenDialogs: true,
  ancestor: { id: 'myDialog' }
});
```

## FLP Navigation Issues

### Hash Not Changing

**Symptom**: `hasher.setHash()` executes but the app doesn't navigate.

**Fix**: Use the navigation wait pattern:

```bash
playwright-cli -s=sap run-code "async page => {
  await page.evaluate((hash) => {
    const hasher = sap.ushell.Container.getService('ShellNavigation').hashChanger;
    hasher.setHash(hash);
  }, 'PurchaseOrder-manage');
  await page.evaluate(() => {
    return new Promise(resolve => {
      sap.ui.getCore().attachEvent('UIUpdated', function handler() {
        sap.ui.getCore().detachEvent('UIUpdated', handler);
        resolve(true);
      });
      setTimeout(() => resolve(false), 10000);
    });
  });
  return { navigated: true };
}"
```

### WorkZone Iframe

**Symptom**: Controls found in direct FLP but not in BTP WorkZone.

**Cause**: WorkZone wraps apps in an iframe.

**Fix**: Switch to the app iframe context before discovery:

```bash
playwright-cli -s=sap run-code "async page => {
  const frame = page.frameLocator('iframe[id*=\"application\"]');
  // Interact with frame content
  return await frame.evaluate(() => sap.ui.version);
}"
```

## Plugin Issues

### Command Not Found

**Symptom**: `/praman-plan` returns "Unknown command."

**Fix**: Verify plugin installation:

```bash
claude plugin list
```

If not listed, install:

```bash
claude plugin install praman-sap-testing@praman-sap-testing
```

### Skills Not Loading

**Symptom**: Agent doesn't follow the 7 rules or CLI syntax.

**Fix**: Skills auto-load from the plugin's `skills/` directory. If they're not loading:
1. Restart Claude Code
2. Check plugin is enabled: `claude plugin list`
3. Verify skill files exist in the plugin directory

### Agent Using Wrong Model

**Symptom**: Agent responses seem lower quality than expected.

**Info**: Agent models are configured in their markdown frontmatter:
- `test-healer` uses **Opus** (most capable, for complex diagnosis)
- All other agents use **Sonnet** (faster, sufficient for their tasks)

You cannot change agent models — they are set by the plugin.
