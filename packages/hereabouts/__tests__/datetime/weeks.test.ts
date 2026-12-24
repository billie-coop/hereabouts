import {
	dateFromUnixEpoch,
	dateWeekOfYear,
	dateYearOfWeekOfYear,
	gregorianCalendar,
} from "../../src";
import {
	type Day,
	day,
	dayEndOf,
	dayFromEpochDay,
	dayFromString,
	dayFromWeekOfYear,
	dayNthWeekdayOf,
	dayOfWeek,
	dayRange,
	dayStartOf,
	dayStartOfWeek,
	dayToEpochDay,
	dayToString,
	dayWeekOfYear,
	weeksInYear,
} from "../../src/datetime";

const p = dayFromString;
const FIRST = dayFromEpochDay(-100000000); // -271821-04-20, a Tuesday
const LAST = dayFromEpochDay(100000000); // +275760-09-13, a Saturday

const [SUN, MON, TUE, , THU, FRI, SAT] = [1, 2, 3, 4, 5, 6, 7];

describe("nth weekday", () => {
	const nth = (
		text: string,
		n: number,
		weekday: number,
		unit: "month" | "year",
	) => {
		const d = dayNthWeekdayOf(p(text), n, weekday, unit);
		return d && dayToString(d);
	};

	test("of a month", () => {
		expect(nth("2026-12-31", 2, TUE, "month")).toEqual("2026-12-08");
		expect(nth("2026-12-01", -1, FRI, "month")).toEqual("2026-12-25");
		// December 2026 has five Thursdays and four Mondays.
		expect(nth("2026-12-01", 5, THU, "month")).toEqual("2026-12-31");
		expect(nth("2026-12-01", -5, THU, "month")).toEqual("2026-12-03");
		expect(nth("2026-12-01", 5, MON, "month")).toBeUndefined();
		expect(nth("2026-12-01", -5, MON, "month")).toBeUndefined();
		// The only fifth weekday February can have is on a leap day.
		expect(nth("2024-02-01", 5, THU, "month")).toEqual("2024-02-29");
		expect(nth("2024-02-01", 5, FRI, "month")).toBeUndefined();
		expect(nth("2026-02-01", 5, SUN, "month")).toBeUndefined();
	});

	test("of a year", () => {
		// RFC 5545's example, FREQ=YEARLY;BYDAY=20MO.
		expect(nth("1997-05-19", 20, MON, "year")).toEqual("1997-05-19");
		expect(nth("1998-05-19", 20, MON, "year")).toEqual("1998-05-18");
		expect(nth("1999-05-19", 20, MON, "year")).toEqual("1999-05-17");
		// 2026 starts and ends on a Thursday.
		expect(nth("2026-06-01", 53, THU, "year")).toEqual("2026-12-31");
		expect(nth("2026-06-01", -53, THU, "year")).toEqual("2026-01-01");
		expect(nth("2026-06-01", 53, FRI, "year")).toBeUndefined();
		// A leap year starting on a Saturday ends on a Sunday, and has 53 of both.
		expect(nth("2028-06-01", 53, SAT, "year")).toEqual("2028-12-30");
		expect(nth("2028-06-01", 53, SUN, "year")).toEqual("2028-12-31");
	});

	test("matches counting the days", () => {
		const check = (d: Day, unit: "month" | "year", counts: number[]) => {
			const days = dayRange(dayStartOf(d, unit), dayEndOf(d, unit));
			for (let weekday = 1; weekday <= 7; weekday++) {
				const all = days.filter((e) => dayOfWeek(e) === weekday);
				for (const n of counts) {
					expect(dayNthWeekdayOf(d, n, weekday, unit)).toEqual(all[n - 1]);
					expect(dayNthWeekdayOf(d, -n, weekday, unit)).toEqual(
						all[all.length - n],
					);
				}
			}
		};
		for (const d of dayRange(day(2023, 1, 9), day(2024, 12, 9), {
			months: 1,
		})) {
			check(d, "month", [1, 2, 3, 4, 5, 6]);
		}
		check(day(2023, 7, 1), "year", [1, 26, 52, 53, 54]);
		check(day(2024, 7, 1), "year", [1, 26, 52, 53, 54]);
	});

	test("invalid input and the ends of the range", () => {
		const d = day(2026, 12, 1);
		for (const n of [0, 1.5, NaN, Infinity]) {
			expect(() => dayNthWeekdayOf(d, n, MON, "month")).toThrow(RangeError);
		}
		for (const weekday of [0, 8, 2.5, NaN]) {
			expect(() => dayNthWeekdayOf(d, 1, weekday, "month")).toThrow(RangeError);
		}
		expect(() =>
			dayNthWeekdayOf({ year: 2026, month: 2, day: 30 }, 1, MON, "month"),
		).toThrow(RangeError);
		expect(dayNthWeekdayOf(d, 1e300, MON, "year")).toBeUndefined();

		expect(dayNthWeekdayOf(LAST, 2, SAT, "month")).toEqual(LAST);
		expect(() => dayNthWeekdayOf(LAST, -1, SAT, "month")).toThrow(RangeError);
		expect(dayNthWeekdayOf(FIRST, 3, TUE, "month")).toEqual(FIRST);
		expect(() => dayNthWeekdayOf(FIRST, 1, TUE, "month")).toThrow(RangeError);
	});
});

