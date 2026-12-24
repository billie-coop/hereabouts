import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { FUNCTIONS, TYPES } from "./api";

// Read, not imported: it isn't one of the package's exports.
const report = readFileSync(
	new URL(
		"../../../../packages/hereabouts/etc/hereabouts-recurrence.api.md",
		import.meta.url,
	),
	"utf8",
);

// The report as the docs write it: no `readonly`, no `<T extends …>` and no comments. API
// Extractor ends its lines with \r\n.
const code = report
	.replace(/\r/g, "")
	.replace(/^ *\/\/.*\n/gm, "")
	.replace(/readonly /g, "")
	.replace(/<T extends [^>=]+(?: = [^>]+)?>/g, "<T>")
	.replace(/<S extends RecurrenceSeries \| RecurrenceSeriesInZone>/g, "");

test("the docs have every function, with its signature", () => {
	const exported = [
		...code.matchAll(/export const (\w+): (?:<T>)?(.+) => (.+);/g),
		...code.matchAll(/export function (\w+)(?:<T>)?(.+): (.+);/g),
	].map(([, name, args, result]) => `${name}${args}: ${result}`);
	expect(exported.length).toBeGreaterThan(0);
	expect(
		FUNCTIONS.flatMap(([, all]) => all)
			.map((f) => f.name + f.signature)
			.sort(),
	).toEqual(exported.sort());
});

test("the docs have every type, with its fields", () => {
	const interfaces = [
		...code.matchAll(
			/export interface ([\w<>]+)(?: extends ([\w<>]+))? \{\n([\s\S]*?)\n\}/g,
		),
	].map(([, name, and, body]) => ({
		name,
		and,
		is: undefined,
		fields: [
			...body
				.replace(/\{\s+(\[id: string\]: T);\s+\}/, "{ $1 }")
				.matchAll(/^\s+(\w+\??): (.+);$/gm),
		]
			.map(([, field, type]) => `${field}: ${type}`)
			.sort(),
	}));
	const aliases = [
		...code.matchAll(/export type ([\w<>]+) = ([\s\S]+?);\n\n/g),
	].map(([, name, is]) => ({
		name,
		and: undefined,
		// On one line, without the fields that are there to be left out
		is: is
			.replace(/\w+\?: undefined;/g, "")
			.replace(/\s+/g, " ")
			.replace(/; \}/g, " }"),
		fields: undefined,
	}));
	const byName = (a: { name: string }, b: { name: string }) =>
		a.name < b.name ? -1 : 1;
	expect(interfaces.length).toBeGreaterThan(0);
	expect(
		TYPES.flatMap(([, all]) => all)
			.map(({ name, and, is, fields }) => ({
				name,
				and,
				is,
				fields: fields?.map(([field, type]) => `${field}: ${type}`).sort(),
			}))
			.sort(byName),
	).toEqual([...interfaces, ...aliases].sort(byName));
	// Nothing in the report is of a kind these two tests don't look at.
	expect(code.match(/^export /gm)?.length).toEqual(
		FUNCTIONS.flatMap(([, all]) => all).length +
			TYPES.flatMap(([, all]) => all).length,
	);
});
