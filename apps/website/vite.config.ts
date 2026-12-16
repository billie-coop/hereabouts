import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite-plus";

// The CLDR release the locale data is built from: the compiler's cldrversion,
// read here rather than imported, since the compiler is a tool, not a package.
const { cldrversion } = JSON.parse(
	readFileSync(
		new URL("../../packages/cldr-compiler/package.json", import.meta.url),
		"utf8",
	),
) as { cldrversion: string };

// Relative base so the build works from any path (e.g. GitHub Pages under /<repo>/).
export default defineConfig({
	base: "./",
	define: { __CLDR_VERSION__: JSON.stringify(cldrversion) },
	plugins: [react(), tailwindcss()],
	// The app chunk holds React, the formatters it uses and the time zone data (~190 KB gzipped);
	// each language's locale data is a separate chunk loaded on demand.
	build: { chunkSizeWarningLimit: 800 },
	test: {
		include: ["src/**/*.test.ts"],
		environment: "node",
	},
});
