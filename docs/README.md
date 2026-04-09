# Praman SAP Testing Plugin — Documentation

Agent-first SAP UI5 test automation plugin for Claude Code.

## Quick Reference

| I want to... | Read this |
|--------------|-----------|
| Install and set up the plugin | [Installation Guide](installation.md) |
| Run the test pipeline | [Commands Reference](commands.md) |
| Understand the AI agents | [Agents Guide](agents.md) |
| See what skills are available | [Skills Guide](skills.md) |
| Learn the 7 mandatory rules | [Mandatory Rules](mandatory-rules.md) |
| Understand Rule 0 (method check) | [Rule Zero](rule-zero.md) |
| Know what patterns are banned | [Forbidden Patterns](forbidden-patterns.md) |
| Work with V2 Smart vs V4 MDC apps | [V2 vs V4 Patterns](v2-vs-v4.md) |
| Understand the quality gate | [Quality Gate](quality-gate.md) |
| Fix common problems | [Troubleshooting](troubleshooting.md) |
| See a full end-to-end example | [Walkthrough](walkthrough.md) |

## Plugin Components

| Component | Count | Details |
|-----------|-------|---------|
| Commands | 4 | `/praman-plan`, `/praman-generate`, `/praman-heal`, `/praman-coverage` |
| Agents | 5 | sap-explorer, sap-architect, test-generator, test-healer, code-reviewer |
| Skills | 8 | cli-syntax, sap-authentication, ui5-controls, fiori-elements, odata-testing, navigation, bridge-injection, verification |
| Mandatory Rules | 7 | Import, fixtures, non-UI5, auth isolation, input sequence, dialogs, TSDoc |
| Rule 0 | 1 | Control method verification before every interaction |
| Forbidden Patterns | 19 | Zero-tolerance patterns that fail generated tests |

## Pipeline Overview

```
/praman-plan  →  /praman-generate  →  /praman-heal
       └──── /praman-coverage (runs all three) ────┘
```

Each phase has a user approval gate. The pipeline pauses for your review before proceeding.
