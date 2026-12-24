import {
	day,
	dayAdd,
	dayFromEpochDay,
	dayFromInstant,
	instantParse,
	instantToString,
	isLocalDateTime,
	type LocalDateTime,
	type LocalDateTimeDuration,
	localDateTime,
	localDateTimeAdd,
	localDateTimeCompare,
	localDateTimeFromInstant,
	localDateTimeFromString,
	localDateTimeParse,
	localDateTimeToInstant,
	localDateTimeToString,
	timeOfDay,
	timeOfDayFromInstant,
} from "../../src/datetime";

const s = localDateTimeToString;
const p = localDateTimeFromString;

const NY = "America/New_York";
const FIRST = dayFromEpochDay(-100000000);
const LAST = dayFromEpochDay(100000000);

// What a caller can hand over from JSON or untyped code.
const BAD: any[] = [
	{ day: { year: 2026, month: 2, day: 30 }, time: timeOfDay(9) },
	{ day: day(2026, 1, 1), time: { hour: 24, minute: 0, second: 0, millis: 0 } },
	{ day: day(2026, 1, 1) },
	day(2026, 1, 1),
	"2026-01-01T09:00:00",
	null,
	undefined,
];

test("create and check", () => {
	const dt = localDateTime(day(2026, 12, 15), timeOfDay(9));
	expect(dt).toEqual({
		day: { year: 2026, month: 12, day: 15 },
		time: { hour: 9, minute: 0, second: 0, millis: 0 },
	});
	expect(isLocalDateTime(dt)).toBe(true);
	expect(isLocalDateTime(JSON.parse(JSON.stringify(dt)))).toBe(true);

	for (const bad of BAD) {
		expect(isLocalDateTime(bad)).toBe(false);
		expect(() => localDateTimeToString(bad)).toThrow(RangeError);
		expect(() => localDateTimeCompare(dt, bad)).toThrow(RangeError);
		expect(() => localDateTimeCompare(bad, dt)).toThrow(RangeError);
		expect(() => localDateTimeAdd(bad, { days: 1 })).toThrow(RangeError);
		expect(() => localDateTimeToInstant(bad, "UTC")).toThrow(RangeError);
	}
	expect(() => localDateTime(BAD[0].day, timeOfDay(9))).toThrow(RangeError);
	expect(() => localDateTime(day(2026, 1, 1), BAD[1].time)).toThrow(RangeError);
});

test("parse and format", () => {
	const nine = localDateTime(day(2026, 12, 15), timeOfDay(9));
	for (const text of [
		"2026-12-15T09:00",
		"2026-12-15T09:00:00",
		"2026-12-15t09:00:00.000",
		"2026-12-15 09:00:00",
	]) {
		expect(localDateTimeParse(text)).toEqual(nine);
	}

	// Seconds are always written, milliseconds only when there are some.
	expect(s(nine)).toEqual("2026-12-15T09:00:00");
	expect(s(p("2026-12-15T09:00:07"))).toEqual("2026-12-15T09:00:07");
	expect(s(p("2026-12-15T09:00:00.25"))).toEqual("2026-12-15T09:00:00.250");
	expect(s(p("2026-12-15 09:00:07.123456"))).toEqual("2026-12-15T09:00:07.123");
	expect(s(p("-000044-03-15T12:00"))).toEqual("-000044-03-15T12:00:00");

	for (const bad of [
		"2026-12-15", // a day
		"09:00",
		"2026-12-15T09:00Z", // instants
		"2026-12-15T09:00:00-05:00",
		"2026-02-29T09:00",
		"2026-12-15T24:00",
		"2026-12-15T09",
		"2026-12-15T",
		"2026-12-15  09:00",
		" 2026-12-15T09:00",
		"2026-12-15T09:00\n",
		"",
		undefined as any,
	]) {
		expect(localDateTimeParse(bad)).toBeUndefined();
		expect(() => localDateTimeFromString(bad)).toThrow(RangeError);
	}
});

test("compare, and text that sorts the same way", () => {
	const sorted = [
		"0999-12-31T23:59:59.999",
		"2026-12-14T23:59:59",
		"2026-12-15T00:00:00",
		"2026-12-15T09:00:00",
		"2026-12-15T09:00:00.001",
		"2026-12-15T09:00:00.250",
		"2026-12-15T09:00:01",
		"2026-12-15T09:01:00",
		"2026-12-15T10:00:00",
		"2027-01-01T00:00:00",
	];
	const reversed = sorted.slice().reverse();
	expect(reversed.map(p).sort(localDateTimeCompare).map(s)).toEqual(sorted);
	expect(reversed.slice().sort()).toEqual(sorted);
	expect(localDateTimeCompare(p(sorted[0]), p(sorted[1]))).toEqual(-1);
	expect(localDateTimeCompare(p(sorted[3]), p(sorted[2]))).toEqual(1);
	expect(localDateTimeCompare(p(sorted[3]), p(sorted[3]))).toEqual(0);
});

