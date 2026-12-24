import {
	day,
	instantToString,
	localDateTimeFromString,
	localDateTimeToString,
} from "../../src/datetime";
import {
	recurrenceBetweenInZone,
	type RecurrenceDateInZone,
	recurrenceNextInZone,
	recurrencePreviousInZone,
	recurrenceRuleFromString,
	type RecurrenceSeriesInZone,
} from "../../src/recurrence";

/** The dates in a zone when the clocks change, in both directions and by instant. */

const NY = "America/New_York";

const series = (
	start: string,
	rule: string,
	zone: string,
): RecurrenceSeriesInZone => ({
	start: localDateTimeFromString(start),
	rule: recurrenceRuleFromString(rule),
	zone,
});

/** `2026-03-08T03:30-04:00` */
const write = (d: RecurrenceDateInZone | undefined, zone: string) => {
	if (!d) {
		return undefined;
	}
	const text = instantToString(d.instant, zone).replace(":00.000", "");
	// `start` is what the clocks show at `instant`.
	expect(text.startsWith(localDateTimeToString(d.start).slice(0, 16))).toBe(
		true,
	);
	return text;
};

/** The first dates, found one after the other, and checked against the other two functions. */
const list = (start: string, rule: string, zone: string, most: number) => {
	const s = series(start, rule, zone);
	const found: RecurrenceDateInZone[] = [];
	let d = recurrenceNextInZone(s, 0);
	while (d && found.length < most) {
		found.push(d);
		d = recurrenceNextInZone(s, d.instant);
	}
	const before = d ? d.instant : Date.UTC(2100, 0);
	expect(recurrenceBetweenInZone(s, { from: 0, before })).toEqual(found);
	expect(recurrenceBetweenInZone(s, { from: 0, count: most })).toEqual(found);
	found.forEach((f, i) => {
		expect(recurrencePreviousInZone(s, f.instant)).toEqual(found[i - 1]);
	});
	return found.map((f) => write(f, zone));
};

test("the time on the clock stays the same", () => {
	expect(list("2026-03-06T09:00", "FREQ=DAILY", NY, 4)).toEqual([
		"2026-03-06T09:00-05:00",
		"2026-03-07T09:00-05:00",
		"2026-03-08T09:00-04:00",
		"2026-03-09T09:00-04:00",
	]);
	// Every 12 hours stays at 8:00 and 20:00.
	expect(list("2026-10-31T08:00", "FREQ=HOURLY;INTERVAL=12", NY, 4)).toEqual([
		"2026-10-31T08:00-04:00",
		"2026-10-31T20:00-04:00",
		"2026-11-01T08:00-05:00",
		"2026-11-01T20:00-05:00",
	]);
});