describe("week numbers", () => {
	test("ISO weeks around the new year", () => {
		const cases: [string, number, number][] = [
			["2026-12-15", 2026, 51],
			["2026-12-28", 2026, 53],
			["2027-01-01", 2026, 53],
			["2027-01-03", 2026, 53],
			["2027-01-04", 2027, 1],
			["2024-12-29", 2024, 52],
			["2024-12-30", 2025, 1],
			["2020-12-31", 2020, 53], // a leap year
			["2021-01-03", 2020, 53],
			["2022-01-01", 2021, 52],
			["2024-02-29", 2024, 9],
		];
		for (const [text, year, week] of cases) {
			expect(dayWeekOfYear(p(text))).toEqual({ year, week });
		}
		expect([2020, 2024, 2025, 2026, 2027].map((y) => weeksInYear(y))).toEqual([
			53, 52, 52, 53, 52,
		]);
		// RFC 5545's example, FREQ=YEARLY;BYWEEKNO=20;BYDAY=MO.
		expect(
			[1997, 1998, 1999].map((year) =>
				dayToString(dayFromWeekOfYear({ year, week: 20 })),
			),
		).toEqual(["1997-05-12", "1998-05-11", "1999-05-17"]);
	});

	test("other first days and minimum days", () => {
		// United States: weeks start on Sunday and the one with 1 January is week 1.
		expect(dayWeekOfYear(p("2027-01-01"), SUN, 1)).toEqual({
			year: 2027,
			week: 1,
		});
		expect(dayWeekOfYear(p("2026-12-26"), SUN, 1)).toEqual({
			year: 2026,
			week: 52,
		});
		expect(dayToString(dayFromWeekOfYear({ year: 2027, week: 1 }, 1, 1))).toBe(
			"2026-12-27",
		);
		expect(weeksInYear(2026, SUN, 1)).toEqual(52);
		// Sunday weeks with ISO's four days, as in RRULE's WKST=SU.
		expect(dayToString(dayFromWeekOfYear({ year: 2026, week: 1 }, SUN))).toBe(
			"2026-01-04",
		);
	});

	test("agrees with the calendars, and weeks turn back into days", () => {
		// 28 years have every kind of year: each starting weekday, leap or not.
		const wrong: string[] = [];
		for (let year = 2001; year <= 2028; year++) {
			for (const d of dayRange(day(year, 12, 25), day(year + 1, 1, 7))) {
				const epoch = dayToEpochDay(d) * 86400000;
				for (let first = 1; first <= 7; first++) {
					for (let min = 1; min <= 7; min++) {
						const w = dayWeekOfYear(d, first, min);
						const c = dateFromUnixEpoch(
							gregorianCalendar,
							epoch,
							"UTC",
							first,
							min,
						);
						if (
							w.week !== dateWeekOfYear(c) ||
							w.year !== dateYearOfWeekOfYear(c) ||
							dayToString(dayFromWeekOfYear(w, first, min)) !==
								dayToString(dayStartOfWeek(d, first))
						) {
							wrong.push(`${dayToString(d)} ${first} ${min}`);
						}
					}
				}
			}
		}
		expect(wrong).toEqual([]);
	});

	test("invalid input", () => {
		const d = day(2026, 1, 1);
		for (const [first, min] of [
			[0, 4],
			[8, 4],
			[1.5, 4],
			[2, 0],
			[2, 8],
			[2, NaN],
		]) {
			expect(() => dayWeekOfYear(d, first, min)).toThrow(RangeError);
			expect(() => weeksInYear(2026, first, min)).toThrow(RangeError);
			expect(() =>
				dayFromWeekOfYear({ year: 2026, week: 1 }, first, min),
			).toThrow(RangeError);
		}
		for (const w of [
			{ year: 2025, week: 53 }, // 2025 has 52
			{ year: 2026, week: 54 },
			{ year: 2026, week: 0 },
			{ year: 2026, week: -1 },
			{ year: 2026, week: 1.5 },
			{ year: 2026.5, week: 1 },
			{ year: 2026 },
			null,
		] as any[]) {
			expect(() => dayFromWeekOfYear(w)).toThrow(RangeError);
		}
		expect(() => dayWeekOfYear({ year: 2026, month: 2, day: 30 })).toThrow(
			RangeError,
		);
	});

	test("the ends of the range", () => {
		expect(dayWeekOfYear(LAST)).toEqual({ year: 275760, week: 37 });
		expect(dayWeekOfYear(FIRST)).toEqual({ year: -271821, week: 16 });
		// The first week starts on the Monday before the first day.
		expect(() => dayFromWeekOfYear(dayWeekOfYear(FIRST))).toThrow(RangeError);
		expect(dayFromWeekOfYear({ year: -271821, week: 17 })).toEqual(
			dayFromEpochDay(-100000000 + 6),
		);
		expect(() => dayFromWeekOfYear({ year: 275760, week: 38 })).toThrow(
			RangeError,
		);
		expect(weeksInYear(275760)).toEqual(52);
		for (const year of [275761, -271822, 1e300, NaN]) {
			expect(() => weeksInYear(year)).toThrow(RangeError);
		}
	});
});
