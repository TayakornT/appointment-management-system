// Runs one group of test cases and prints a table with the expected and actual results.
//   node scripts/test-table.js integration    or    node scripts/test-table.js quality
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GROUPS = {
  integration: ['INTEGRATION TESTS', [['MOD', '1. Connected modules'], ['AUTH', '2. Authentication'], ['ROLE', '3. Authorization'], ['DB', '4. Database operations']]],
  quality: ['TESTS OF PHASE 5', [['FUNC', '1. Application functions'], ['API', '2. API endpoints'], ['BUG', '3. Fixed bugs'], ['SEC', '4. Security controls'], ['DATA', '5. Data integrity']]],
};
const group = process.argv[2];
if (!GROUPS[group]) throw new Error('Use: node scripts/test-table.js integration or quality');
const [heading, AREAS] = GROUPS[group];
const backend = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const folder = mkdtempSync(path.join(tmpdir(), 'integration-'));
const file = path.join(folder, 'results.jsonl');
writeFileSync(file, '');
const run = spawnSync(process.execPath, ['--test', `test/${group}/${group}.test.js`], { cwd: backend, env: { ...process.env, CASES_FILE: file }, encoding: 'utf8' });
const results = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
rmSync(folder, { recursive: true });

const show = (value) => (Array.isArray(value) ? value.map(show).join(', ') : String(value));
console.log(`${heading}, ${new Date().toLocaleString('en-GB')}`);
const summary = [];
for (const [code, title] of AREAS) {
  const area = results.filter((r) => r.id.startsWith(`${code}-`));
  const passed = area.filter((r) => r.passed).length;
  summary.push(`${title.padEnd(28)}${String(passed).padStart(4)} of ${area.length} passed`);
  console.log(`\n${title}\n`);
  for (const r of area) console.log(`  ${r.passed ? 'PASS' : 'FAIL'}  ${r.id}  ${r.title}\n        Expected: ${show(r.expected)}\n        Actual:   ${show(r.actual)}`);
}
console.log(`\nSUMMARY\n\n${summary.join('\n')}`);
const passed = results.filter((r) => r.passed).length;
if (run.status !== 0) console.log(`\nDetails:\n${`${run.stdout}\n${run.stderr}`.slice(-4000)}`);
console.log(`\n${passed} of ${results.length} test cases passed.${run.status !== 0 && passed === results.length ? ' FAIL: the tests did not finish.' : ''}`);
process.exitCode = run.status === 0 ? 0 : 1;