describe("a time that is skipped", () => {
	test("moves forward by the length of the gap", () => {
		// New York skips 2:00 to 3:00.
		expect(list("2026-03-07T02:30", "FREQ=DAILY", NY, 3)).toEqual([
			"2026-03-07T02:30-05:00",
			"2026-03-08T03:30-04:00",
			"2026-03-09T02:30-04:00",
		]);
		// Lord Howe Island skips 2:00 to 2:30.
		expect(
			list("2026-10-03T02:10", "FREQ=DAILY", "Australia/Lord_Howe", 3),
		).toEqual([
			"2026-10-03T02:10+10:30",
			"2026-10-04T02:40+11:00",
			"2026-10-05T02:10+11:00",
		]);
		// Santiago skips midnight to 1:00, on a Sunday in September.
		expect(
			list("2026-08-30T00:00", "FREQ=WEEKLY", "America/Santiago", 3),
		).toEqual([
			"2026-08-30T00:00-04:00",
			"2026-09-06T01:00-03:00",
			"2026-09-13T00:00-03:00",
		]);
		// The start too
		expect(list("2026-03-08T02:30", "FREQ=DAILY", NY, 2)).toEqual([
			"2026-03-08T03:30-04:00",
			"2026-03-09T02:30-04:00",
		]);
	});

	test("onto another date, comes out once, and both count", () => {
		// 1:00, 2:00 (which becomes 3:00), 3:00 and 4:00
		expect(list("2026-03-08T01:00", "FREQ=HOURLY;COUNT=4", NY, 9)).toEqual([
			"2026-03-08T01:00-05:00",
			"2026-03-08T03:00-04:00",
			"2026-03-08T04:00-04:00",
		]);
		// Samoa skipped all of 30 December 2011.
		expect(
			list("2011-12-28T09:00", "FREQ=DAILY;COUNT=5", "Pacific/Apia", 9),
		).toEqual([
			"2011-12-28T09:00-10:00",
			"2011-12-29T09:00-10:00",
			"2011-12-31T09:00+14:00",
			"2012-01-01T09:00+14:00",
		]);
	});

	test("past another date, comes out after it", () => {
		// 2:30 becomes 3:30, which is after 3:00.
		const rule = "FREQ=DAILY;BYHOUR=2,3;BYMINUTE=0,30;COUNT=6";
		expect(list("2026-03-07T03:30", rule, NY, 9)).toEqual([
			"2026-03-07T03:30-05:00",
			"2026-03-08T03:00-04:00",
			"2026-03-08T03:30-04:00",
			"2026-03-09T02:00-04:00",
		]);
		expect(
			list("2026-03-08T02:45", "FREQ=HOURLY;BYMINUTE=15,45;COUNT=3", NY, 9),
		).toEqual(["2026-03-08T03:15-04:00", "2026-03-08T03:45-04:00"]);
	});

	test("is found from a time that is already past it on the clock", () => {
		const s = series("2026-03-01T02:30", "FREQ=DAILY", NY);
		// It's 3:10, and today's 2:30 is still to come, at 3:30.
		const now = Date.parse("2026-03-08T07:10Z");
		expect(write(recurrenceNextInZone(s, now), NY)).toBe(
			"2026-03-08T03:30-04:00",
		);
		expect(write(recurrencePreviousInZone(s, now), NY)).toBe(
			"2026-03-07T02:30-05:00",
		);
	});

	test("is found when it's the last one", () => {
		const s = series("2026-03-08T02:30", "FREQ=DAILY;COUNT=1", NY);
		const at = Date.parse("2026-03-08T07:30Z");
		expect(recurrenceNextInZone(s, at - 1)!.instant).toBe(at);
		expect(recurrenceNextInZone(s, at)).toBeUndefined();
		expect(recurrencePreviousInZone(s, at)).toBeUndefined();
		expect(recurrencePreviousInZone(s, at + 1)!.instant).toBe(at);
	});
});

describe("a time that happens twice", () => {
	test("is the first one", () => {
		expect(list("2026-10-31T01:30", "FREQ=DAILY", NY, 3)).toEqual([
			"2026-10-31T01:30-04:00",
			"2026-11-01T01:30-04:00",
			"2026-11-02T01:30-05:00",
		]);
		expect(
			list("2026-04-04T01:45", "FREQ=DAILY", "Australia/Lord_Howe", 3),
		).toEqual([
			"2026-04-04T01:45+11:00",
			"2026-04-05T01:45+11:00",
			"2026-04-06T01:45+10:30",
		]);
		// Nothing in the second hour: 1:30 again isn't another date.
		expect(list("2026-11-01T00:30", "FREQ=HOURLY", NY, 3)).toEqual([
			"2026-11-01T00:30-04:00",
			"2026-11-01T01:30-04:00",
			"2026-11-01T02:30-05:00",
		]);
	});

	test("is over in the second one", () => {
		const s = series("2026-10-01T01:30", "FREQ=DAILY", NY);
		// It's 1:10 for the second time.
		const now = Date.parse("2026-11-01T06:10Z");
		expect(write(recurrenceNextInZone(s, now), NY)).toBe(
			"2026-11-02T01:30-05:00",
		);
		expect(write(recurrencePreviousInZone(s, now), NY)).toBe(
			"2026-11-01T01:30-04:00",
		);
	});
});

test("until is a time on the clock there", () => {
	// 2:30 isn't after 2:45, though the clocks show 3:30 then.
	expect(
		list("2026-03-07T02:30", "FREQ=DAILY;UNTIL=20260308T024500", NY, 9),
	).toEqual(["2026-03-07T02:30-05:00", "2026-03-08T03:30-04:00"]);
	expect(list("2026-03-07T21:30", "FREQ=DAILY;UNTIL=20260308", NY, 9)).toEqual([
		"2026-03-07T21:30-05:00",
		"2026-03-08T21:30-04:00",
	]);
});

