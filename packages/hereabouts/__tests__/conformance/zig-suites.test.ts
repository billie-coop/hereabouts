import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const ZIG = join(__dirname, '../../../../zig');

// `zig build test` runs only the suites zig/build.zig names, so a test file it doesn't name never
// runs. Each file in zig/test must be a conformance suite (in `suites`) or a test of its own
// (`test/<name>.zig` in build.zig).
test('every Zig test file runs under zig build test', () => {
  const build = readFileSync(join(ZIG, 'build.zig'), 'utf-8');
  const list = build.match(/const suites = \[_\]\[\]const u8\{([^}]*)\}/);
  expect(list).not.toBeNull();
  const suites = new Set(
    [...(list?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]?.replace(/-/g, '_')),
  );
  const unwired = readdirSync(join(ZIG, 'test'))
    .filter((f) => f.endsWith('.zig'))
    .map((f) => f.slice(0, -4))
    .filter((name) => !suites.has(name) && !build.includes(`"test/${name}.zig"`));
  expect(unwired).toEqual([]);
});
