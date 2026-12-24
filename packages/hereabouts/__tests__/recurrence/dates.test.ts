import {
	day,
	dayFromString,
	dayToString,
	isDay,
	localDateTimeFromString,
	localDateTimeToString,
	type Day,
	type LocalDateTime,
} from "../../src/datetime";
import {
	isRecurrenceSeries,
	recurrenceBetween,
	type RecurrenceDate,
	recurrenceNext,
	recurrencePrevious,
	type RecurrenceRule,
	recurrenceRuleFromString,
	recurrenceSeries,
	type RecurrenceSeries,
} from "../../src/recurrence";
import { RNG } from "../utils/rng";
import { compare, randomSeries, ZONES } from "./random";

const read = (s: string): Day | LocalDateTime =>
	s.includes("T") ? localDateTimeFromString(s) : dayFromString(s);

const write = (d: RecurrenceDate | undefined): string | undefined =>
	d &&
	(isDay(d.start)
		? dayToString(d.start)
		: localDateTimeToString(d.start).replace(/:00$/, ""));

const series = (start: string, rule: string): RecurrenceSeries => ({
	start: read(start),
	rule: recurrenceRuleFromString(rule),
});

const next = (s: RecurrenceSeries, after: string) =>
	write(recurrenceNext(s, read(after)));
const previous = (s: RecurrenceSeries, before: string) =>
	write(recurrencePrevious(s, read(before)));

/** The first few dates, found one after the other, and checked against the other two functions. */
const list = (start: string, rule: string, most = 6): string[] => {
	const s = series(start, rule);
	const found: RecurrenceDate[] = [];
	let d = recurrenceNext(s, read(start.replace(/^..../, "-000004")));
	while (d && found.length < most) {
		found.push(d);
		d = recurrenceNext(s, d.start);
	}
	if (d) {
		expect(recurrenceBetween(s, { from: s.start, before: d.start })).toEqual(
			found,
		);
	}
	found.forEach((f, i) => {
		expect(recurrencePrevious(s, f.start)).toEqual(found[i - 1]);
	});
	return found.map((f) => write(f)!);
};

describe("a point exactly on a date", () => {
	const rent = series("2026-01-31", "FREQ=MONTHLY;BYMONTHDAY=-1");
	const meeting = series("2026-12-01T09:00", "FREQ=WEEKLY");

	test("next is after it, previous is before it", () => {
		expect(next(rent, "2026-02-27")).toBe("2026-02-28");
		expect(next(rent, "2026-02-28")).toBe("2026-03-31");
		expect(previous(rent, "2026-03-01")).toBe("2026-02-28");
		expect(previous(rent, "2026-02-28")).toBe("2026-01-31");
		expect(next(meeting, "2026-12-08T08:59:59.999")).toBe("2026-12-08T09:00");
		expect(next(meeting, "2026-12-08T09:00")).toBe("2026-12-15T09:00");
		expect(previous(meeting, "2026-12-08T09:00:00.001")).toBe(
			"2026-12-08T09:00",
		);
		expect(previous(meeting, "2026-12-08T09:00")).toBe("2026-12-01T09:00");
	});

	test("the start is a date like the others", () => {
		expect(next(rent, "1999-01-01")).toBe("2026-01-31");
		expect(next(rent, "2026-01-30")).toBe("2026-01-31");
		expect(next(rent, "2026-01-31")).toBe("2026-02-28");
		expect(previous(rent, "2026-02-01")).toBe("2026-01-31");
		expect(previous(rent, "2026-01-31")).toBeUndefined();
		expect(previous(rent, "1999-01-01")).toBeUndefined();
	});

	test("between has from, and not before", () => {
		const between = (from: string, before: string) =>
			recurrenceBetween(rent, { from: read(from), before: read(before) }).map(
				write,
			);
		expect(between("2026-01-01", "2026-04-01")).toEqual([
			"2026-01-31",
			"2026-02-28",
			"2026-03-31",
		]);
		expect(between("2026-01-31", "2026-03-31")).toEqual([
			"2026-01-31",
			"2026-02-28",
		]);
		expect(between("2026-02-28", "2026-02-28")).toEqual([]);
		expect(between("2026-03-31", "2026-01-31")).toEqual([]);
		expect(between("1999-01-01", "2026-01-31")).toEqual([]);
	});

	test("a count has from, and stops when the series ends", () => {
		const first = (from: string, count: number, ends = {}) =>
			recurrenceBetween(
				{ ...rent, rule: { ...rent.rule, ...ends } },
				{ from: read(from), count },
			).map(write);
		expect(first("2026-02-28", 2)).toEqual(["2026-02-28", "2026-03-31"]);
		expect(first("2026-03-01", 1)).toEqual(["2026-03-31"]);
		expect(first("1999-01-01", 1)).toEqual(["2026-01-31"]);
		expect(first("2026-03-01", 0)).toEqual([]);
		expect(first("2026-02-01", 5, { count: 3 })).toEqual([
			"2026-02-28",
			"2026-03-31",
		]);
		expect(first("2026-04-01", 5, { count: 3 })).toEqual([]);
	});
});

