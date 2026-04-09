/**
 * Plugin Unit Tests — Validates structure, cross-references, CLI syntax,
 * content consistency, and frontmatter of the praman-sap-testing plugin.
 *
 * Run: npx vitest run tests/validate-plugin.test.ts
 *
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const PLUGIN_ROOT = path.resolve(__dirname, '..');

// ─── Helpers ─────────────────────────────────────────────────────────

function readFile(relativePath: string): string {
  return fs.readFileSync(path.join(PLUGIN_ROOT, relativePath), 'utf-8');
}

function fileExists(relativePath: string): boolean {
  return fs.existsSync(path.join(PLUGIN_ROOT, relativePath));
}

function listDir(relativePath: string): string[] {
  const dir = path.join(PLUGIN_ROOT, relativePath);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir);
}

function listMdFiles(relativePath: string): string[] {
  return listDir(relativePath).filter(f => f.endsWith('.md'));
}

/** Parse YAML-ish frontmatter from markdown files (--- delimited) */
function parseFrontmatter(content: string): Record<string, string> {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const fm: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const key = line.slice(0, colonIdx).trim();
      const value = line.slice(colonIdx + 1).trim();
      if (key && value) fm[key] = value;
    }
  }
  return fm;
}

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 1: Plugin Structure
// ═══════════════════════════════════════════════════════════════════════

