import {
	day,
	localDateTimeFromString,
	localDateTimeToString,
} from "../../src/datetime";
import {
	type RecurrenceRule,
	recurrenceRuleFromString,
	recurrenceRuleFromStringInZone,
	recurrenceRuleParse,
	recurrenceRuleParseInZone,
	recurrenceRuleToString,
	recurrenceRuleToStringInZone,
} from "../../src/recurrence";
import { DEFINITIONS, EXAMPLES, REFUSED } from "./text-cases";

const read = recurrenceRuleFromString;
const write = recurrenceRuleToString;
const dt = localDateTimeFromString;

const NY = "America/New_York";

test.each([
	["UTC", DEFINITIONS],
	[NY, EXAMPLES],
])("every rule in RFC 5545, to a rule and back: %s", (zone, examples) => {
	for (const [text, written = text] of examples) {
		const rule = recurrenceRuleFromStringInZone(text, zone);
		expect(recurrenceRuleToStringInZone(rule, zone)).toBe(written);
		const again = recurrenceRuleFromStringInZone(written, zone);
		expect(recurrenceRuleToStringInZone(again, zone)).toBe(written);
	}
});

test("the examples in RFC 7529, to a rule and back", () => {
	const rules: [string, RecurrenceRule, string][] = [
		[
			"RSCALE=CHINESE;FREQ=YEARLY",
			{ frequency: "yearly", rscale: "chinese" },
			"FREQ=YEARLY;RSCALE=CHINESE",
		],
		[
			"RSCALE=ETHIOPIC;FREQ=MONTHLY;BYMONTH=13",
			{ frequency: "monthly", rscale: "ethiopic", byMonth: ["13"] },
			"FREQ=MONTHLY;RSCALE=ETHIOPIC;BYMONTH=13",
		],
		[
			"RSCALE=HEBREW;FREQ=YEARLY;BYMONTH=5L;BYMONTHDAY=8;SKIP=FORWARD",
			{
				frequency: "yearly",
				rscale: "hebrew",
				skip: "forward",
				byMonth: ["5L"],
				byMonthDay: [8],
			},
			"FREQ=YEARLY;RSCALE=HEBREW;SKIP=FORWARD;BYMONTH=5L;BYMONTHDAY=8",
		],
		[
			"RSCALE=GREGORIAN;FREQ=YEARLY;SKIP=FORWARD",
			{ frequency: "yearly", skip: "forward" },
			"FREQ=YEARLY;RSCALE=GREGORIAN;SKIP=FORWARD",
		],
	];
	for (const [text, rule, written] of rules) {
		expect(read(text)).toEqual(rule);
		expect(write(rule)).toBe(written);
		expect(read(written)).toEqual(rule);
	}
});

test("each part becomes its field", () => {
	expect(
		read("FREQ=YEARLY;INTERVAL=2;COUNT=9;WKST=SU;BYMONTH=1,12;BYDAY=TU,-1FR"),
	).toEqual({
		frequency: "yearly",
		interval: 2,
		count: 9,
		firstDayOfWeek: "su",
		byMonth: ["1", "12"],
		byDay: [{ day: "tu" }, { day: "fr", nthOfPeriod: -1 }],
	});
	expect(
		read("FREQ=YEARLY;BYWEEKNO=20,-1;BYYEARDAY=1,-1;BYMONTHDAY=2;BYSETPOS=-1"),
	).toEqual({
		frequency: "yearly",
		byWeekNo: [20, -1],
		byYearDay: [1, -1],
		byMonthDay: [2],
		bySetPosition: [-1],
	});
	expect(read("FREQ=SECONDLY;BYHOUR=9;BYMINUTE=0,30;BYSECOND=60")).toEqual({
		frequency: "secondly",
		byHour: [9],
		byMinute: [0, 30],
		bySecond: [60],
	});
});

