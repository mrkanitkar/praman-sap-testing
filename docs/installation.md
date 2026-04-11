# Installation and Setup

## Prerequisites

Before installing the plugin, ensure you have:

| Requirement | Minimum Version | Check Command |
|-------------|----------------|---------------|
| Node.js | 20+ LTS | `node --version` |
| Playwright | 1.48+ | `npx playwright --version` |
| `@playwright/cli` | Latest | `npx playwright-cli --version` |
| `playwright-praman` | Latest | `npm ls playwright-praman` |
| SAP system access | Any S/4HANA or BTP | Browser login works |

### Install Playwright CLI globally

```bash
npm install -g @playwright/cli@latest
```

**Common mistake**: `@playwright/test` and `@playwright/cli` use **separate** browser installations. You need both:

```bash
# For test execution (npx playwright test)
npx playwright install chromium

# For interactive discovery (playwright-cli)
npx playwright-cli install-browser chromium
```

If you skip the second step, `playwright-cli open` fails with `"Browser chromium is not installed"` even though `npx playwright test` works.

## Install the Plugin

### Claude Code (CLI)

```bash
# Add the marketplace (one-time)
claude plugin marketplace add mrkanitkar/praman-sap-testing

# Install the plugin
claude plugin install praman-sap-testing@praman-sap-testing
```

### Claude Cowork (Desktop App)

1. Open Claude Desktop → **Cowork** tab
2. Click **Customize** → **Browse plugins**
3. Search for **praman-sap-testing** and click **Install**

For manual org upload, download `praman-sap-testing.zip` from the
[latest release](https://github.com/mrkanitkar/praman-sap-testing/releases/latest)
and upload via **Organization settings → Plugins → Add plugins → Upload a file**.

### Verify

Type `/praman-` in Claude Code or Cowork and autocomplete should show 4 commands.

## Environment Variables

Create a `.env.test` file in your project root (add to `.gitignore`):

```bash
# .env.test — SAP system credentials
SAP_CLOUD_BASE_URL=https://your-system.s4hana.cloud.sap/
SAP_CLOUD_USERNAME=your.email@company.com
SAP_CLOUD_PASSWORD=your-password
SAP_AUTH_STRATEGY=btp-saml
SAP_CLIENT=100
SAP_LANGUAGE=EN
```

| Variable | Required | Description |
|----------|----------|-------------|
| `SAP_CLOUD_BASE_URL` | Yes | Full URL to your SAP system (including trailing `/`) |
| `SAP_CLOUD_USERNAME` | Yes | SAP login username or email |
| `SAP_CLOUD_PASSWORD` | Yes | SAP login password |
| `SAP_AUTH_STRATEGY` | No | Auth strategy: `btp-saml`, `basic`, `office365`, `custom` (auto-detected if omitted) |
| `SAP_CLIENT` | No | SAP client number (default: `100`) |
| `SAP_LANGUAGE` | No | SAP logon language (default: `EN`) |
| `SAP_IDP_HOST` | No | Custom IDP hostname (for non-standard SAML) |

**Common mistake**: Use `KEY=value` format only. Do NOT use `//` for comments — they cause shell sourcing errors. Use `#` instead.

**Common mistake**: Never commit `.env.test` to git. Add it to `.gitignore`:

```bash
echo ".env.test" >> .gitignore
echo ".auth/" >> .gitignore
echo "sap-auth.json" >> .gitignore
```

## Playwright Configuration

Your `playwright.config.ts` needs a setup project for authentication:

```typescript
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  projects: [
    // Auth setup — runs first, saves session state
    {
      name: 'setup',
      testMatch: /auth-setup\.ts/,
      teardown: 'teardown',
    },
    {
      name: 'teardown',
      testMatch: /auth-teardown\.ts/,
    },
    // Test projects use saved auth state
    {
      name: 'chromium',
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: '.auth/sap-session.json',
      },
    },
    // Agent seed project — keeps browser open for exploration
    {
      name: 'agent-seed-test',
      testMatch: /sap-seed\.spec\.ts/,
      use: {
        headless: false,
        launchOptions: { slowMo: 100 },
      },
    },
  ],
});
```

## Bridge Configuration

Verify `.playwright/praman-cli.config.json` exists:

```json
{
  "browser": {
    "browserName": "chromium",
    "launchOptions": {
      "headless": false,
      "channel": "chromium"
    },
    "initScript": [
      "./node_modules/playwright-praman/dist/browser/praman-bridge-init.js"
    ]
  }
}
```

Without this config, `playwright-cli` opens the browser but the Praman bridge (`window.__praman_bridge`) is never injected, and all UI5 discovery scripts fail silently.

## Auth State Setup

The plugin agents use saved authentication state to avoid re-login on every interaction. Two approaches:

### Option A: Save auth state via CLI (recommended for agent use)

```bash
# Open browser
playwright-cli -s=sap open "$SAP_CLOUD_BASE_URL" --persistent --config=.playwright/praman-cli.config.json

# Authenticate (snapshot to find form refs, then fill)
playwright-cli -s=sap snapshot --filename=login.yml
playwright-cli -s=sap fill e3 "$SAP_CLOUD_USERNAME"
playwright-cli -s=sap fill e5 "$SAP_CLOUD_PASSWORD"
playwright-cli -s=sap click e7

# Save auth state
playwright-cli -s=sap state-save sap-auth.json
```

The `sap-auth.json` file contains cookies and localStorage. Add it to `.gitignore`.

### Option B: Auth setup file (for test execution)

```typescript
// tests/auth-setup.ts
import { join } from 'node:path';
import { test as setup } from 'playwright-praman';

const authFile = join(process.cwd(), '.auth', 'sap-session.json');

setup('SAP authentication', async ({ sapAuth, page, context }) => {
  await sapAuth.login(page);
  await context.storageState({ path: authFile });
});
```

## Verify Your Setup

Run this checklist to confirm everything works:

1. **Plugin loads**: `claude /praman-plan --help` shows command info
2. **Env vars set**: `source .env.test && echo $SAP_CLOUD_BASE_URL` shows your URL
3. **CLI works**: `playwright-cli --version` shows version
4. **Browser installs**: `playwright-cli -s=test open https://example.com --persistent` opens a browser
5. **Bridge injects**: After opening SAP, run:
   ```bash
   playwright-cli -s=test run-code "async page => {
     return await page.evaluate(() => !!window.__praman_bridge);
   }"
   ```
   Should return `true`.

If any step fails, see [Troubleshooting](troubleshooting.md).
