import { test } from 'vitest';

/**
 * Registers a benchmark. Vitest 5 runs benchmarks through the `bench` fixture inside a test, so
 * each one is a test that runs its own benchmark; `bun run bench` (`vp test bench`) reports them.
 */
export const bench = (name: string, fn: () => unknown): void => {
  test(name, async ({ bench }) => {
    await bench(name, fn).run();
  });
};