test("between has from, and not before", () => {
	const s = series("2026-12-01T09:00", "FREQ=DAILY", "UTC");
	const between = (from: number, before: number) =>
		recurrenceBetweenInZone(s, { from, before }).length;
	const nine = Date.UTC(2026, 11, 8, 9);
	expect(between(nine, nine + 1)).toBe(1);
	expect(between(nine, nine)).toBe(0);
	expect(between(nine - 1, nine)).toBe(0);
	expect(between(nine, nine + 86400000)).toBe(1);
	expect(between(nine + 1, nine - 1)).toBe(0);
	// Like elsewhere, a fraction of a millisecond is left off.
	expect(between(nine + 0.5, nine + 1.5)).toBe(1);
});

test("a day in a range is when it starts in the zone", () => {
	const between = (
		s: RecurrenceSeriesInZone,
		range: Parameters<typeof recurrenceBetweenInZone>[1],
	) => recurrenceBetweenInZone(s, range).map((d) => d.id);
	// Midnight is 5:00 in UTC, and 4:00 after the clocks change on the 8th.
	const daily = series("2026-03-01T00:00", "FREQ=DAILY", NY);
	const from = day(2026, 3, 8);
	const ids = ["2026-03-08T00:00:00", "2026-03-09T00:00:00"];
	expect(between(daily, { from, before: day(2026, 3, 10) })).toEqual(ids);
	expect(between(daily, { from, count: 2 })).toEqual(ids);
	// One end can be a day, and the other an instant.
	const before = Date.UTC(2026, 2, 9, 4);
	expect(between(daily, { from, before })).toEqual(ids.slice(0, 1));
	expect(between(daily, { from, before: before + 1 })).toEqual(ids);
	// The same days are other instants in another zone.
	const tokyo = { ...daily, zone: "Asia/Tokyo" };
	expect(between(tokyo, { from, count: 2 })).toEqual(ids);
	// Midnight is skipped there on this day, which starts at 1:00.
	const cairo = series("2026-04-01T00:00", "FREQ=DAILY", "Africa/Cairo");
	expect(between(cairo, { from: day(2026, 4, 24), count: 1 })).toEqual([
		"2026-04-24T00:00:00",
	]);
});

test("a zone can be an alias, in any letter case", () => {
	const s = series("2026-12-01T09:00", "FREQ=DAILY", "asia/calcutta");
	expect(recurrenceNextInZone(s, 0)!.instant).toBe(
		Date.UTC(2026, 11, 1, 3, 30),
	);
});

test("the ends of the range of instants", () => {
	const s = series("2026-12-01T09:00", "FREQ=DAILY;COUNT=2", "Asia/Tokyo");
	const most = 8.64e15;
	expect(recurrenceNextInZone(s, -most)!.start).toEqual(s.start);
	expect(recurrenceNextInZone(s, most)).toBeUndefined();
	expect(recurrencePreviousInZone(s, -most)).toBeUndefined();
	expect(recurrencePreviousInZone(s, most)!.start.day).toEqual(
		day(2026, 12, 2),
	);
	expect(
		recurrenceBetweenInZone(s, { from: -most, before: most }),
	).toHaveLength(2);
});

describe("what isn't valid", () => {
	const s = series("2026-12-01T09:00", "FREQ=DAILY", NY);

	test.each([
		["an unknown zone", "Mars/Olympus", 'Unknown time zone: "Mars/Olympus"'],
		["no zone", undefined, "Unknown time zone: undefined"],
	])("%s", (_, zone, message) => {
		const bad = { ...s, zone } as RecurrenceSeriesInZone;
		expect(() => recurrenceNextInZone(bad, 0)).toThrow(new RangeError(message));
		expect(() => recurrencePreviousInZone(bad, 0)).toThrow(RangeError);
		expect(() => recurrenceBetweenInZone(bad, { from: 0, before: 1 })).toThrow(
			RangeError,
		);
	});

	test("a start that is a day", () => {
		// @ts-expect-error: it needs a time
		expect(() => recurrenceNextInZone({ ...s, start: s.start.day }, 0)).toThrow(
			new RangeError(
				"Invalid recurrence series: the start is a day, which is the same in every zone, so use the function whose name doesn't end in InZone",
			),
		);
	});

	test("an instant", () => {
		for (const t of [NaN, Infinity, 8.64e15 + 1]) {
			expect(() => recurrenceNextInZone(s, t)).toThrow("Invalid instant");
			expect(() => recurrencePreviousInZone(s, t)).toThrow("Invalid instant");
			expect(() => recurrenceBetweenInZone(s, { from: 0, before: t })).toThrow(
				"Invalid instant",
			);
		}
		const from = s.start as never;
		expect(() => recurrenceBetweenInZone(s, { from, count: 1 })).toThrow(
			"Invalid instant",
		);
	});
});
