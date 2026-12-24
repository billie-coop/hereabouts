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

const read = recurrenceRuleFromString;
const write = recurrenceRuleToString;
const dt = localDateTimeFromString;

const NY = "America/New_York";

// Every rule in RFC 5545, in its order, and the text we write for it where that differs: the
// parts and the lists have one order, and WKST=MO is the default.
type Example = [text: string, written?: string];

const DEFINITIONS: Example[] = [
	// Section 3.3.10
	["FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1"],
	["FREQ=YEARLY;BYMONTH=1"],
	["FREQ=DAILY;BYMONTH=1"],
	["FREQ=YEARLY;BYMONTH=1,2"],
	["FREQ=YEARLY;INTERVAL=2;BYMONTH=1;BYDAY=SU;BYHOUR=8,9;BYMINUTE=30"],
	["FREQ=DAILY;COUNT=10;INTERVAL=2", "FREQ=DAILY;INTERVAL=2;COUNT=10"],
	// Section 3.6.1
	["FREQ=YEARLY"],
	// Section 3.6.5: these define a time zone, and their UNTIL is in UTC for that reason.
	[
		"FREQ=YEARLY;BYMONTH=4;BYDAY=-1SU;UNTIL=19730429T070000Z",
		"FREQ=YEARLY;UNTIL=19730429T070000Z;BYMONTH=4;BYDAY=-1SU",
	],
	[
		"FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU;UNTIL=20061029T060000Z",
		"FREQ=YEARLY;UNTIL=20061029T060000Z;BYMONTH=10;BYDAY=-1SU",
	],
	[
		"FREQ=YEARLY;BYMONTH=4;BYDAY=-1SU;UNTIL=19860427T070000Z",
		"FREQ=YEARLY;UNTIL=19860427T070000Z;BYMONTH=4;BYDAY=-1SU",
	],
	[
		"FREQ=YEARLY;BYMONTH=4;BYDAY=1SU;UNTIL=20060402T070000Z",
		"FREQ=YEARLY;UNTIL=20060402T070000Z;BYMONTH=4;BYDAY=1SU",
	],
	["FREQ=YEARLY;BYMONTH=3;BYDAY=2SU"],
	["FREQ=YEARLY;BYMONTH=11;BYDAY=1SU"],
	["FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10", "FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU"],
	[
		"FREQ=YEARLY;BYDAY=1SU;BYMONTH=4;UNTIL=19980404T070000Z",
		"FREQ=YEARLY;UNTIL=19980404T070000Z;BYMONTH=4;BYDAY=1SU",
	],
	["FREQ=YEARLY;BYDAY=-1SU;BYMONTH=4", "FREQ=YEARLY;BYMONTH=4;BYDAY=-1SU"],
];