describe("the start", () => {
	test("is the first date, and counts, even when it doesn't fit the rule", () => {
		// A Wednesday, and then Mondays
		expect(list("2026-01-07T09:00", "FREQ=WEEKLY;BYDAY=MO;COUNT=3")).toEqual([
			"2026-01-07T09:00",
			"2026-01-12T09:00",
			"2026-01-19T09:00",
		]);
		expect(list("2026-01-07", "FREQ=MONTHLY;BYMONTHDAY=1;COUNT=1")).toEqual([
			"2026-01-07",
		]);
	});

	test("is there when until is before it", () => {
		const s = "FREQ=DAILY;UNTIL=20260103";
		expect(list("2026-01-05", s)).toEqual(["2026-01-05"]);
		expect(list("2026-01-05T09:00", s)).toEqual(["2026-01-05T09:00"]);
	});

	test("gives what the rule leaves out", () => {
		expect(list("2026-01-06T09:30:15", "FREQ=WEEKLY", 2)).toEqual([
			"2026-01-06T09:30:15",
			"2026-01-13T09:30:15",
		]);
		expect(list("2026-01-06T09:30", "FREQ=DAILY;BYHOUR=8,17", 4)).toEqual([
			"2026-01-06T09:30",
			"2026-01-06T17:30",
			"2026-01-07T08:30",
			"2026-01-07T17:30",
		]);
		expect(list("2026-01-06T09:30:15", "FREQ=HOURLY;BYMINUTE=0,20", 3)).toEqual(
			["2026-01-06T09:30:15", "2026-01-06T10:00:15", "2026-01-06T10:20:15"],
		);
	});

	test("gives the month of a yearly rule with only days of the month", () => {
		// RFC 8984. rrule.js uses every month.
		expect(list("2026-03-15", "FREQ=YEARLY;BYMONTHDAY=15", 3)).toEqual([
			"2026-03-15",
			"2027-03-15",
			"2028-03-15",
		]);
		expect(list("2026-03-13", "FREQ=YEARLY;BYDAY=FR;BYMONTHDAY=13", 3)).toEqual(
			["2026-03-13", "2037-03-13", "2043-03-13"],
		);
		// With a weekday, the number is then in that month too.
		expect(
			list("2026-03-02", "FREQ=YEARLY;BYDAY=1MO;BYMONTHDAY=1,2,3,4", 3),
		).toEqual(["2026-03-02", "2027-03-01", "2030-03-04"]);
	});

	test("gives the weekday of a rule with only week numbers", () => {
		expect(list("2026-05-12", "FREQ=YEARLY;BYWEEKNO=20", 3)).toEqual([
			"2026-05-12",
			"2027-05-18",
			"2028-05-16",
		]);
	});
});

describe("a start that is a day", () => {
	test("ignores hours, minutes and seconds (RFC 5545, section 3.3.10)", () => {
		expect(
			list(
				"2026-01-01",
				"FREQ=DAILY;BYHOUR=9,17;BYMINUTE=30;BYSECOND=1;COUNT=3",
			),
		).toEqual(["2026-01-01", "2026-01-02", "2026-01-03"]);
		// So a day has one date to pick from, not two.
		expect(list("2026-01-01", "FREQ=MONTHLY;BYHOUR=9,17;BYSETPOS=2")).toEqual([
			"2026-01-01",
		]);
	});

	test("takes an until with a time to include that day", () => {
		for (const until of ["20260103T000000", "20260103T235959", "20260103"]) {
			expect(list("2026-01-01", `FREQ=DAILY;UNTIL=${until}`)).toEqual([
				"2026-01-01",
				"2026-01-02",
				"2026-01-03",
			]);
		}
	});
});

