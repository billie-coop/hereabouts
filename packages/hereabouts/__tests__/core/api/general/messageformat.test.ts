import { messageFormatter } from "../../../../src/core";
import {
	formatMessage,
	type MessageArg,
	messageFormatterToString,
} from "../../../../src/messageformat";
import { generalApi } from "../../_helpers";

const formatters = {
	foo: (args: MessageArg[], options: string[]): string =>
		options[0] === "upper" ? args[0].toUpperCase() : args[0].toLowerCase(),
};

test("basic formatter", () => {
	const api = generalApi("en");
	const f = messageFormatter(api, { formatters });

	expect(formatMessage(f, "{0}", ["Hello"], {})).toEqual("Hello");
	expect(formatMessage(f, "{0 foo upper}", ["Hello"], {})).toEqual("HELLO");
	expect(formatMessage(f, "{0 foo lower}", ["Hello"], {})).toEqual("hello");

	for (let i = 0; i < 10; i++) {
		expect(formatMessage(f, "{0}", ["Hello"], {})).toEqual("Hello");
	}

	expect(messageFormatterToString(f)).toContain("cached=3");

	expect(
		formatMessage(f, "{0 plural one {# item} other {# items}}", [0], {}),
	).toEqual("0 items");
	expect(
		formatMessage(f, "{0 plural one {# item} other {# items}}", [1], {}),
	).toEqual("1 item");
	expect(
		formatMessage(f, "{0 plural one {# item} other {# items}}", [2], {}),
	).toEqual("2 items");

	expect(messageFormatterToString(f)).toContain("cached=4");
});

test("locale number, date and time formats", () => {
	const en = messageFormatter(generalApi("en"));
	const de = messageFormatter(generalApi("de"));
	const items = "{n, plural, one {# item} other {# items}}";

	expect(formatMessage(en, items, [], { n: 1234 })).toEqual("1,234 items");
	expect(formatMessage(de, items, [], { n: 1234 })).toEqual("1.234 items");
	// '#' keeps the number's own digits, so it agrees with the plural category.
	expect(formatMessage(en, items, [], { n: "1.0" })).toEqual("1.0 items");
	expect(formatMessage(en, items, [], { n: 1 })).toEqual("1 item");
	// '#' in a select is the select's value, as before.
	expect(formatMessage(en, "{g, select, other {#}}", [], { g: 1234 })).toEqual(
		"1234",
	);

	expect(formatMessage(en, "{n, number}", [], { n: 1234.5678 })).toEqual(
		"1,234.5678",
	);
	expect(formatMessage(de, "{n, number}", [], { n: "1234.50" })).toEqual(
		"1.234,50",
	);
	expect(formatMessage(en, "{n, number, integer}", [], { n: 1234.5 })).toEqual(
		"1,234",
	);
	expect(formatMessage(en, "{n, number, percent}", [], { n: 0.25 })).toEqual(
		"25%",
	);
	expect(formatMessage(en, "{n, number}", [], {})).toEqual("");

	const d = Date.UTC(2026, 0, 5, 15, 4);
	expect(formatMessage(en, "{d, date, short}", [], { d })).toEqual("1/5/26");
	expect(formatMessage(en, "{d, date}", [], { d: new Date(d) })).toEqual(
		"Jan 5, 2026",
	);
	expect(formatMessage(de, "{d, date, long}", [], { d })).toEqual(
		"5. Januar 2026",
	);
	expect(formatMessage(en, "{d, time, short}", [], { d })).toEqual(
		"3:04\u202fPM",
	);
	const ny = { date: d, zoneId: "America/New_York" };
	expect(formatMessage(en, "{d, time, short}", [], { d: ny })).toEqual(
		"10:04\u202fAM",
	);

	// The caller's formatters win over the locale's.
	const custom = messageFormatter(generalApi("en"), {
		formatters: { number: () => "N" },
	});
	expect(
		formatMessage(custom, "{n, number} {d, date, short}", [], { n: 1, d }),
	).toEqual("N 1/5/26");
});

test("unknown formats are errors", () => {
	const en = messageFormatter(generalApi("en"));
	expect(() => formatMessage(en, "{n, foo}", [], { n: 1 })).toThrow(
		"Unknown format 'foo'",
	);
	expect(() => formatMessage(en, "{n, number, bogus}", [], { n: 1 })).toThrow(
		"Unknown number style 'bogus'",
	);
	expect(() => formatMessage(en, "{d, date, bogus}", [], { d: 0 })).toThrow(
		"Unknown date style 'bogus'",
	);
	expect(() => formatMessage(en, "{n, toString}", [], { n: 1 })).toThrow(
		"Unknown format 'toString'",
	);
});