// Section 3.8.5.3, where every series starts at a time in New York
const EXAMPLES: Example[] = [
	["FREQ=DAILY;COUNT=10"],
	["FREQ=DAILY;UNTIL=19971224T000000Z"],
	["FREQ=DAILY;INTERVAL=2"],
	["FREQ=DAILY;INTERVAL=10;COUNT=5"],
	[
		"FREQ=YEARLY;UNTIL=20000131T140000Z;BYMONTH=1;BYDAY=SU,MO,TU,WE,TH,FR,SA",
		"FREQ=YEARLY;UNTIL=20000131T140000Z;BYMONTH=1;BYDAY=MO,TU,WE,TH,FR,SA,SU",
	],
	["FREQ=DAILY;UNTIL=20000131T140000Z;BYMONTH=1"],
	["FREQ=WEEKLY;COUNT=10"],
	["FREQ=WEEKLY;UNTIL=19971224T000000Z"],
	["FREQ=WEEKLY;INTERVAL=2;WKST=SU"],
	["FREQ=WEEKLY;UNTIL=19971007T000000Z;WKST=SU;BYDAY=TU,TH"],
	["FREQ=WEEKLY;COUNT=10;WKST=SU;BYDAY=TU,TH"],
	["FREQ=WEEKLY;INTERVAL=2;UNTIL=19971224T000000Z;WKST=SU;BYDAY=MO,WE,FR"],
	["FREQ=WEEKLY;INTERVAL=2;COUNT=8;WKST=SU;BYDAY=TU,TH"],
	["FREQ=MONTHLY;COUNT=10;BYDAY=1FR"],
	["FREQ=MONTHLY;UNTIL=19971224T000000Z;BYDAY=1FR"],
	["FREQ=MONTHLY;INTERVAL=2;COUNT=10;BYDAY=1SU,-1SU"],
	["FREQ=MONTHLY;COUNT=6;BYDAY=-2MO"],
	["FREQ=MONTHLY;BYMONTHDAY=-3"],
	["FREQ=MONTHLY;COUNT=10;BYMONTHDAY=2,15"],
	["FREQ=MONTHLY;COUNT=10;BYMONTHDAY=1,-1"],
	["FREQ=MONTHLY;INTERVAL=18;COUNT=10;BYMONTHDAY=10,11,12,13,14,15"],
	["FREQ=MONTHLY;INTERVAL=2;BYDAY=TU"],
	["FREQ=YEARLY;COUNT=10;BYMONTH=6,7"],
	["FREQ=YEARLY;INTERVAL=2;COUNT=10;BYMONTH=1,2,3"],
	["FREQ=YEARLY;INTERVAL=3;COUNT=10;BYYEARDAY=1,100,200"],
	["FREQ=YEARLY;BYDAY=20MO"],
	["FREQ=YEARLY;BYWEEKNO=20;BYDAY=MO"],
	["FREQ=YEARLY;BYMONTH=3;BYDAY=TH"],
	["FREQ=YEARLY;BYDAY=TH;BYMONTH=6,7,8", "FREQ=YEARLY;BYMONTH=6,7,8;BYDAY=TH"],
	[
		"FREQ=MONTHLY;BYDAY=FR;BYMONTHDAY=13",
		"FREQ=MONTHLY;BYMONTHDAY=13;BYDAY=FR",
	],
	[
		"FREQ=MONTHLY;BYDAY=SA;BYMONTHDAY=7,8,9,10,11,12,13",
		"FREQ=MONTHLY;BYMONTHDAY=7,8,9,10,11,12,13;BYDAY=SA",
	],
	[
		"FREQ=YEARLY;INTERVAL=4;BYMONTH=11;BYDAY=TU;BYMONTHDAY=2,3,4,5,6,7,8",
		"FREQ=YEARLY;INTERVAL=4;BYMONTH=11;BYMONTHDAY=2,3,4,5,6,7,8;BYDAY=TU",
	],
	["FREQ=MONTHLY;COUNT=3;BYDAY=TU,WE,TH;BYSETPOS=3"],
	["FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-2"],
	// With the UNTIL from erratum 3883
	["FREQ=HOURLY;INTERVAL=3;UNTIL=19970902T210000Z"],
	["FREQ=MINUTELY;INTERVAL=15;COUNT=6"],
	["FREQ=MINUTELY;INTERVAL=90;COUNT=4"],
	["FREQ=DAILY;BYHOUR=9,10,11,12,13,14,15,16;BYMINUTE=0,20,40"],
	["FREQ=MINUTELY;INTERVAL=20;BYHOUR=9,10,11,12,13,14,15,16"],
	[
		"FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=MO",
		"FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU",
	],
	[
		"FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU",
		"FREQ=WEEKLY;INTERVAL=2;COUNT=4;WKST=SU;BYDAY=TU,SU",
	],
	[
		"FREQ=MONTHLY;BYMONTHDAY=15,30;COUNT=5",
		"FREQ=MONTHLY;COUNT=5;BYMONTHDAY=15,30",
	],
];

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

