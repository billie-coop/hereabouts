import { decimal, decimalToString } from "../../src/decimal";
import {
	checkCatalogs,
	createMessageFormatter,
	createTranslator,
	formatMessage,
	messageArgNames,
	translate,
} from "../../src/messageformat";

test("an unknown format is an error", () => {
	const f = createMessageFormatter({ language: "en" });
	expect(() => formatMessage(f, "{n, number}", [], { n: 1 })).toThrow(
		"Unknown format 'number'",
	);
	expect(() =>
		formatMessage(f, "a {n, plural, other {{x foo}}}", [], { n: 1, x: 2 }),
	).toThrow("Unknown format 'foo'");

	const t = createTranslator({
		source: { count: "There are {n, number} items" },
	});
	expect(() => translate(t, "en", "count", { n: 1 })).toThrow(
		"Unknown format 'number'",
	);
	expect(checkCatalogs(t)).toEqual([
		{
			language: "en",
			key: "count",
			problem: "format",
			detail: "unknown format 'number'",
		},
	]);

	// Listing placeholders doesn't need the formatters.
	expect(messageArgNames("{n, number} on {d, date, short}")).toEqual([
		"d",
		"n",
	]);
});

test("'#' uses a number formatter when there is one", () => {
	// '#' passes the plural's number as a Decimal.
	const f = createMessageFormatter({
		language: "en",
		formatters: { number: (args) => `<${decimalToString(decimal(args[0]))}>` },
	});
	expect(
		formatMessage(f, "{n, plural, one {# item} other {# items}}", [], { n: 3 }),
	).toEqual("<3> items");
	expect(formatMessage(f, "{n, number}", [], { n: 3 })).toEqual("<3>");
});
