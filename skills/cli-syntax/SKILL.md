---
name: cli-syntax
description: MANDATORY skill for all agents that use playwright-cli. Contains the correct CLI command syntax, session management, run-code wrapper rules, and the 9-point parameter checklist. Read this BEFORE issuing any CLI command.
---

# Playwright CLI Syntax Rules (Mandatory)

Every agent that interacts with the browser MUST follow these rules exactly. Incorrect CLI syntax wastes tokens, loses browser state, or produces silent failures.

## Session Management

All CLI commands MUST use the `-s=sap` session flag for persistent browser state:

```bash
# CORRECT — persistent session, state preserved between calls
playwright-cli -s=sap run-code "async page => { ... }"
playwright-cli -s=sap snapshot --filename=snap.yml

# WRONG — no session flag, opens new browser each time
playwright-cli run-code "async page => { ... }"
npx playwright-cli evaluate "..."
```

## Opening the Browser

```bash
# Open SAP system in persistent session with Praman CLI config
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent --config=.playwright/praman-cli.config.json
```

## Authentication via CLI

```bash
# 1. Snapshot to find login form elements
playwright-cli -s=sap snapshot --filename=login.yml

# 2. Fill credentials using element refs from snapshot
playwright-cli -s=sap fill e3 "$SAP_CLOUD_USERNAME"
playwright-cli -s=sap fill e5 "$SAP_CLOUD_PASSWORD"
playwright-cli -s=sap click e7

# 3. Wait for bridge readiness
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

# 4. Save auth state for reuse across sessions
playwright-cli -s=sap state-save sap-auth.json
```

## Restoring Auth

```bash
# Load previously saved auth state (cookies + localStorage)
playwright-cli -s=sap state-load sap-auth.json
```

## The `run-code` Command

`run-code` is the primary command for executing JavaScript. The CLI wraps your code as:
```
await (YOUR_CODE)(page)
```

This means your code **MUST be a function expression** that receives `page`:

```bash
# CORRECT — async function receives page, uses return for output
playwright-cli -s=sap run-code "async page => {
  const result = await page.evaluate(() => {
    return sap.ui.version;
  });
  return result;
}"

# WRONG — Missing function wrapper
playwright-cli -s=sap run-code "await page.evaluate(() => { ... })"

# WRONG — Missing page parameter
playwright-cli -s=sap run-code "async () => { ... }"

# WRONG — console.log is INVISIBLE in run-code
playwright-cli -s=sap run-code "async page => { console.log('hello'); }"

# WRONG — sap is browser-only, must be inside page.evaluate()
playwright-cli -s=sap run-code "async page => { return sap.ui.version; }"
```

### OUTPUT RULE: `return` for output, NOT `console.log()`

The `run-code` result appears after `### Result` in the output. Only `return` produces visible output. `console.log()` is silently ignored.

### BROWSER vs NODE CONTEXT

Inside `run-code`, you are in Node.js context. Browser globals (`sap`, `document`, `window`) are only available inside `page.evaluate()`:

```bash
# CORRECT — browser APIs inside page.evaluate()
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate(() => {
    const registry = sap.ui.core.ElementRegistry.all();
    return Object.keys(registry).length;
  });
}"
```

### SELECTOR CONTEXT WARNING

Inside `page.evaluate()` you are in BROWSER context, NOT Playwright context:

| Context | Valid Selectors | Invalid Selectors |
| --- | --- | --- |
| **Browser** (`page.evaluate`) | Standard CSS: `#id`, `.class`, `[attr]`, `[attr*="val"]` | `:has-text()`, `:has()`, `:visible`, `:nth-match()` |
| **Playwright** (outside evaluate) | All Playwright selectors + CSS | N/A |

## Snapshot Rules

```bash
# CORRECT — saves to file, returns compact reference (~200 tokens)
playwright-cli -s=sap snapshot --filename=snap.yml

# WRONG — inlines full YAML into context (thousands of wasted tokens)
playwright-cli -s=sap snapshot
```

Always use `--filename` for snapshots. The returned element refs (e1, e2, e3...) are used with `click`, `fill`, and other interaction commands.

## FLP Navigation via Hasher

```bash
playwright-cli -s=sap run-code "async page => {
  await page.evaluate((hash) => {
    const hasher = sap.ushell.Container.getService('ShellNavigation').hashChanger;
    hasher.setHash(hash);
  }, 'SemanticObject-action');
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

## Pre-Built Discovery Scripts

For initial control enumeration, prefer pre-built scripts over inline code when available:

```bash
# Full discovery via pre-built script
playwright-cli -s=sap run-code "$(cat node_modules/playwright-praman/dist/scripts/discover-all.js)"

# Dialog-specific discovery
playwright-cli -s=sap run-code "$(cat node_modules/playwright-praman/dist/scripts/dialog-controls.js)"

# Check available capabilities
npx playwright-praman capabilities --agent
```

## UI5 1.142+ Compatibility

In UI5 1.142+, `sap.ui.getCore().mElements` is **undefined**. Always use `ElementRegistry`:

```bash
# WRONG — mElements is undefined in UI5 1.142+
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate(() => Object.keys(sap.ui.getCore().mElements));
}"

# CORRECT — Use ElementRegistry
playwright-cli -s=sap run-code "async page => {
  return await page.evaluate(() => {
    const registry = sap.ui.core.ElementRegistry.all();
    return Object.keys(registry).slice(0, 20).map(id => ({
      id,
      type: registry[id].getMetadata().getName()
    }));
  });
}"
```

## Closing the Session

```bash
playwright-cli -s=sap close
```

## 9-Point CLI Parameter Checklist

Before EVERY `run-code` call, verify ALL of these:

| # | Check | Required |
| --- | --- | --- |
| 1 | Session flag `-s=sap` included? | YES |
| 2 | Code is `async page => { ... }` ? | YES |
| 3 | Browser APIs inside `page.evaluate()` only? | YES |
| 4 | Using `return` for ALL output? | YES |
| 5 | Null checks with `?.` operator? | YES |
| 6 | Try/catch error handling? | YES |
| 7 | NO Playwright selectors in evaluate? | YES |
| 8 | UI5-first approach for SAP elements? | YES |
| 9 | Snapshot uses `--filename`? | YES |

## Agent-Fixture Boundary (D37)

The agent and the generated test operate in **different phases**:

**Agent Phase (Discovery — NOW):** You explore the live SAP app using CLI commands. Praman fixtures (`ui5`, `sapAuth`) do NOT exist in agent context. Use raw SAP APIs via `run-code`.

**Test Phase (Generated .spec.ts — LATER):** The generated test file uses Praman fixtures. Raw SAP APIs are NOT used. Do NOT put `playwright-cli` commands in generated test code — use `ui5.control().press()` etc.
