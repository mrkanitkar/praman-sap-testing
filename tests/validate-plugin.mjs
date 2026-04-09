#!/usr/bin/env node
/**
 * Plugin Validation Script — Validates structure, cross-references, CLI syntax,
 * content consistency, and frontmatter of the praman-sap-testing plugin.
 *
 * Run: node tests/validate-plugin.mjs
 *
 * @license Apache-2.0
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..');

// ─── Test Runner ─────────────────────────────────────────────────────

let passed = 0;
let failed = 0;
let currentSuite = '';
const failures = [];

function describe(name, fn) { currentSuite = name; fn(); }
function it(name, fn) {
  try {
    fn();
    passed++;
    process.stdout.write('\x1b[32m.\x1b[0m');
  } catch (e) {
    failed++;
    process.stdout.write('\x1b[31mF\x1b[0m');
    failures.push({ suite: currentSuite, test: name, error: e.message });
  }
}

function expect(actual) {
  return {
    toBe(expected) { if (actual !== expected) throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); },
    toBeTruthy() { if (!actual) throw new Error(`Expected truthy, got ${JSON.stringify(actual)}`); },
    toContain(str) { if (typeof actual === 'string' && !actual.includes(str)) throw new Error(`Expected string to contain "${str}"`); if (Array.isArray(actual) && !actual.includes(str)) throw new Error(`Expected array to contain "${str}"`); },
    toMatch(re) { if (!re.test(actual)) throw new Error(`Expected "${actual}" to match ${re}`); },
    toEqual(expected) { if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); },
    toBeGreaterThan(n) { if (actual <= n) throw new Error(`Expected ${actual} > ${n}`); },
    toBeGreaterThanOrEqual(n) { if (actual < n) throw new Error(`Expected ${actual} >= ${n}`); },
    not: {
      toThrow() { /* already didn't throw if we got here */ },
      toContain(str) { if (typeof actual === 'string' && actual.includes(str)) throw new Error(`Expected string NOT to contain "${str}"`); },
      toMatch(re) { if (re.test(actual)) throw new Error(`Expected "${actual}" NOT to match ${re}`); },
    },
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────

function readFile(relativePath) {
  return fs.readFileSync(path.join(PLUGIN_ROOT, relativePath), 'utf-8');
}
function fileExists(relativePath) {
  return fs.existsSync(path.join(PLUGIN_ROOT, relativePath));
}
function listDir(relativePath) {
  const dir = path.join(PLUGIN_ROOT, relativePath);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir);
}
function listMdFiles(relativePath) {
  return listDir(relativePath).filter(f => f.endsWith('.md'));
}
function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const fm = {};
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
function allMdFiles(dir = PLUGIN_ROOT, prefix = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'tests') continue;
    const rel = path.join(prefix, entry.name);
    if (entry.isDirectory()) results.push(...allMdFiles(path.join(dir, entry.name), rel));
    else if (entry.name.endsWith('.md')) results.push(rel);
  }
  return results;
}

console.log('\n\x1b[1mPraman SAP Testing Plugin — Validation Suite\x1b[0m\n');

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 1: Plugin Structure
// ═══════════════════════════════════════════════════════════════════════