test("until is included, and a day is all of that day", () => {
	const dates = (until: string) =>
		list("2026-01-01T09:00", `FREQ=HOURLY;INTERVAL=12;UNTIL=${until}`).slice(2);
	expect(dates("20260102T090000")).toEqual(["2026-01-02T09:00"]);
	expect(dates("20260102T085959")).toEqual([]);
	expect(dates("20260102")).toEqual(["2026-01-02T09:00", "2026-01-02T21:00"]);
});

describe("dates that don't exist", () => {
	test("are left out, and not counted", () => {
		expect(list("2026-01-31", "FREQ=MONTHLY;COUNT=4")).toEqual([
			"2026-01-31",
			"2026-03-31",
			"2026-05-31",
			"2026-07-31",
		]);
	});

	test("are moved with skip", () => {
		const skip = (rule: string, most: number) =>
			["BACKWARD", "FORWARD"].map((s) =>
				list("2026-01-31", `RSCALE=GREGORIAN;SKIP=${s};${rule}`, most).slice(1),
			);
		expect(skip("FREQ=MONTHLY", 4)).toEqual([
			["2026-02-28", "2026-03-31", "2026-04-30"],
			["2026-03-01", "2026-03-31", "2026-05-01"],
		]);
		// From the end: -31 is the day before the 1st in a month of 30 days.
		expect(skip("FREQ=MONTHLY;BYMONTHDAY=-31;BYMONTH=3,4,5,6", 5)).toEqual([
			["2026-03-01", "2026-03-31", "2026-05-01", "2026-05-31"],
			["2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01"],
		]);
		// byDay is about the day it's moved to: 1 March and 1 May, and which are a Friday.
		expect(skip("FREQ=MONTHLY;BYMONTHDAY=31;BYDAY=FR,SU", 4)).toEqual([
			["2026-05-31", "2026-07-31", "2027-01-31"],
			["2026-03-01", "2026-05-01", "2026-05-31"],
		]);
	});

	test("moved onto another date, they're one date", () => {
		expect(
			list(
				"2026-01-01T08:00",
				"RSCALE=GREGORIAN;SKIP=FORWARD;FREQ=MONTHLY;BYMONTHDAY=1,30,31;COUNT=7",
				9,
			),
		).toEqual([
			"2026-01-01T08:00",
			"2026-01-30T08:00",
			"2026-01-31T08:00",
			"2026-02-01T08:00",
			"2026-03-01T08:00",
			"2026-03-30T08:00",
			"2026-03-31T08:00",
		]);
	});

	test("aren't moved when they're picked by the day of the year", () => {
		// Day 60 is 29 February or 1 March, and only the first is a 29th.
		expect(
			list(
				"2028-02-29",
				"RSCALE=GREGORIAN;SKIP=FORWARD;FREQ=YEARLY;BYYEARDAY=60;BYMONTHDAY=29",
				3,
			),
		).toEqual(["2028-02-29", "2032-02-29", "2036-02-29"]);
	});

	test("moved into the next month, they stay in order", () => {
		// February's last is 1 March at 17:00, and March's first is 1 March at 9:00.
		expect(
			list(
				"2026-02-01T09:00",
				"RSCALE=GREGORIAN;SKIP=FORWARD;FREQ=MONTHLY;BYMONTHDAY=1,31;BYHOUR=9,17;BYSETPOS=1,-1",
				5,
			),
		).toEqual([
			"2026-02-01T09:00",
			"2026-03-01T09:00",
			"2026-03-01T17:00",
			"2026-03-31T17:00",
			"2026-04-01T09:00",
		]);
	});

	test("second 60 is one: the clocks here have no leap seconds", () => {
		expect(list("2026-01-01T09:00", "FREQ=MINUTELY;BYSECOND=60")).toEqual([
			"2026-01-01T09:00",
		]);
		expect(list("2026-01-01T09:00", "FREQ=MINUTELY;BYSECOND=30,60", 3)).toEqual(
			["2026-01-01T09:00", "2026-01-01T09:00:30", "2026-01-01T09:01:30"],
		);
	});
});