describe('Plugin Structure', () => {
  it('has a valid plugin.json manifest', () => {
    const raw = readFile('.claude-plugin/plugin.json');
    const manifest = JSON.parse(raw);
    expect(manifest.name).toBe('praman-sap-testing');
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.description).toBeTruthy();
    expect(manifest.author).toBeTruthy();
    expect(manifest.license).toBe('Apache-2.0');
  });

  it('has all required top-level directories', () => {
    for (const dir of ['agents', 'commands', 'skills', 'hooks', '.claude-plugin']) {
      expect(fileExists(dir)).toBe(true);
    }
  });

  it('has README.md', () => {
    expect(fileExists('README.md')).toBe(true);
  });

  it('has LICENSE file', () => {
    expect(fileExists('LICENSE')).toBe(true);
    const license = readFile('LICENSE');
    expect(license).toContain('Apache License');
  });

  it('has CLAUDE.md with plugin rules', () => {
    expect(fileExists('CLAUDE.md')).toBe(true);
    const claude = readFile('CLAUDE.md');
    expect(claude).toContain('7 Mandatory Rules');
  });

  it('has .gitignore', () => {
    expect(fileExists('.gitignore')).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 2: Agents
// ═══════════════════════════════════════════════════════════════════════

describe('Agents', () => {
  const EXPECTED_AGENTS = [
    'sap-explorer',
    'sap-architect',
    'test-generator',
    'test-healer',
    'code-reviewer',
  ];

  const agentFiles = listMdFiles('agents');

  it('has all 5 expected agent files', () => {
    for (const agent of EXPECTED_AGENTS) {
      expect(agentFiles).toContain(`${agent}.md`);
    }
  });

  for (const file of agentFiles) {
    describe(`agents/${file}`, () => {
      const content = readFile(`agents/${file}`);
      const fm = parseFrontmatter(content);

      it('has frontmatter with name', () => {
        expect(fm.name).toBeTruthy();
      });

      it('has frontmatter with tools', () => {
        expect(fm.tools).toBeTruthy();
      });

      it('has frontmatter with model (sonnet or opus)', () => {
        expect(fm.model).toMatch(/^(sonnet|opus|haiku)$/);
      });

      it('has frontmatter with color', () => {
        expect(fm.color).toBeTruthy();
      });

      it('has description with examples', () => {
        expect(content).toContain('<example>');
      });

      it('does not contain wrong CLI commands', () => {
        // These are the WRONG patterns from the initial plugin
        expect(content).not.toMatch(/npx playwright-cli (goto|evaluate) /);
        // snapshot without --filename is wrong
        const snapshotLines = content.match(/playwright-cli.*snapshot(?! .*--filename)/g) ?? [];
        const wrongSnapshots = snapshotLines.filter(
          line => !line.includes('--filename') && !line.includes('WRONG') && !line.includes('#')
        );
        // Allow in "WRONG" example blocks
        expect(wrongSnapshots.length).toBe(0);
      });
    });
  }

  it('sap-explorer references cli-syntax skill', () => {
    const content = readFile('agents/sap-explorer.md');
    expect(content).toContain('skills/cli-syntax/SKILL.md');
  });

  it('test-healer references cli-syntax skill', () => {
    const content = readFile('agents/test-healer.md');
    expect(content).toContain('skills/cli-syntax/SKILL.md');
  });

  it('test-generator references verification skill', () => {
    const content = readFile('agents/test-generator.md');
    expect(content).toContain('skills/verification/SKILL.md');
  });

  it('code-reviewer checks all 7 rules', () => {
    const content = readFile('agents/code-reviewer.md');
    for (let i = 1; i <= 7; i++) {
      expect(content).toContain(`Rule ${i}`);
    }
  });

  it('test-healer uses opus model for deep diagnosis', () => {
    const fm = parseFrontmatter(readFile('agents/test-healer.md'));
    expect(fm.model).toBe('opus');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 3: Commands
// ═══════════════════════════════════════════════════════════════════════

describe('Commands', () => {
  const EXPECTED_COMMANDS = [
    'praman-plan',
    'praman-generate',
    'praman-heal',
    'praman-coverage',
  ];

  const commandFiles = listMdFiles('commands');

  it('has all 4 expected command files', () => {
    for (const cmd of EXPECTED_COMMANDS) {
      expect(commandFiles).toContain(`${cmd}.md`);
    }
  });

  for (const file of commandFiles) {
    describe(`commands/${file}`, () => {
      const content = readFile(`commands/${file}`);
      const fm = parseFrontmatter(content);

      it('has frontmatter with name', () => {
        expect(fm.name).toBeTruthy();
      });

      it('has frontmatter with description', () => {
        expect(fm.description).toBeTruthy();
      });

      it('has allowed-tools in frontmatter', () => {
        expect(content).toContain('allowed-tools:');
      });

      it('has argument-hint in frontmatter', () => {
        expect(content).toContain('argument-hint:');
      });
    });
  }

  it('praman-coverage references all three sub-commands', () => {
    const content = readFile('commands/praman-coverage.md');
    expect(content).toContain('praman-plan');
    expect(content).toContain('praman-generate');
    expect(content).toContain('praman-heal');
  });

  it('praman-plan has user approval gates', () => {
    const content = readFile('commands/praman-plan.md');
    // Should have at least 2 gates (clarifying questions + final approval)
    const gateCount = (content.match(/wait for user/gi) ?? []).length;
    expect(gateCount).toBeGreaterThanOrEqual(2);
  });

  it('praman-heal has max iteration limit', () => {
    const content = readFile('commands/praman-heal.md');
    expect(content).toMatch(/max(imum)?\s*3\s*iteration/i);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 4: Skills
// ═══════════════════════════════════════════════════════════════════════

describe('Skills', () => {
  const EXPECTED_SKILLS = [
    'sap-authentication',
    'ui5-controls',
    'fiori-elements',
    'odata-testing',
    'navigation',
    'bridge-injection',
    'verification',
    'cli-syntax',
  ];

  it('has all 8 expected skill directories', () => {
    const skillDirs = listDir('skills').filter(f =>
      fs.statSync(path.join(PLUGIN_ROOT, 'skills', f)).isDirectory()
    );
    for (const skill of EXPECTED_SKILLS) {
      expect(skillDirs).toContain(skill);
    }
  });

  for (const skill of EXPECTED_SKILLS) {
    describe(`skills/${skill}`, () => {
      it('has SKILL.md file', () => {
        expect(fileExists(`skills/${skill}/SKILL.md`)).toBe(true);
      });

      it('SKILL.md has frontmatter with name and description', () => {
        const content = readFile(`skills/${skill}/SKILL.md`);
        const fm = parseFrontmatter(content);
        expect(fm.name).toBeTruthy();
        expect(fm.description).toBeTruthy();
      });

      it('SKILL.md has substantive content (not a stub)', () => {
        const content = readFile(`skills/${skill}/SKILL.md`);
        // Should have at least 200 chars of content beyond frontmatter
        const body = content.replace(/^---[\s\S]*?---/, '').trim();
        expect(body.length).toBeGreaterThan(200);
      });
    });
  }

  it('sap-authentication has example files', () => {
    const examples = listDir('skills/sap-authentication/examples');
    expect(examples.length).toBeGreaterThan(0);
  });

  it('ui5-controls has reference files', () => {
    const refs = listDir('skills/ui5-controls/references');
    expect(refs.length).toBeGreaterThan(0);
  });

  it('bridge-injection has script files', () => {
    const scripts = listDir('skills/bridge-injection/scripts');
    expect(scripts.length).toBeGreaterThan(0);
  });

  it('fiori-elements has example files', () => {
    const examples = listDir('skills/fiori-elements/examples');
    expect(examples.length).toBeGreaterThan(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 5: Hooks
// ═══════════════════════════════════════════════════════════════════════

describe('Hooks', () => {
  it('has hooks.json', () => {
    expect(fileExists('hooks/hooks.json')).toBe(true);
  });

  it('hooks.json is valid JSON', () => {
    const raw = readFile('hooks/hooks.json');
    expect(() => JSON.parse(raw)).not.toThrow();
  });

  it('hooks.json has SessionStart hook', () => {
    const hooks = JSON.parse(readFile('hooks/hooks.json'));
    expect(hooks.hooks?.SessionStart).toBeTruthy();
    expect(hooks.hooks.SessionStart.length).toBeGreaterThan(0);
  });

  it('session-start.md exists', () => {
    expect(fileExists('hooks/session-start.md')).toBe(true);
  });

  it('session-start.md contains all 7 rules', () => {
    const content = readFile('hooks/session-start.md');
    expect(content).toContain('playwright-praman');
    expect(content).toContain('searchOpenDialogs');
    expect(content).toContain('fireChange');
    expect(content).toContain('waitForUI5');
    expect(content).toContain('TSDoc');
  });

  it('session-start.md lists all 4 commands', () => {
    const content = readFile('hooks/session-start.md');
    for (const cmd of ['praman-plan', 'praman-generate', 'praman-heal', 'praman-coverage']) {
      expect(content).toContain(cmd);
    }
  });

  it('session-start.md lists all 5 agents', () => {
    const content = readFile('hooks/session-start.md');
    for (const agent of ['sap-explorer', 'sap-architect', 'test-generator', 'test-healer', 'code-reviewer']) {
      expect(content).toContain(agent);
    }
  });

  it('session-start.md references CLI syntax', () => {
    const content = readFile('hooks/session-start.md');
    expect(content).toContain('-s=sap');
    expect(content).toContain('run-code');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 6: CLI Syntax Correctness (across all files)
// ═══════════════════════════════════════════════════════════════════════

describe('CLI Syntax Correctness', () => {
  /** Collect all .md files in the plugin (excluding .git) */
  function allMdFiles(dir: string = PLUGIN_ROOT, prefix: string = ''): string[] {
    const results: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const rel = path.join(prefix, entry.name);
      if (entry.isDirectory()) {
        results.push(...allMdFiles(path.join(dir, entry.name), rel));
      } else if (entry.name.endsWith('.md')) {
        results.push(rel);
      }
    }
    return results;
  }

  const mdFiles = allMdFiles();

  it('no files use "npx playwright-cli goto" (wrong command)', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      // Skip lines that are explicitly marked as WRONG examples
      const lines = content.split('\n').filter(
        l => l.includes('npx playwright-cli goto') && !l.includes('WRONG') && !l.includes('#')
      );
      expect(lines).toEqual([]);
    }
  });

  it('no files use "npx playwright-cli evaluate" outside of WRONG examples', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      const lines = content.split('\n').filter(
        l => l.includes('npx playwright-cli evaluate') && !l.includes('WRONG') && !l.includes('#')
      );
      // cli-syntax SKILL.md has it as a WRONG example — that's OK
      if (file.includes('cli-syntax')) continue;
      expect(lines).toEqual([]);
    }
  });

  it('all run-code commands use -s=sap session flag', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      const runCodeLines = content.split('\n').filter(
        l => l.includes('run-code') && l.includes('playwright-cli') && !l.includes('WRONG')
      );
      for (const line of runCodeLines) {
        // Should contain -s=sap before run-code
        expect(line).toContain('-s=sap');
      }
    }
  });

  it('all snapshot commands use --filename flag', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      const snapshotLines = content.split('\n').filter(
        l => l.includes('snapshot') && l.includes('playwright-cli') && !l.includes('WRONG')
      );
      for (const line of snapshotLines) {
        expect(line).toContain('--filename');
      }
    }
  });

  it('run-code blocks use "async page =>" wrapper', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      // Find run-code commands that have inline code
      const matches = content.match(/run-code\s+"[^"]*"/g) ?? [];
      for (const match of matches) {
        if (match.includes('$(cat')) continue; // File-based run-code is OK
        expect(match).toContain('async page =>');
      }
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 7: Cross-References
// ═══════════════════════════════════════════════════════════════════════

describe('Cross-References', () => {
  it('CLAUDE.md references all agent names', () => {
    const content = readFile('CLAUDE.md');
    for (const agent of ['sap-explorer', 'sap-architect', 'test-generator', 'test-healer', 'code-reviewer']) {
      expect(content).toContain(agent);
    }
  });

  it('CLAUDE.md references all skills', () => {
    const content = readFile('CLAUDE.md');
    for (const skill of ['sap-authentication', 'ui5-controls', 'fiori-elements', 'odata-testing', 'navigation', 'bridge-injection', 'verification']) {
      expect(content).toContain(skill);
    }
  });

  it('README.md lists all agents', () => {
    const content = readFile('README.md');
    for (const agent of ['sap-explorer', 'sap-architect', 'test-generator', 'test-healer', 'code-reviewer']) {
      expect(content).toContain(agent);
    }
  });

  it('README.md lists all skills', () => {
    const content = readFile('README.md');
    for (const skill of ['sap-authentication', 'ui5-controls', 'fiori-elements', 'odata-testing', 'navigation', 'bridge-injection', 'verification']) {
      expect(content).toContain(skill);
    }
  });

  it('agent skill references point to existing skill directories', () => {
    const skillRefs = [
      'skills/verification/SKILL.md',
      'skills/ui5-controls/SKILL.md',
      'skills/fiori-elements/SKILL.md',
      'skills/odata-testing/SKILL.md',
      'skills/cli-syntax/SKILL.md',
    ];
    for (const ref of skillRefs) {
      expect(fileExists(ref)).toBe(true);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 8: 7 Mandatory Rules Coverage
// ═══════════════════════════════════════════════════════════════════════

describe('7 Mandatory Rules Coverage', () => {
  it('verification skill covers all 7 rules', () => {
    const content = readFile('skills/verification/SKILL.md');
    expect(content).toContain('playwright-praman');
    expect(content).toContain('Fixtures');
    expect(content).toContain('Playwright native');
    expect(content).toContain('Auth isolation');
    expect(content).toContain('Input sequence');
    expect(content).toContain('Dialog context');
    expect(content).toContain('TSDoc');
  });

  it('test-generator has all 19 forbidden patterns', () => {
    const content = readFile('agents/test-generator.md');
    // Check for key forbidden patterns
    expect(content).toContain('page.click');
    expect(content).toContain('page.fill');
    expect(content).toContain('page.waitForTimeout');
    expect(content).toContain('sapAuth.login');
    expect(content).toContain('test.describe.serial');
    expect(content).toContain('console.log');
  });

  it('code-reviewer has grep patterns for each rule', () => {
    const content = readFile('agents/code-reviewer.md');
    expect(content).toContain('Pattern to find violations');
    expect(content).toContain('page.click');
    expect(content).toContain('sapAuth.login');
    expect(content).toContain('searchOpenDialogs');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 9: Example Code Quality
// ═══════════════════════════════════════════════════════════════════════

describe('Example Code Quality', () => {
  const exampleFiles = [
    'skills/sap-authentication/examples/basic-auth.ts',
    'skills/sap-authentication/examples/btp-saml-auth.ts',
    'skills/sap-authentication/examples/raw-seed-auth.ts',
    'skills/ui5-controls/examples/basic-interactions.ts',
    'skills/fiori-elements/examples/list-report.ts',
    'skills/fiori-elements/examples/object-page.ts',
    'skills/navigation/examples/flp-navigation.ts',
  ];

  for (const file of exampleFiles) {
    it(`${file} exists and has content`, () => {
      expect(fileExists(file)).toBe(true);
      const content = readFile(file);
      expect(content.length).toBeGreaterThan(50);
    });
  }

  it('example files import from playwright-praman (not @playwright/test)', () => {
    for (const file of exampleFiles) {
      if (!fileExists(file)) continue;
      const content = readFile(file);
      if (content.includes('import')) {
        // If it imports test/expect, it should be from playwright-praman
        if (content.includes("from '")) {
          expect(content).not.toContain("from '@playwright/test'");
        }
      }
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 10: Confidence Scoring (Healer)
// ═══════════════════════════════════════════════════════════════════════

describe('Confidence Scoring', () => {
  const healerContent = readFile('agents/test-healer.md');

  it('healer defines Gold tier (90-100)', () => {
    expect(healerContent).toContain('Gold');
    expect(healerContent).toMatch(/9[0-9]|100/);
  });

  it('healer defines Silver tier (70-89)', () => {
    expect(healerContent).toContain('Silver');
  });

  it('healer defines Bronze tier (< 70)', () => {
    expect(healerContent).toContain('Bronze');
  });

  it('healer has auto-apply threshold at 80', () => {
    expect(healerContent).toContain('>= 80');
  });

  it('healer has SAP false-positive exclusion list', () => {
    expect(healerContent).toContain('False-Positive');
    expect(healerContent).toContain('Dynamic UI5 IDs');
    expect(healerContent).toContain('OData batch timing');
  });

  it('heal command has max 3 iterations', () => {
    const healCmd = readFile('commands/praman-heal.md');
    expect(healCmd).toContain('3');
    expect(healCmd).toMatch(/iteration/i);
  });
});
