# Contributing to Praman SAP Testing Plugin

Thank you for your interest in contributing to the Praman SAP Testing plugin for
Claude Code and Claude Cowork.

## Overview

This plugin provides AI-powered SAP UI5/Fiori test automation through 5 agents,
4 commands, 8 skills, 7 mandatory rules, and 19 forbidden patterns. It extends
Claude Code with deep SAP testing expertise.

## Development Setup

### Prerequisites

- [Claude Code](https://claude.ai/code) installed
- Node.js 20+ LTS
- Git

### Getting Started

```bash
git clone https://github.com/mrkanitkar/praman-sap-testing.git
cd praman-sap-testing
node tests/validate-plugin.mjs  # Validates plugin structure (124 checks)
```

### Testing Locally

Load the plugin in Claude Code for local testing:

```bash
claude --plugin-dir /path/to/praman-sap-testing
```

Then verify components load:

- Type `/praman-` to see the 4 slash commands
- Ask "What Praman agents are available?" to verify agent loading
- Ask about SAP UI5 controls to verify skill activation

## Plugin Structure

```text
praman-sap-testing/
├── .claude-plugin/
│   └── plugin.json          # Plugin manifest
├── agents/                   # 5 agent definitions (.md)
├── commands/                 # 4 slash commands (.md)
├── skills/                   # 8 skills (subdirectories with SKILL.md)
├── hooks/                    # Session hooks (hooks.json + prompts)
├── docs/                     # Plugin documentation (12 guides)
├── scripts/                  # Packaging scripts
└── tests/                    # Plugin validation
```

## What to Contribute

### Good First Contributions

- **Documentation improvements** — Fix typos, clarify instructions, add examples
- **Skill enhancements** — Add control patterns, selector examples, or SAP module coverage
- **Bug reports** — Report agent behavior issues, selector failures, or rule violations

### Contribution Areas

| Area | Files | Description |
|------|-------|-------------|
| **Agents** | `agents/*.md` | Agent system prompts and behavior |
| **Skills** | `skills/*/SKILL.md` | Domain knowledge and patterns |
| **Commands** | `commands/*.md` | Slash command definitions |
| **Documentation** | `docs/*.md` | Plugin guides and references |
| **Validation** | `tests/validate-plugin.mjs` | Plugin structure checks |

### What NOT to Change

- **CLAUDE.md** — Core rules file; changes require careful review
- **hooks/hooks.json** — Hook configuration; test thoroughly before modifying
- **.claude-plugin/plugin.json** — Manifest; version bumps only with releases

## Code Standards

### Markdown Files

- Use clear, imperative language in agent/command prompts
- Include code examples with file-path annotations where applicable
- Keep skill files focused — one domain per skill
- Follow existing formatting patterns in each file type

### Plugin Validation

Run the validation script after any changes:

```bash
node tests/validate-plugin.mjs
```

All 124 checks must pass. The script validates:

- Manifest structure and required fields
- Agent files: frontmatter, description, model, tools
- Command files: frontmatter, description, allowed-tools
- Skill files: SKILL.md existence, frontmatter, content
- Hook configuration: valid JSON schema, event types
- Cross-references between agents and skills

## Commit Messages

We use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <subject>
```

**Types**: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`

**Scopes**: `agents`, `skills`, `commands`, `hooks`, `docs`, `validation`

```text
feat(skills): add SmartVariant control patterns to fiori-elements
fix(agents): correct healer confidence threshold logic
docs(installation): add BTP auth strategy example
test(validation): add cross-reference check for skill routing
```

## Pull Requests

1. Create a feature branch from `main`
2. Make your changes following the standards above
3. Run `node tests/validate-plugin.mjs` — all 124 checks must pass
4. Submit a PR with a clear description of what and why
5. Wait for CI checks and code review

## Reporting Issues

- **Bugs**: Open a GitHub issue with steps to reproduce
- **Security vulnerabilities**: Email [security@zestest.in](mailto:security@zestest.in) (see [SECURITY.md](SECURITY.md))
- **Feature requests**: Open a GitHub issue with use case description
- **Questions**: Use [GitHub Discussions](https://github.com/mrkanitkar/praman-sap-testing/discussions)

## Related Projects

- [playwright-praman](https://github.com/mrkanitkar/playwright-praman) — The npm package this plugin uses for SAP UI5 test automation
- [praman.dev](https://praman.dev) — Documentation site

## License

By contributing, you agree that your contributions will be licensed under the [Apache License 2.0](LICENSE).
