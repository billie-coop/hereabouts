import {
	day,
	localDateTimeFromInstant,
	localDateTimeFromString,
	localDateTimeToString,
	type LocalDateTime,
} from "../../src/datetime";
import {
	isRecurrenceRule,
	type RecurrenceRule,
	recurrenceRule,
} from "../../src/recurrence";

const NINE = localDateTimeFromString("2026-12-31T09:00");

const VALID: RecurrenceRule[] = [
	{ frequency: "daily" },
	{ frequency: "monthly", byDay: [{ day: "tu", nthOfPeriod: 2 }] },
	{ frequency: "weekly", interval: 2, firstDayOfWeek: "su", count: 1 },
	{ frequency: "daily", until: day(2026, 12, 31) },
	{ frequency: "daily", until: NINE },
	{ frequency: "yearly", byWeekNo: [1, 53, -53], byDay: [{ day: "mo" }] },
	{ frequency: "yearly", byYearDay: [366, -366], byMonthDay: [31, -31] },
	{ frequency: "hourly", byYearDay: [100], byMonthDay: [1] },
	{ frequency: "yearly", byMonth: ["1", "12"], skip: "forward" },
	{ frequency: "secondly", byHour: [0, 23], byMinute: [0, 59], bySecond: [60] },
	{ frequency: "monthly", byDay: [{ day: "fr" }], bySetPosition: [1, -366] },
	{ frequency: "daily", byHour: [9], bySetPosition: [1] },
	{ frequency: "yearly", byMonth: ["3", "9"], bySetPosition: [-1] },
	// It never has a date, which is for finding dates to say.
	{ frequency: "monthly", byDay: [{ day: "mo", nthOfPeriod: 6 }] },
	{ frequency: "yearly", byMonth: ["2"], byMonthDay: [30] },
	// A field without a value is one that isn't there.
	{ frequency: "daily", count: undefined, until: undefined },
];

test("valid rules are returned as they are", () => {
	for (const rule of VALID) {
		expect(recurrenceRule(rule)).toBe(rule);
		expect(isRecurrenceRule(rule)).toBe(true);
		// A rule stored as JSON is the same rule.
		expect(recurrenceRule(JSON.parse(JSON.stringify(rule)))).toEqual(rule);
	}
});

const twice = { day: "mo", nthOfPeriod: 2 };

