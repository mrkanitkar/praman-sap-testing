# Connectors

## How tool references work

Plugin files use `~~category` as a placeholder for whatever tool the user
connects in that category. This plugin is tool-agnostic — it works with any
browser automation backend that supports Playwright CLI commands.

## Connectors for this plugin

| Category | Placeholder | Included servers | Other options |
|----------|-------------|-----------------|---------------|
| Browser automation | `~~browser` | Playwright CLI (`@playwright/cli` with `-s=sap` session) | Playwright MCP Server |
| Source control | `~~source control` | GitHub | GitLab, Bitbucket |
| Project tracker | `~~project tracker` | — | Linear, Jira, Asana |

## Notes

- **Browser automation** is the primary connector. This plugin uses `playwright-cli` commands
  with the `-s=sap` session flag for all SAP browser interactions. No MCP server is required
  for browser automation — the CLI approach is more token-efficient.
- **Source control** is optional. When connected, generated tests can be committed and PRs created automatically.
- **Project tracker** is optional. When connected, test plans can be linked to tickets.
