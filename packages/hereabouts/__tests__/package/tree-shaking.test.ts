/**
 * Bundle sizes of the built package (run `bun run build` first): importing a function from the
 * root must cost about what importing it from its subpath costs.
 *
 * esbuild tree-shakes the ES modules one statement at a time, but when the importing file is
 * CommonJS (a .js or .ts file in a package whose package.json says `"type": "commonjs"`, npm's
 * default) it wraps every module it reaches in a lazy initializer and keeps any module with a
 * top-level statement it can't prove free of side effects. So the modules the root reaches must
 * have none: mark top-level calls `/*#__PURE__*\/`, and don't read enums at the top level.
 */
import { build } from "esbuild";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { gzipSync } from "zlib";

const ROOT = join(__dirname, "..", "..");
// The workspace's node_modules, where @billie-coop/hereabouts links to this package.
const NODE_MODULES = join(ROOT, "..", "..", "node_modules");

// What a bundle may add on top of the subpath's: esbuild's empty initializers for the modules
// the root re-exports.
const SLACK = 512;

const DECIMAL = `
import { decimalAdd, decimalToString } from '@billie-coop/hereabouts$PATH';
console.log(decimalToString(decimalAdd('0.1', '0.2')));
`;

/** Gzipped size of a minified esbuild bundle of `code`, written to `file` in its own package. */
const bundleSize = async (
	code: string,
	file: string,
	type: "module" | "commonjs",
) => {
	const dir = mkdtempSync(join(tmpdir(), "hereabouts-size-"));
	try {
		writeFileSync(join(dir, "package.json"), JSON.stringify({ type }));
		writeFileSync(join(dir, file), code);
		const result = await build({
			entryPoints: [join(dir, file)],
			bundle: true,
			minify: true,
			format: "esm",
			write: false,
			nodePaths: [NODE_MODULES],
			logLevel: "silent",
		});
		const out = result.outputFiles[0];
		return out ? gzipSync(out.contents, { level: 9 }).length : 0;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
};

const ENTRIES: [file: string, type: "module" | "commonjs"][] = [
	["entry.js", "module"],
	["entry.ts", "commonjs"],
	["entry.js", "commonjs"],
];

test.each(ENTRIES)(
	"decimal functions from the root, %s in a %s package",
	async (file, type) => {
		const root = await bundleSize(DECIMAL.replace("$PATH", ""), file, type);
		const subpath = await bundleSize(
			DECIMAL.replace("$PATH", "/decimal"),
			file,
			type,
		);
		expect(subpath).toBeGreaterThan(1000);
		expect(root).toBeLessThanOrEqual(subpath + SLACK);
	},
);

const RULES = `
import { recurrenceRuleFromString, recurrenceRuleToString } from '@billie-coop/hereabouts/recurrence';
console.log(recurrenceRuleToString(recurrenceRuleFromString('FREQ=DAILY')));
`;

test.each(ENTRIES)(
	"recurrence rules without a zone have no time zone data, %s in a %s package",
	async (file, type) => {
		const plain = await bundleSize(RULES, file, type);
		const inZone = RULES.replace(/FromString/g, "FromStringInZone").replace(
			"'FREQ=DAILY'",
			"'FREQ=DAILY', 'UTC'",
		);
		const zoned = await bundleSize(inZone, file, type);
		expect(plain).toBeGreaterThan(1000);
		// The data is about 30 KB.
		expect(zoned).toBeGreaterThan(plain + 25000);
	},
);

const DATES = `
import {
	isRecurrenceSeries,
	recurrenceAdd,
	recurrenceBetween,
	recurrenceMove,
	recurrenceNext,
	recurrencePrevious,
	recurrenceRemove,
	recurrenceRestore,
	recurrenceSeries,
} from '@billie-coop/hereabouts/recurrence';
const start = { year: 2026, month: 12, day: 24 };
const series = recurrenceSeries({ start, rule: { frequency: 'daily' } });
const id = '2026-12-25';
console.log(
	isRecurrenceSeries(series),
	recurrenceRestore(recurrenceMove(recurrenceRemove(recurrenceAdd(series, start), id), id, start), id),
	recurrenceNext(series, start),
	recurrencePrevious(series, start),
	recurrenceBetween(series, { from: start, before: start }),
);
`;

test.each(ENTRIES)(
	"finding dates without a zone has no time zone data, %s in a %s package",
	async (file, type) => {
		const plain = await bundleSize(DATES, file, type);
		expect(plain).toBeGreaterThan(1000);
		expect(plain).toBeLessThan(10000);
	},
);