test.each([
	"FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30",
	"FREQ=YEARLY;INTERVAL=7;BYWEEKNO=20;BYMONTH=1",
	"FREQ=MONTHLY;BYDAY=6MO",
	"FREQ=MONTHLY;INTERVAL=12;BYMONTH=1",
	"FREQ=WEEKLY;BYDAY=MO;BYSETPOS=2",
	"FREQ=DAILY;INTERVAL=7;BYDAY=MO",
	"FREQ=DAILY;BYHOUR=1;BYSETPOS=2",
	"FREQ=HOURLY;INTERVAL=2;BYHOUR=10",
	"FREQ=HOURLY;INTERVAL=168;BYDAY=MO",
	"FREQ=MINUTELY;INTERVAL=2;BYMINUTE=1",
	"FREQ=SECONDLY;INTERVAL=2;BYSECOND=1",
	"FREQ=SECONDLY;INTERVAL=86399;BYMONTH=2;BYMONTHDAY=30",
	// The next step is after the year 9999.
	...[
		"YEARLY",
		"MONTHLY",
		"WEEKLY",
		"DAILY",
		"HOURLY",
		"MINUTELY",
		"SECONDLY",
	].map((f) => `FREQ=${f};INTERVAL=9007199254740991`),
	"RSCALE=GREGORIAN;SKIP=FORWARD;FREQ=MONTHLY;BYMONTHDAY=1;INTERVAL=9007199254740991",
])("a rule that never matches ends: %s", (rule) => {
	// A Tuesday
	const start = "2026-12-22T09:00";
	expect(list(start, rule)).toEqual([start]);
	expect(previous(series(start, rule), "9999-12-31T23:59")).toBe(start);
	expect(
		recurrenceBetween(series(start, rule), {
			from: read("2027-01-01T00:00"),
			before: read("9999-12-31T23:59"),
		}),
	).toEqual([]);
});

test("a rule that matches again only after a long time", () => {
	// 29 February on a Monday, in every third year from 2028
	expect(
		list(
			"2028-02-29",
			"FREQ=YEARLY;INTERVAL=3;BYMONTH=2;BYMONTHDAY=29;BYDAY=MO",
			3,
		),
	).toEqual(["2028-02-29", "2112-02-29", "2196-02-29"]);
	// Each step is a second earlier in the day, so it's 9:00 again after 86,399 days, and that's a
	// Monday the 4th time.
	expect(
		list(
			"2026-12-22T09:00",
			"FREQ=SECONDLY;INTERVAL=86399;BYDAY=MO;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
			2,
		),
	).toEqual(["2026-12-22T09:00", "2973-03-08T09:00"]);
});

test("a rule goes on for longer than the 400 years the calendar takes to repeat", () => {
	const s = series("9500-01-01", "FREQ=YEARLY");
	expect(
		recurrenceBetween(s, { from: s.start, before: read("9999-12-31") }),
	).toHaveLength(500);
});

test("week numbers go by the first day of the week", () => {
	// The Sunday of week 1: the last day of a week from Monday, the first of one from Sunday
	const sundays = (firstDay: string) =>
		list("2026-01-04", `FREQ=YEARLY;BYWEEKNO=1;BYDAY=SU;WKST=${firstDay}`, 4);
	expect(sundays("MO")).toEqual([
		"2026-01-04",
		"2027-01-10",
		"2028-01-09",
		"2029-01-07",
	]);
	expect(sundays("SU")).toEqual([
		"2026-01-04",
		"2027-01-03",
		"2028-01-02",
		"2028-12-31",
	]);
});