describe('Plugin Structure', () => {
  it('has a valid plugin.json manifest', () => {
    const manifest = JSON.parse(readFile('.claude-plugin/plugin.json'));
    expect(manifest.name).toBe('praman-sap-testing');
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.description).toBeTruthy();
    expect(manifest.license).toBe('Apache-2.0');
  });
  it('has all required directories', () => {
    for (const dir of ['agents', 'commands', 'skills', 'hooks', '.claude-plugin']) {
      expect(fileExists(dir)).toBe(true);
    }
  });
  it('has README.md', () => { expect(fileExists('README.md')).toBe(true); });
  it('has LICENSE', () => { expect(readFile('LICENSE')).toContain('Apache License'); });
  it('has CLAUDE.md with 7 rules', () => { expect(readFile('CLAUDE.md')).toContain('7 Mandatory Rules'); });
  it('has .gitignore', () => { expect(fileExists('.gitignore')).toBe(true); });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 2: Agents
// ═══════════════════════════════════════════════════════════════════════

describe('Agents', () => {
  const EXPECTED = ['sap-explorer', 'sap-architect', 'test-generator', 'test-healer', 'code-reviewer'];
  const agentFiles = listMdFiles('agents');

  it('has all 5 agent files', () => {
    for (const a of EXPECTED) expect(agentFiles).toContain(`${a}.md`);
  });

  for (const file of agentFiles) {
    const content = readFile(`agents/${file}`);
    const fm = parseFrontmatter(content);
    it(`${file} has name in frontmatter`, () => { expect(fm.name).toBeTruthy(); });
    it(`${file} has tools in frontmatter`, () => { expect(fm.tools).toBeTruthy(); });
    it(`${file} has model (sonnet/opus)`, () => { expect(fm.model).toMatch(/^(sonnet|opus|haiku)$/); });
    it(`${file} has valid color (blue/cyan/green/yellow/magenta/red)`, () => {
      expect(fm.color).toMatch(/^(blue|cyan|green|yellow|magenta|red)$/);
    });
    it(`${file} has tools as JSON array`, () => { expect(content).toMatch(/tools:\s*\[/); });
    it(`${file} does NOT list WebFetch (use Bash for CLI)`, () => {
      expect(content).not.toContain('WebFetch');
    });
    it(`${file} has examples`, () => { expect(content).toContain('<example>'); });
  }

  it('sap-explorer refs cli-syntax skill', () => { expect(readFile('agents/sap-explorer.md')).toContain('skills/cli-syntax/SKILL.md'); });
  it('test-healer refs cli-syntax skill', () => { expect(readFile('agents/test-healer.md')).toContain('skills/cli-syntax/SKILL.md'); });
  it('test-generator refs verification skill', () => { expect(readFile('agents/test-generator.md')).toContain('skills/verification/SKILL.md'); });
  it('code-reviewer checks all 7 rules', () => {
    const c = readFile('agents/code-reviewer.md');
    for (let i = 1; i <= 7; i++) expect(c).toContain(`Rule ${i}`);
  });
  it('test-healer uses opus model', () => {
    expect(parseFrontmatter(readFile('agents/test-healer.md')).model).toBe('opus');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 3: Commands
// ═══════════════════════════════════════════════════════════════════════

describe('Commands', () => {
  const EXPECTED = ['praman-plan', 'praman-generate', 'praman-heal', 'praman-coverage'];
  const cmdFiles = listMdFiles('commands');

  it('has all 4 command files', () => {
    for (const c of EXPECTED) expect(cmdFiles).toContain(`${c}.md`);
  });

  for (const file of cmdFiles) {
    const content = readFile(`commands/${file}`);
    it(`${file} has description in frontmatter`, () => { expect(content).toContain('description:'); });
    it(`${file} has allowed-tools`, () => { expect(content).toContain('allowed-tools:'); });
    it(`${file} has argument-hint`, () => { expect(content).toContain('argument-hint:'); });
    it(`${file} does NOT have name field (not in Cowork schema)`, () => {
      expect(Object.keys(parseFrontmatter(content))).not.toContain('name');
    });
  }

  it('praman-coverage refs all sub-commands', () => {
    const c = readFile('commands/praman-coverage.md');
    expect(c).toContain('praman-plan'); expect(c).toContain('praman-generate'); expect(c).toContain('praman-heal');
  });
  it('praman-plan has user approval gates', () => {
    expect((readFile('commands/praman-plan.md').match(/wait for user/gi) ?? []).length).toBeGreaterThanOrEqual(2);
  });
  it('praman-heal has max 3 iterations', () => {
    expect(readFile('commands/praman-heal.md')).toMatch(/3.*iteration|iteration.*3/i);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 4: Skills
// ═══════════════════════════════════════════════════════════════════════

describe('Skills', () => {
  const EXPECTED = ['sap-authentication', 'ui5-controls', 'fiori-elements', 'odata-testing', 'navigation', 'bridge-injection', 'verification', 'cli-syntax'];

  it('has all 8 skill directories', () => {
    const dirs = listDir('skills').filter(f => fs.statSync(path.join(PLUGIN_ROOT, 'skills', f)).isDirectory());
    for (const s of EXPECTED) expect(dirs).toContain(s);
  });

  for (const skill of EXPECTED) {
    it(`${skill} has SKILL.md`, () => { expect(fileExists(`skills/${skill}/SKILL.md`)).toBe(true); });
    it(`${skill} has frontmatter with name`, () => {
      const fm = parseFrontmatter(readFile(`skills/${skill}/SKILL.md`));
      expect(fm.name).toBeTruthy();
    });
    it(`${skill} has version in frontmatter`, () => {
      expect(readFile(`skills/${skill}/SKILL.md`)).toContain('version:');
    });
    it(`${skill} description uses trigger phrase pattern`, () => {
      expect(readFile(`skills/${skill}/SKILL.md`)).toMatch(/This skill should be used when/i);
    });
    it(`${skill} has substantive content (>200 chars)`, () => {
      const body = readFile(`skills/${skill}/SKILL.md`).replace(/^---[\s\S]*?---/, '').trim();
      expect(body.length).toBeGreaterThan(200);
    });
  }

  it('sap-auth has examples', () => { expect(listDir('skills/sap-authentication/examples').length).toBeGreaterThan(0); });
  it('ui5-controls has references', () => { expect(listDir('skills/ui5-controls/references').length).toBeGreaterThan(0); });
  it('bridge-injection has scripts', () => { expect(listDir('skills/bridge-injection/scripts').length).toBeGreaterThan(0); });
  it('fiori-elements has examples', () => { expect(listDir('skills/fiori-elements/examples').length).toBeGreaterThan(0); });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 5: Hooks
// ═══════════════════════════════════════════════════════════════════════

describe('Hooks', () => {
  it('hooks.json exists and is valid JSON', () => {
    const hooks = JSON.parse(readFile('hooks/hooks.json'));
    // Cowork schema: flat structure { "SessionStart": [...] } (no outer "hooks" wrapper)
    expect(hooks.SessionStart).toBeTruthy();
  });
  it('session-start.md exists', () => { expect(fileExists('hooks/session-start.md')).toBe(true); });
  it('session-start lists all commands', () => {
    const c = readFile('hooks/session-start.md');
    for (const cmd of ['praman-plan', 'praman-generate', 'praman-heal', 'praman-coverage']) expect(c).toContain(cmd);
  });
  it('session-start lists all agents', () => {
    const c = readFile('hooks/session-start.md');
    for (const a of ['sap-explorer', 'sap-architect', 'test-generator', 'test-healer', 'code-reviewer']) expect(c).toContain(a);
  });
  it('session-start refs CLI syntax', () => {
    const c = readFile('hooks/session-start.md');
    expect(c).toContain('-s=sap'); expect(c).toContain('run-code');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 6: CLI Syntax Correctness
// ═══════════════════════════════════════════════════════════════════════

describe('CLI Syntax Correctness', () => {
  const mdFiles = allMdFiles();

  it('no "npx playwright-cli goto" outside WRONG examples', () => {
    for (const file of mdFiles) {
      const lines = readFile(file).split('\n').filter(
        l => l.includes('npx playwright-cli goto') && !l.includes('WRONG') && !l.includes('#')
      );
      expect(lines).toEqual([]);
    }
  });

  /**
   * Helper: filter CLI command lines, skipping lines preceded by "# WRONG" comments.
   * The WRONG marker may appear on the line itself OR on the comment line directly above.
   */
  function filterCliLines(content, predicate) {
    const allLines = content.split('\n');
    const result = [];
    for (let i = 0; i < allLines.length; i++) {
      const line = allLines[i];
      if (!predicate(line)) continue;
      // Skip if line itself or the preceding comment contains WRONG
      if (line.includes('WRONG')) continue;
      const prev = i > 0 ? allLines[i - 1] : '';
      if (prev.includes('WRONG')) continue;
      result.push(line);
    }
    return result;
  }

  it('all run-code commands use a session flag (-s=)', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      const lines = filterCliLines(content,
        l => l.trimStart().startsWith('playwright-cli') && l.includes('run-code')
      );
      for (const line of lines) expect(line).toMatch(/-s=/);
    }
  });

  it('all snapshot commands use --filename', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      // Match actual "snapshot" subcommand — strip trailing comments before checking
      const lines = filterCliLines(content, l => {
        const code = l.split('#')[0]; // remove inline comments
        return /^\s*playwright-cli\s.*\bsnapshot\b/.test(code);
      });
      for (const line of lines) expect(line).toContain('--filename');
    }
  });

  it('run-code inline blocks use "async page =>" wrapper', () => {
    for (const file of mdFiles) {
      const content = readFile(file);
      const allLines = content.split('\n');
      for (let i = 0; i < allLines.length; i++) {
        const line = allLines[i];
        const inlineMatch = line.match(/run-code\s+"([^"]{5,})"/);
        if (!inlineMatch) continue;
        // Skip WRONG examples
        if (line.includes('WRONG')) continue;
        const prev = i > 0 ? allLines[i - 1] : '';
        if (prev.includes('WRONG')) continue;
        // Skip $(cat ...) file refs
        if (inlineMatch[1].includes('$(cat')) continue;
        expect(inlineMatch[1]).toContain('async page =>');
      }
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 7: Cross-References
// ═══════════════════════════════════════════════════════════════════════

describe('Cross-References', () => {
  it('CLAUDE.md refs all agents', () => {
    const c = readFile('CLAUDE.md');
    for (const a of ['sap-explorer', 'sap-architect', 'test-generator', 'test-healer', 'code-reviewer']) expect(c).toContain(a);
  });
  it('README refs all agents', () => {
    const c = readFile('README.md');
    for (const a of ['sap-explorer', 'sap-architect', 'test-generator', 'test-healer', 'code-reviewer']) expect(c).toContain(a);
  });
  it('agent skill refs point to existing files', () => {
    for (const ref of ['skills/verification/SKILL.md', 'skills/ui5-controls/SKILL.md', 'skills/cli-syntax/SKILL.md']) {
      expect(fileExists(ref)).toBe(true);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 8: 7 Mandatory Rules + Confidence Scoring
// ═══════════════════════════════════════════════════════════════════════

describe('7 Mandatory Rules + Confidence Scoring', () => {
  it('verification skill covers all 7 rules', () => {
    const c = readFile('skills/verification/SKILL.md');
    expect(c).toContain('playwright-praman'); expect(c).toContain('Fixtures');
    expect(c).toContain('Auth isolation'); expect(c).toContain('Dialog context');
  });
  it('test-generator has forbidden patterns table', () => {
    const c = readFile('agents/test-generator.md');
    // Table uses regex-escaped patterns (page\.click\() — check for those
    expect(c).toContain('page\\.click'); expect(c).toContain('page\\.waitForTimeout');
    expect(c).toContain('sapAuth\\.login'); expect(c).toContain('console\\.log');
  });
  it('healer has Gold/Silver/Bronze tiers', () => {
    const c = readFile('agents/test-healer.md');
    expect(c).toContain('Gold'); expect(c).toContain('Silver'); expect(c).toContain('Bronze');
  });
  it('healer auto-applies at >= 80', () => { expect(readFile('agents/test-healer.md')).toContain('>= 80'); });
  it('healer has SAP false-positive list', () => {
    const c = readFile('agents/test-healer.md');
    expect(c).toContain('Dynamic UI5 IDs'); expect(c).toContain('OData batch timing');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// TEST SUITE 9: Example Files
// ═══════════════════════════════════════════════════════════════════════

describe('Example Files', () => {
  const examples = [
    'skills/sap-authentication/examples/basic-auth.ts',
    'skills/ui5-controls/examples/basic-interactions.ts',
    'skills/fiori-elements/examples/list-report.ts',
    'skills/navigation/examples/flp-navigation.ts',
  ];
  for (const file of examples) {
    it(`${file} exists with content`, () => {
      expect(fileExists(file)).toBe(true);
      expect(readFile(file).length).toBeGreaterThan(50);
    });
  }
  it('examples import from playwright-praman', () => {
    for (const file of examples) {
      if (!fileExists(file)) continue;
      const c = readFile(file);
      if (c.includes("from '")) expect(c).not.toContain("from '@playwright/test'");
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════
// Results
// ═══════════════════════════════════════════════════════════════════════

console.log('\n');
if (failures.length > 0) {
  console.log(`\x1b[31m\n${failures.length} FAILURES:\x1b[0m\n`);
  for (const f of failures) {
    console.log(`  \x1b[31m✗\x1b[0m [${f.suite}] ${f.test}`);
    console.log(`    ${f.error}\n`);
  }
}
console.log(`\x1b[1mResults: \x1b[32m${passed} passed\x1b[0m, \x1b[31m${failed} failed\x1b[0m, ${passed + failed} total\n`);
process.exit(failed > 0 ? 1 : 0);