// Reading any of these would mean ignoring something or guessing.
const REFUSED: [text: string, message: string][] = [
	["", "FREQ is missing"],
	["BYDAY=MO", "FREQ is missing"],
	["FREQ", `"FREQ" isn't a part`],
	["FREQ=FORTNIGHTLY", "FREQ must be one of yearly,"],
	["FREQ=DAILY;FREQ=DAILY", "FREQ is there twice"],
	["FREQ=DAILY;COUNT=2;COUNT=3", "COUNT is there twice"],
	["FREQ=DAILY;COUNT=2;UNTIL=20261231", "COUNT can't be used with until"],
	["FREQ=DAILY;X-NOTE=1", `"X-NOTE" isn't a part of a rule`],
	["FREQ=YEARLY;BYEASTER=0", `"BYEASTER" isn't a part of a rule`],
	["DTSTART:20260101\nRRULE:FREQ=DAILY", "isn't a part of a rule"],
	["RRULE:FREQ=DAILY\nRRULE:FREQ=WEEKLY", "FREQ must be one of"],
	["FREQ=DAILY;COUNT=", 'COUNT can\'t be ""'],
	["FREQ=DAILY;COUNT=0", "COUNT must be a whole number from 1"],
	["FREQ=DAILY;COUNT=-1", 'COUNT can\'t be "-1"'],
	["FREQ=DAILY;COUNT=1E3", 'COUNT can\'t be "1E3"'],
	["FREQ=DAILY;COUNT=99999999999999999999", "COUNT must be a whole number"],
	["FREQ=DAILY;INTERVAL=0", "INTERVAL must be a whole number from 1"],
	["FREQ=DAILY;WKST=MONDAY", "WKST must be one of mo,"],
	["FREQ=DAILY;WKST=", 'WKST can\'t be ""'],
	["FREQ=DAILY;BYDAY=", 'BYDAY can\'t be ""'],
	["FREQ=DAILY;BYDAY=MO,", 'BYDAY can\'t be "MO,"'],
	["FREQ=DAILY;BYDAY=MONDAY", 'BYDAY can\'t be "MONDAY"'],
	["FREQ=DAILY;BYDAY=XX", "BYDAY has"],
	["FREQ=MONTHLY;BYDAY=0MO", "BYDAY has"],
	["FREQ=MONTHLY;BYDAY=1 MO", 'BYDAY can\'t be "1 MO"'],
	["FREQ=MONTHLY;BYMONTHDAY=1 5", 'BYMONTHDAY can\'t be "1 5"'],
	["FREQ=MONTHLY;BYMONTHDAY=32", "BYMONTHDAY has 32"],
	["FREQ=WEEKLY;BYMONTHDAY=1", "BYMONTHDAY can't be used in a weekly rule"],
	["FREQ=YEARLY;BYMONTH=JAN", 'BYMONTH can\'t be "JAN"'],
	["FREQ=YEARLY;BYMONTH=5L", 'BYMONTH has "5L"'],
	["FREQ=DAILY;BYHOUR=-1", 'BYHOUR can\'t be "-1"'],
	["FREQ=DAILY;BYHOUR=24", "BYHOUR has 24"],
	["FREQ=DAILY;UNTIL=2026-12-31", "UNTIL can't be"],
	["FREQ=DAILY;UNTIL=20260230", "UNTIL can't be"],
	["FREQ=DAILY;UNTIL=20261231T2400", "UNTIL can't be"],
	["FREQ=DAILY;UNTIL=20261231T240000", "UNTIL can't be"],
	["FREQ=DAILY;UNTIL=20261231Z", "UNTIL can't be"],
	["FREQ=DAILY;UNTIL=20261231T090000+0100", "UNTIL can't be"],
	["RSCALE=;FREQ=DAILY", 'RSCALE can\'t be ""'],
	["RSCALE=A B;FREQ=DAILY", "RSCALE must be a calendar's name"],
	// The Kelvin sign, which is a k in lower case
	["FREQ=WEE\u212aLY", "it has a character that isn't used in RRULE text"],
];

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