describe("far from the start", () => {
	test("every second for 20 years", () => {
		const s = series("2006-12-24T09:00", "FREQ=SECONDLY");
		expect(next(s, "2026-12-24T12:00")).toBe("2026-12-24T12:00:01");
		expect(previous(s, "2026-12-24T12:00")).toBe("2026-12-24T11:59:59");
	});

	test("with a count", () => {
		// 3 a day: the 20,000th is the 2nd on the 6,667th day.
		const s = series(
			"2006-12-24T09:00",
			"FREQ=DAILY;BYHOUR=9,12,15;COUNT=20000",
		);
		expect(next(s, "2025-03-25T09:00")).toBe("2025-03-25T12:00");
		expect(next(s, "2025-03-25T12:00")).toBeUndefined();
		expect(previous(s, "2026-01-01T00:00")).toBe("2025-03-25T12:00");
		// Every second again, where the count is still far away or long over
		const seconds = (count: number) =>
			series("2006-12-24T09:00", `FREQ=SECONDLY;COUNT=${count}`);
		expect(next(seconds(1e15), "2026-12-24T12:00")).toBe("2026-12-24T12:00:01");
		expect(next(seconds(86401), "2026-12-24T12:00")).toBeUndefined();
		expect(previous(seconds(86401), "2026-12-24T12:00")).toBe(
			"2006-12-25T09:00",
		);
	});

	test("nothing is after the year 9999", () => {
		const s = series("9998-06-01", "FREQ=YEARLY");
		expect(next(s, "9998-06-01")).toBe("9999-06-01");
		expect(next(s, "9999-06-01")).toBeUndefined();
		expect(next(s, "+012000-01-01")).toBeUndefined();
		expect(previous(s, "+012000-01-01")).toBe("9999-06-01");
		expect(list("9999-12-31T23:59:58", "FREQ=SECONDLY")).toHaveLength(2);
		expect(
			list("9999-12-30", "RSCALE=GREGORIAN;SKIP=FORWARD;FREQ=MONTHLY"),
		).toHaveLength(1);
	});

	test("and the year 0 is the first", () => {
		expect(list("0000-01-01", "FREQ=WEEKLY;WKST=SU", 2)).toEqual([
			"0000-01-01",
			"0000-01-08",
		]);
		expect(
			list("0000-01-31", "RSCALE=GREGORIAN;SKIP=BACKWARD;FREQ=MONTHLY", 2),
		).toEqual(["0000-01-31", "0000-02-29"]);
	});
});

test("the order of a list and repeats in it don't matter", () => {
	const lists = (...rules: string[]) =>
		rules.map((rule) => list("2026-01-01T00:00", `${rule};COUNT=9`, 9));
	const [a, b] = lists(
		"FREQ=MONTHLY;BYMONTHDAY=-1,5,20,5;BYHOUR=17,9,17;BYMINUTE=30,0;BYSETPOS=-1,2,1,2",
		"FREQ=MONTHLY;BYMONTHDAY=5,20,-1;BYHOUR=9,17;BYMINUTE=0,30;BYSETPOS=1,2,-1",
	);
	expect(a).toEqual(b);
	expect(a.slice(1, 4)).toEqual([
		"2026-01-05T09:00",
		"2026-01-05T09:30",
		"2026-01-31T17:30",
	]);
});

test("positions the period doesn't have are left out", () => {
	expect(list("2026-01-01", "FREQ=MONTHLY;BYDAY=MO;BYSETPOS=5,-5", 4)).toEqual([
		"2026-01-01",
		"2026-03-02",
		"2026-03-30",
		"2026-06-01",
	]);
});

test("a series is only read", () => {
	const rule: RecurrenceRule = Object.freeze({
		frequency: "daily",
		byHour: Object.freeze([17, 9]) as number[],
		bySetPosition: Object.freeze([-1, 1]) as number[],
	});
	// It can have more in it, such as an app's own booking.
	const booking = Object.freeze({
		title: "Team meeting",
		start: Object.freeze(read("2026-01-01T09:00")),
		rule,
	});
	expect(write(recurrenceNext(booking, booking.start))).toBe(
		"2026-01-01T17:00",
	);
});