describe("until", () => {
	const daily = (until: RecurrenceRule["until"]): RecurrenceRule => ({
		frequency: "daily",
		until,
	});
	const LOCAL = "FREQ=DAILY;UNTIL=20261231T090000";

	test("a day, or a date-time without a zone", () => {
		const onDay = daily(day(2026, 12, 31));
		expect(read("FREQ=DAILY;UNTIL=20261231")).toEqual(onDay);
		expect(write(onDay)).toBe("FREQ=DAILY;UNTIL=20261231");

		const atNine = daily(dt("2026-12-31T09:00"));
		expect(read(LOCAL)).toEqual(atNine);
		expect(write(atNine)).toBe(LOCAL);
	});

	test("in a zone it's UTC in the text and local in the rule", () => {
		const utc = "FREQ=DAILY;UNTIL=20261231T140000Z";
		const atNine = daily(dt("2026-12-31T09:00"));
		expect(recurrenceRuleFromStringInZone(utc, NY)).toEqual(atNine);
		expect(recurrenceRuleParseInZone(utc, NY)).toEqual(atNine);
		expect(recurrenceRuleToStringInZone(atNine, NY)).toBe(utc);
		// Another day in another zone, and UTC itself
		expect(recurrenceRuleFromStringInZone(utc, "Asia/Tokyo").until).toEqual(
			dt("2026-12-31T23:00"),
		);
		expect(recurrenceRuleToStringInZone(atNine, "UTC")).toBe(`${LOCAL}Z`);

		// Text that has the local time or only a day says what it means.
		expect(recurrenceRuleFromStringInZone(LOCAL, NY)).toEqual(atNine);
		const onDay = daily(day(2026, 12, 31));
		const date = "FREQ=DAILY;UNTIL=20261231";
		expect(recurrenceRuleFromStringInZone(date, NY)).toEqual(onDay);
		expect(recurrenceRuleToStringInZone(onDay, NY)).toBe(date);
	});

	test("UTC without a zone is refused, not guessed", () => {
		const utc = "FREQ=DAILY;UNTIL=20261231T140000Z";
		expect(recurrenceRuleParse(utc)).toBeUndefined();
		expect(() => read(utc)).toThrow(
			"Invalid RRULE: UNTIL is in UTC (20261231T140000Z), so reading it takes " +
				"the start's time zone: use recurrenceRuleFromStringInZone",
		);
	});

	test("an unknown zone throws, even if there's nothing to convert", () => {
		for (const f of [
			() => recurrenceRuleParseInZone("FREQ=DAILY", "Mars/Base"),
			() => recurrenceRuleFromStringInZone("FREQ=DAILY", "Mars/Base"),
			() => recurrenceRuleToStringInZone({ frequency: "daily" }, "Mars/Base"),
		]) {
			expect(f).toThrow('Unknown time zone: "Mars/Base"');
		}
	});

	test("over a clock change it's converted like localDateTimeToInstant", () => {
		const toUTC = (s: string) =>
			recurrenceRuleToStringInZone(daily(dt(s)), NY).slice(17);
		expect(toUTC("2026-03-08T02:30")).toBe("20260308T073000Z"); // skipped
		expect(toUTC("2026-11-01T01:30")).toBe("20261101T053000Z"); // the first

		// The second 1:30 that night. A local time can't say which one it is.
		const second = "FREQ=DAILY;UNTIL=20261101T063000Z";
		expect(recurrenceRuleFromStringInZone(second, NY).until).toEqual(
			dt("2026-11-01T01:30"),
		);
	});

	test("a leap second is read as the second before", () => {
		expect(read("FREQ=DAILY;UNTIL=20161231T235960").until).toEqual(
			dt("2016-12-31T23:59:59"),
		);
	});

	test("the text has years 0 to 9999", () => {
		// "For ever" in some calendar apps. In Tokyo it's already the year 10000.
		const end = "FREQ=DAILY;UNTIL=99991231T235959Z";
		const rule = recurrenceRuleFromStringInZone(end, "Asia/Tokyo");
		expect(rule.until && "day" in rule.until).toBe(true);
		expect(localDateTimeToString(rule.until as any)).toBe(
			"+010000-01-01T08:59:59",
		);
		expect(recurrenceRuleToStringInZone(rule, "Asia/Tokyo")).toBe(end);

		expect(() => write(rule)).toThrow("outside the years 0 to 9999");
		expect(() => write(daily(day(10000, 1, 1)))).toThrow(RangeError);
		expect(() => write(daily(day(-1, 1, 1)))).toThrow(RangeError);
	});
});

