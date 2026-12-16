import { defineConfig } from 'vite-plus';

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
    reporters: ['verbose'],
    coverage: {
      reporter: ['text', 'html'],
      include: ['packages/hereabouts/src/**/*.ts'],
      exclude: ['packages/hereabouts/src/types/**'],
      provider: 'istanbul',
    },
  },
  // Lint keeps what biome.json turned off, and Biome's convention that a name starting
  // with _ is unused on purpose. The other rules turned off here flag code Biome let
  // through on purpose: CLDR's thin and no-break spaces in comments, arrays made at
  // their length, typings loaded with /// <reference>, a file of commented-out code.
  lint: {
    ignorePatterns: [
      'packages/*/etc/**',
      'packages/hereabouts/data/**',
      'packages/hereabouts/locale-json/**',
      '**/autogen.*.ts',
      '**/*.generated.ts',
    ],
    rules: {
      'no-duplicate-enum-values': 'off',
      'no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'no-irregular-whitespace': ['warn', { skipComments: true }],
      'no-new-array': 'off',
      'triple-slash-reference': 'off',
      'no-empty-file': 'off',
      'only-used-in-recursion': 'off',
      'unicorn/prefer-string-starts-ends-with': 'off',
    },
  },
  // Formatting matches what Biome did: JS, TS, JSON and CSS, with package.json keys left
  // in place and double quotes in CSS. Markdown, HTML, YAML and TOML aren't formatted, and
  // the generated files and the locale data are skipped, as before.
  fmt: {
    singleQuote: true,
    printWidth: 100,
    sortPackageJson: false,
    ignorePatterns: [
      '**/*.md',
      '**/*.html',
      '**/*.yml',
      '**/*.yaml',
      '**/*.toml',
      '**/package.json',
      'packages/*/etc/**',
      'packages/hereabouts/data/**',
      'packages/hereabouts/locale-json/**',
      'packages/timezone/src/autogen.zonedata.ts',
      '**/autogen.*.ts',
      '**/*.generated.ts',
      'conformance/*.json',
      'zig/packs/*.json',
    ],
    overrides: [{ files: ['**/*.css'], options: { singleQuote: false } }],
  },
});
