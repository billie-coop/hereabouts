/**
 * The README's table for code coming from cldr-engine 1.x names functions that exist.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');
const README = readFileSync(join(ROOT, '..', '..', 'README.md'), 'utf8');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

/** Every name the package exports, from the root and each subpath. */
const exportedNames = async (): Promise<Set<string>> => {
  const names = new Set<string>();
  for (const value of Object.values(pkg.exports as Record<string, { module?: string }>)) {
    if (typeof value === 'object' && value.module) {
      const src = value.module.replace('./dist/esm/', './src/').replace(/\.js$/, '.ts');
      for (const name of Object.keys(await import(join(ROOT, src)))) {
        names.add(name);
      }
    }
  }
  return names;
};

test('the 1.x table names exported functions', async () => {
  const section = README.split('### Coming from 1.x')[1]?.split("\nWhat's gone")[0] ?? '';
  const rows = section.split('\n').filter((line) => line.startsWith('| `'));
  expect(rows.length).toBeGreaterThan(10);

  const exported = await exportedNames();
  const missing: string[] = [];
  for (const row of rows) {
    const hereabouts = row.split(' | ')[1] ?? '';
    // Function calls, not method calls on the convenience object (`.get(`).
    for (const call of hereabouts.match(/[.\w]+\(/g) ?? []) {
      const name = call.slice(0, -1);
      if (name.indexOf('.') === -1 && !exported.has(name)) {
        missing.push(name);
      }
    }
  }
  expect(missing).toEqual([]);
});