describe("what isn't valid", () => {
	const at = localDateTimeFromString("2026-01-01T09:00");
	const daily: RecurrenceRule = { frequency: "daily" };
	const START = "the start must be a Day or a LocalDateTime";

	test.each<[string, unknown, string]>([
		["no series", undefined, "it must be an object with a start and a rule"],
		["no start", { rule: daily }, START],
		["a start as text", { start: "2026-01-01", rule: daily }, START],
		[
			"a day that doesn't exist",
			{ start: { year: 2026, month: 2, day: 30 }, rule: daily },
			START,
		],
		[
			"milliseconds",
			{ start: localDateTimeFromString("2026-01-01T09:00:00.5"), rule: daily },
			"the start has milliseconds: dates are whole seconds",
		],
		[
			"a start after 9999",
			{ start: day(10000, 1, 1), rule: daily },
			"the start must be in the years 0 to 9999, not 10000",
		],
		[
			"a start before the year 0",
			{ start: day(-1, 1, 1), rule: daily },
			"the start must be in the years 0 to 9999, not -1",
		],
		[
			"an hourly rule from a day",
			{ start: day(2026, 1, 1), rule: { frequency: "hourly" } },
			"the start is a day, and the rule is hourly: it needs a start with a time",
		],
	])("%s", (_, value, why) => {
		const s = value as RecurrenceSeries;
		const error = new RangeError(`Invalid recurrence series: ${why}`);
		expect(() => recurrenceNext(s, at)).toThrow(error);
		expect(() => recurrencePrevious(s, at)).toThrow(error);
		expect(() => recurrenceBetween(s, { from: at, before: at })).toThrow(error);
		expect(() => recurrenceSeries(s)).toThrow(error);
		expect(isRecurrenceSeries(s)).toBe(false);
	});

	test("the rule", () => {
		const rule = { frequency: "monthly", byWeekNo: [20] } as const;
		const message =
			"Invalid recurrence rule: byWeekNo needs a yearly rule, and this one is monthly";
		expect(() => recurrenceNext({ start: at, rule }, at)).toThrow(message);
		expect(() => recurrenceSeries({ start: at, rule })).toThrow(message);
		expect(isRecurrenceSeries({ start: at, rule })).toBe(false);
	});

	test("a zone, for the functions without one", () => {
		const s = { start: at, rule: daily, zone: "America/New_York" };
		// @ts-expect-error: it has a zone
		expect(() => recurrenceNext(s, at)).toThrow(
			"it has a zone, so use the function whose name ends in InZone",
		);
	});

	test("a point that isn't the same kind of value as the start", () => {
		const timed = { start: at, rule: daily };
		const days = { start: at.day, rule: daily };
		const wants = (kind: string) =>
			`it must be a ${kind}, like the start of the series`;
		// @ts-expect-error: a day, and the start has a time
		expect(() => recurrenceNext(timed, at.day)).toThrow(
			new RangeError(`Invalid after: ${wants("LocalDateTime")}`),
		);
		// @ts-expect-error: an instant takes a zone
		expect(() => recurrencePrevious(timed, Date.now())).toThrow(
			new RangeError(`Invalid before: ${wants("LocalDateTime")}`),
		);
		// @ts-expect-error: a time, and the start is a day
		expect(() => recurrenceNext(days, at)).toThrow(
			new RangeError(`Invalid after: ${wants("Day")}`),
		);
		expect(() =>
			// @ts-expect-error: only one of them is a day
			recurrenceBetween(days, { from: at.day, before: at }),
		).toThrow(new RangeError(`Invalid before: ${wants("Day")}`));
		expect(() =>
			recurrenceNext(days, { year: 2026, month: 2, day: 30 }),
		).toThrow(new RangeError(`Invalid after: ${wants("Day")}`));
	});

	test("a range that ends two ways, or not at all", () => {
		const days = { start: at.day, rule: daily };
		const from = at.day;
		expect(() =>
			// @ts-expect-error: one or the other
			recurrenceBetween(days, { from, before: from, count: 5 }),
		).toThrow(
			new RangeError("Invalid range: it has both a before and a count"),
		);
		// @ts-expect-error: it needs an end
		expect(() => recurrenceBetween(days, { from })).toThrow(
			"Invalid before: it must be a Day",
		);
		for (const count of [-1, 1.5, NaN, Infinity, "5" as never]) {
			expect(() => recurrenceBetween(days, { from, count })).toThrow(
				"Invalid count: it must be a whole number, not ",
			);
		}
	});
});

test("random rules have the dates that following the RFC step by step gives", () => {
	const rng = new RNG("recurrence");
	const random = () => rng.rand();
	let dates = 0;
	for (let i = 0; i < 40; i++) {
		const zone = ZONES[i % ZONES.length];
		dates += compare(randomSeries(zone, random), zone, random);
	}
	// Most of them have more than the start.
	expect(dates).toBeGreaterThan(1000);
});