// Each is wrong in one way. The error names the field and gives the reason.
const INVALID: [rule: unknown, message: string][] = [
	[undefined, "it must be an object, not undefined"],
	[null, "it must be an object, not null"],
	["FREQ=DAILY", 'it must be an object, not "FREQ=DAILY"'],
	[[], "it must be an object, not []"],
	[{}, "frequency is missing"],
	[{ frequency: "DAILY" }, "frequency must be one of yearly, monthly,"],
	[{ frequency: "daily", byday: [] }, `"byday" isn't a field of a rule`],
	[{ "@type": "Event", frequency: "daily" }, "@type must be one of"],
	[{ frequency: "daily", interval: 0 }, "interval must be a whole number"],
	[{ frequency: "daily", interval: 1.5 }, "interval must be a whole number"],
	[{ frequency: "daily", interval: NaN }, "9007199254740991, not NaN"],
	[{ frequency: "daily", interval: 2 ** 53 }, "interval must be a whole"],
	[{ frequency: "daily", count: 0 }, "count must be a whole number from 1"],
	[
		{ frequency: "daily", count: "3" },
		"count must be a whole number from 1 to",
	],
	[{ frequency: "daily", count: null }, "count must be a whole number"],
	[
		{ frequency: "daily", rscale: "HEBREW" },
		"rscale must be a calendar's name",
	],
	[{ frequency: "daily", rscale: "a;b" }, "rscale must be a calendar's name"],
	[{ frequency: "daily", skip: "back" }, "skip must be one of omit, backward"],
	[{ frequency: "daily", firstDayOfWeek: 1 }, "firstDayOfWeek must be one of"],

	[{ frequency: "daily", byDay: "mo" }, 'byDay must be a list, not "mo"'],
	[{ frequency: "daily", byDay: [] }, "byDay is an empty list"],
	[{ frequency: "daily", byDay: ["mo"] }, 'byDay has "mo": each one is an'],
	[{ frequency: "daily", byDay: [{ day: "MO" }] }, "the day must be one of mo"],
	[
		{ frequency: "monthly", byDay: [{ day: "mo", nth: 2 }] },
		`"nth" isn't a field`,
	],
	[
		{ frequency: "monthly", byDay: [{ day: "mo", nthOfPeriod: 0 }] },
		"the number must be 1 to 53, or -53 to -1",
	],
	[
		{ frequency: "monthly", byDay: [{ day: "mo", nthOfPeriod: 54 }] },
		"the number must be 1 to 53, or -53 to -1",
	],
	[
		{ frequency: "yearly", byMonth: [1] },
		'byMonth has 1: months are text, "1"',
	],
	[{ frequency: "yearly", byMonth: ["13"] }, 'byMonth has "13"'],
	[{ frequency: "yearly", byMonth: ["01"] }, 'byMonth has "01"'],
	[{ frequency: "yearly", byMonth: ["5L"] }, 'byMonth has "5L"'],
	[
		{ frequency: "monthly", byMonthDay: [1, 32] },
		"byMonthDay has 32: it takes 1 to 31, or -31 to -1",
	],
	[{ frequency: "monthly", byMonthDay: [0] }, "byMonthDay has 0"],
	[{ frequency: "monthly", byMonthDay: [-32] }, "byMonthDay has -32"],
	[{ frequency: "yearly", byYearDay: [367] }, "byYearDay has 367"],
	[{ frequency: "yearly", byWeekNo: [54] }, "byWeekNo has 54"],
	[{ frequency: "daily", byHour: [24] }, "byHour has 24: it takes 0 to 23"],
	[{ frequency: "daily", byHour: [-1] }, "byHour has -1"],
	[{ frequency: "daily", byMinute: [60] }, "byMinute has 60"],
	[{ frequency: "daily", bySecond: [61] }, "bySecond has 61"],
	[
		{ frequency: "daily", byHour: [9], bySetPosition: [367] },
		"bySetPosition has 367",
	],

	// RFC 5545, section 3.3.10: what can't be used together
	[
		{ frequency: "daily", count: 2, until: NINE },
		"count can't be used with until",
	],
	[
		{ frequency: "monthly", byWeekNo: [20] },
		"byWeekNo needs a yearly rule, and this one is monthly",
	],
	[
		{ frequency: "daily", byYearDay: [1] },
		"byYearDay can't be used in a daily",
	],
	[{ frequency: "weekly", byYearDay: [1] }, "byYearDay can't be used in a we"],
	[{ frequency: "monthly", byYearDay: [1] }, "byYearDay can't be used in a mo"],
	[
		{ frequency: "weekly", byMonthDay: [1] },
		"byMonthDay can't be used in a we",
	],
	[{ frequency: "weekly", byDay: [twice] }, "byDay has a number, such as"],
	[
		{ frequency: "yearly", byWeekNo: [1], byDay: [twice] },
		"that can't be used with week numbers",
	],
	[
		{ frequency: "monthly", bySetPosition: [1] },
		"bySetPosition needs another by",
	],

	[{ frequency: "daily", until: "2026-12-31" }, "dayFromString"],
	[{ frequency: "daily", until: 0 }, "until must be a Day or a LocalDateTime"],
	[
		{ frequency: "daily", until: { year: 2026, month: 2, day: 30 } },
		"until must be a Day or a LocalDateTime",
	],
	[
		{ frequency: "daily", until: localDateTimeFromInstant(1, "UTC") },
		"until has milliseconds",
	],
];

test.each(INVALID)("%j: %s", (rule, message) => {
	expect(isRecurrenceRule(rule)).toBe(false);
	expect(() => recurrenceRule(rule as RecurrenceRule)).toThrow(RangeError);
	expect(() => recurrenceRule(rule as RecurrenceRule)).toThrow(message);
});

test("a rule in a calendar we can't calculate is valid", () => {
	const hebrew: RecurrenceRule = {
		frequency: "yearly",
		rscale: "hebrew",
		byMonth: ["5L", "13"],
		byMonthDay: [32],
		byYearDay: [385],
		skip: "forward",
	};
	expect(recurrenceRule(hebrew)).toBe(hebrew);

	// Its numbers still have to fit in RRULE text, and its hours are ours.
	for (const bad of [
		{ byMonth: ["0"] },
		{ byMonth: ["100"] },
		{ byMonthDay: [0] },
		{ byMonthDay: [100] },
		{ byYearDay: [1000] },
		{ byHour: [24] },
	]) {
		expect(isRecurrenceRule({ ...hebrew, ...bad })).toBe(false);
	}
});

test("JSCalendar data, converted as the README shows", () => {
	const data = {
		"@type": "RecurrenceRule",
		frequency: "monthly",
		byDay: [{ "@type": "NDay", day: "tu", nthOfPeriod: 2 }],
		until: "2026-12-31T09:00:00",
	};
	const convert = (d: any) =>
		recurrenceRule({
			...d,
			until: d.until && localDateTimeFromString(d.until),
		});
	const back = (rule: RecurrenceRule) => ({
		...rule,
		until: rule.until && localDateTimeToString(rule.until as LocalDateTime),
	});
	expect(convert(data).until).toEqual(NINE);
	expect(back(convert(data))).toEqual(data);

	const forever = { frequency: "daily" };
	expect(back(convert(forever))).toEqual(forever);
	// A day needs a time first, and says so rather than going missing.
	expect(() => back({ frequency: "daily", until: day(2026, 12, 31) })).toThrow(
		RangeError,
	);
});