test("add", () => {
	const cases: [string, LocalDateTimeDuration, string][] = [
		// Time carries over midnight, both ways, and over month and year ends.
		["2026-12-15T23:30:00", { minutes: 45 }, "2026-12-16T00:15:00"],
		["2026-12-15T00:15:00", { minutes: -45 }, "2026-12-14T23:30:00"],
		["2026-12-31T23:59:59.999", { millis: 1 }, "2027-01-01T00:00:00"],
		["2027-01-01T00:00:00", { seconds: -1 }, "2026-12-31T23:59:59"],
		["2024-02-28T12:00:00", { hours: 12 }, "2024-02-29T00:00:00"],
		["2026-02-28T12:00:00", { hours: 12 }, "2026-03-01T00:00:00"],
		["2026-12-15T09:00:00", { hours: 72 }, "2026-12-18T09:00:00"],
		["2026-12-15T09:00:00", { hours: 25, minutes: -60 }, "2026-12-16T09:00:00"],
		// Days and longer leave the time alone and clamp to the month end.
		["2026-01-31T09:00:00", { months: 1 }, "2026-02-28T09:00:00"],
		["2024-02-29T09:00:00", { years: 1 }, "2025-02-28T09:00:00"],
		["2026-12-15T09:00:00", { weeks: 2, days: 3 }, "2027-01-01T09:00:00"],
		// Months first, then days, then time.
		["2026-01-31T23:00:00", { months: 1, hours: 2 }, "2026-03-01T01:00:00"],
		["2026-03-31T00:30:00", { months: -1, hours: -1 }, "2026-02-27T23:30:00"],
		["2026-12-15T09:00:00", {}, "2026-12-15T09:00:00"],
	];
	for (const [from, duration, to] of cases) {
		expect(s(localDateTimeAdd(p(from), duration))).toEqual(to);
	}

	// The day part is dayAdd's.
	const d = day(2026, 1, 31);
	const duration = { years: 2, months: 1, weeks: 1, days: -3 };
	const moved = localDateTimeAdd(localDateTime(d, timeOfDay(9)), duration);
	expect(moved).toEqual(localDateTime(dayAdd(d, duration), timeOfDay(9)));

	const dt = p("2026-12-15T09:00:00");
	for (const bad of [
		{ hours: 1.5 },
		{ minutes: NaN },
		{ seconds: Infinity },
		{ days: 0.5 },
		{ months: 0.5 },
	]) {
		expect(() => localDateTimeAdd(dt, bad)).toThrow(RangeError);
	}
});

test("add at the ends of the range", () => {
	const last = localDateTime(LAST, timeOfDay(23, 59));
	const first = localDateTime(FIRST, timeOfDay(0));
	expect(() => localDateTimeAdd(last, { minutes: 1 })).toThrow(RangeError);
	expect(() => localDateTimeAdd(first, { millis: -1 })).toThrow(RangeError);
	expect(() => localDateTimeAdd(first, { hours: 1e300 })).toThrow(RangeError);
	// Only the result has to be in range.
	expect(localDateTimeAdd(last, { days: 1, hours: -24 })).toEqual(last);
	// Milliseconds past 2^53, from one end to the other, are still exact.
	const start = localDateTime(FIRST, timeOfDay(0, 0, 0, 1));
	expect(localDateTimeAdd(start, { millis: 17280000000000002 })).toEqual(
		localDateTime(LAST, timeOfDay(0, 0, 0, 3)),
	);
});

test("to an instant, across clock changes", () => {
	const at = (text: string, zone: string, options?: any) =>
		instantToString(localDateTimeToInstant(p(text), zone, options), zone);

	expect(at("2026-12-15T09:00", NY)).toEqual("2026-12-15T09:00:00.000-05:00");
	// Skipped: 02:00 to 03:00 on 8 March 2026.
	expect(at("2026-03-08T02:30", NY)).toEqual("2026-03-08T03:30:00.000-04:00");
	expect(at("2026-03-08T02:30", NY, { disambiguation: "earlier" })).toEqual(
		"2026-03-08T01:30:00.000-05:00",
	);
	// Twice: 01:00 to 02:00 on 1 November 2026.
	expect(at("2026-11-01T01:30", NY)).toEqual("2026-11-01T01:30:00.000-04:00");
	expect(at("2026-11-01T01:30", NY, { disambiguation: "later" })).toEqual(
		"2026-11-01T01:30:00.000-05:00",
	);
	for (const text of ["2026-03-08T02:30", "2026-11-01T01:30"]) {
		expect(() => at(text, NY, { disambiguation: "reject" })).toThrow(
			RangeError,
		);
	}
	expect(() => at("2026-12-15T09:00", "Mars/Olympus")).toThrow(RangeError);

	const midnight = (d: LocalDateTime["day"]) => localDateTime(d, timeOfDay(0));
	expect(localDateTimeToInstant(midnight(LAST), "UTC")).toEqual(8.64e15);
	expect(localDateTimeToInstant(midnight(FIRST), "UTC")).toEqual(-8.64e15);
	expect(() => localDateTimeToInstant(midnight(LAST), NY)).toThrow(RangeError);
});

test("from an instant", () => {
	const t = instantParse("2027-01-01T02:00:00.250Z")!;
	expect(s(localDateTimeFromInstant(t, NY))).toEqual("2026-12-31T21:00:00.250");
	expect(s(localDateTimeFromInstant(t, "Asia/Tokyo"))).toEqual(
		"2027-01-01T11:00:00.250",
	);
	// Both 01:30s on the day the clocks go back read the same.
	for (const text of ["2026-11-01T05:30Z", "2026-11-01T06:30Z"]) {
		expect(s(localDateTimeFromInstant(instantParse(text)!, NY))).toEqual(
			"2026-11-01T01:30:00",
		);
	}
	for (const at of [t, 0, -1, -0.5, 1.9, 8.64e15, -8.64e15]) {
		expect(localDateTimeFromInstant(at, "UTC")).toEqual({
			day: dayFromInstant(at, "UTC"),
			time: timeOfDayFromInstant(at, "UTC"),
		});
	}
	expect(() => localDateTimeFromInstant(NaN, NY)).toThrow(RangeError);
	expect(() => localDateTimeFromInstant(t, "Mars/Olympus")).toThrow(RangeError);
});
