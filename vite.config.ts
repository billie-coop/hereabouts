import { defineConfig } from "vite-plus";

export default defineConfig({
	test: {
		projects: ["packages/*", "apps/*"],
		reporters: ["verbose"],
		coverage: {
			reporter: ["text", "html"],
			include: ["packages/hereabouts/src/**/*.ts"],
			exclude: ["packages/hereabouts/src/types/**"],
			provider: "istanbul",
		},
	},
	// Lint keeps what biome.json turned off, and Biome's convention that a name
	// starting with _ is unused on purpose. The other rules turned off here flag
	// code Biome let through on purpose: CLDR's thin and no-break spaces in
	// comments, arrays made at their length, typings loaded with
	// /// <reference>, a file of commented-out code.
	lint: {
		ignorePatterns: [
			"packages/*/etc/**",
			"packages/hereabouts/data/**",
			"packages/hereabouts/locale-json/**",
			"**/autogen.*.ts",
			"**/*.generated.ts",
		],
		rules: {
			"no-duplicate-enum-values": "off",
			"no-unused-vars": [
				"warn",
				{
					argsIgnorePattern: "^_",
					varsIgnorePattern: "^_",
					caughtErrorsIgnorePattern: "^_",
				},
			],
			"no-irregular-whitespace": ["warn", { skipComments: true }],
			"no-new-array": "off",
			"triple-slash-reference": "off",
			"no-empty-file": "off",
			"only-used-in-recursion": "off",
			"unicorn/prefer-string-starts-ends-with": "off",
		},
	},
	// The co-op's code style (github.com/billie-coop/oss): tabs, double quotes,
	// semicolons, trailing commas, lines up to 80 characters. Oxfmt's default
	// width is 100, so 80 is set here. JS, TS, JSON and CSS are formatted, with
	// package.json keys left in place. Markdown, HTML, YAML and TOML aren't,
	// and the generated files, the locale data and the deploy records
	// charlotte writes are skipped.
	fmt: {
		useTabs: true,
		semi: true,
		trailingComma: "all",
		printWidth: 80,
		sortPackageJson: false,
		// Shown on the docs site, where code has two spaces and single quotes.
		overrides: [
			{
				files: ["apps/website/src/recurrence/examples/*.ts"],
				options: { useTabs: false, singleQuote: true, printWidth: 102 },
			},
		],
		ignorePatterns: [
			"**/*.md",
			"**/*.html",
			"**/*.yml",
			"**/*.yaml",
			"**/*.toml",
			".charlotte/deploys/**",
			"packages/*/etc/**",
			"packages/hereabouts/data/**",
			"packages/hereabouts/locale-json/**",
			"packages/timezone/src/autogen.zonedata.ts",
			"**/autogen.*.ts",
			"**/*.generated.ts",
			"conformance/*.json",
			"zig/packs/*.json",
		],
	},
});