test("one text for rules that mean the same", () => {
	const text = "FREQ=MONTHLY;BYDAY=MO,1TU,3TU,-2WE,-1MO";
	expect(
		write({
			byDay: [
				{ day: "mo", nthOfPeriod: -1 },
				{ day: "tu", nthOfPeriod: 3 },
				{ day: "mo" },
				{ day: "we", nthOfPeriod: -2 },
				{ day: "tu", nthOfPeriod: 1 },
				{ day: "mo" },
			],
			firstDayOfWeek: "mo",
			interval: 1,
			skip: "omit",
			rscale: "gregorian",
			frequency: "monthly",
		}),
	).toBe(text);
	expect(write({ frequency: "monthly", byMonthDay: [-1, 10, -2, 9, 10] })).toBe(
		"FREQ=MONTHLY;BYMONTHDAY=9,10,-2,-1",
	);
	expect(
		write({
			frequency: "yearly",
			rscale: "hebrew",
			byMonth: ["12", "5L", "6", "5"],
		}),
	).toBe("FREQ=YEARLY;RSCALE=HEBREW;BYMONTH=5,5L,6,12");

	// Reading leaves the defaults out, so the rules are the same too.
	expect(
		read("WKST=MO;SKIP=OMIT;RSCALE=GREGORIAN;INTERVAL=1;FREQ=DAILY"),
	).toEqual({ frequency: "daily" });
	// Gregorian by its other CLDR name
	expect(read("RSCALE=GREGORY;FREQ=DAILY")).toEqual({ frequency: "daily" });
	expect(
		write({ frequency: "yearly", rscale: "gregory", skip: "backward" }),
	).toBe("FREQ=YEARLY;RSCALE=GREGORIAN;SKIP=BACKWARD");
});

test("writing checks the rule, and doesn't change it", () => {
	expect(() => write({ frequency: "weekly", byMonthDay: [1] })).toThrow(
		"Invalid recurrence rule: byMonthDay can't be used in a weekly rule",
	);
	const byMonthDay = Object.freeze([3, 1, 2]);
	expect(write({ frequency: "monthly", byMonthDay })).toBe(
		"FREQ=MONTHLY;BYMONTHDAY=1,2,3",
	);
	expect(byMonthDay).toEqual([3, 1, 2]);
});

test("text with a single meaning is read", () => {
	const rule = read("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU");
	for (const text of [
		"RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU",
		"rrule:freq=weekly;interval=2;byday=mo,tu",
		"BYDAY=MO,TU;INTERVAL=2;FREQ=WEEKLY",
		"FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU;",
		"FREQ=WEEKLY;;INTERVAL=2;BYDAY=MO,TU",
		"  FREQ = WEEKLY ; INTERVAL = 02 ; BYDAY = MO , TU\n",
		// Folded, as in a calendar file
		"RRULE:FREQ=WEEKLY;INTER\r\n VAL=2;BYDAY=MO,\r\n TU\r\n",
	]) {
		expect(read(text)).toEqual(rule);
		expect(recurrenceRuleParse(text)).toEqual(rule);
	}
	expect(read("FREQ=MONTHLY;BYDAY=+1MO;BYMONTH=01;BYHOUR=09")).toEqual({
		frequency: "monthly",
		byMonth: ["1"],
		byDay: [{ day: "mo", nthOfPeriod: 1 }],
		byHour: [9],
	});
	// RFC 7529 wants an RSCALE with it. There's only one it can be.
	expect(read("FREQ=YEARLY;SKIP=FORWARD").skip).toBe("forward");
});

test.each(REFUSED)("%j: %s", (text, message) => {
	expect(recurrenceRuleParse(text)).toBeUndefined();
	expect(recurrenceRuleParseInZone(text, NY)).toBeUndefined();
	expect(() => read(text)).toThrow(RangeError);
	expect(() => read(text)).toThrow("Invalid RRULE: ");
	expect(() => read(text)).toThrow(message);
	expect(() => recurrenceRuleFromStringInZone(text, NY)).toThrow(message);
});

test("something that isn't text", () => {
	for (const bad of [undefined, null, 1, {}] as any[]) {
		expect(recurrenceRuleParse(bad)).toBeUndefined();
		expect(() => read(bad)).toThrow("Invalid RRULE: it must be text");
	}
});
