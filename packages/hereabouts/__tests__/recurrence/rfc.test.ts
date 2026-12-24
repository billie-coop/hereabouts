import {
	dayFromString,
	dayToString,
	instantToString,
	localDateTimeFromString,
} from "../../src/datetime";
import {
	recurrenceBetween,
	recurrenceBetweenInZone,
	recurrenceNext,
	recurrenceNextInZone,
	recurrencePreviousInZone,
	recurrenceRuleFromString,
	recurrenceRuleFromStringInZone,
} from "../../src/recurrence";
import { EXAMPLES, readDates } from "./rfc-cases";

const NY = "America/New_York";

const iso = (list: number[]) => list.map((t) => instantToString(t, NY));

test("the lists of dates are read", () => {
	expect(EXAMPLES).toHaveLength(40);
	const [first] = EXAMPLES;
	expect(iso(readDates(first.dates)).slice(-1)).toEqual([
		"1997-09-11T09:00:00.000-04:00",
	]);
	for (const { dates } of EXAMPLES) {
		const list = readDates(dates);
		expect(list.length).toBeGreaterThan(1);
		expect(list.every((t, i) => !i || t > list[i - 1])).toBe(true);
	}
});

test.each(EXAMPLES.flatMap((e) => e.rules.map((rule) => ({ ...e, rule }))))(
	"RFC 5545: $rule",
	({ start, rule, dates, more }) => {
		const series = {
			start: localDateTimeFromString(start),
			rule: recurrenceRuleFromStringInZone(rule, NY),
			zone: NY,
		};
		const expected = readDates(dates);
		const last = expected[expected.length - 1];

		const all = recurrenceBetweenInZone(series, {
			from: 0,
			before: more ? last + 1 : Date.UTC(2100, 0),
		});
		expect(iso(all.map((d) => d.instant))).toEqual(iso(expected));

		// One at a time, in both directions
		expected.forEach((t, i) => {
			const next = recurrenceNextInZone(series, i ? expected[i - 1] : 0);
			expect(next && next.instant).toBe(t);
			const previous = recurrencePreviousInZone(series, t);
			expect(previous && previous.instant).toBe(expected[i - 1]);
		});
		expect(!!recurrenceNextInZone(series, last)).toBe(!!more);
	},
);

test("RFC 7529: a leap day with SKIP=FORWARD, and without", () => {
	const list = (text: string) =>
		recurrenceBetween(
			{
				start: dayFromString("2012-02-29"),
				rule: recurrenceRuleFromString(text),
			},
			{
				from: dayFromString("2012-01-01"),
				before: dayFromString("2018-01-01"),
			},
		).map((d) => dayToString(d.start));

	expect(list("RSCALE=GREGORIAN;FREQ=YEARLY;SKIP=FORWARD")).toEqual([
		"2012-02-29",
		"2013-03-01",
		"2014-03-01",
		"2015-03-01",
		"2016-02-29",
		"2017-03-01",
	]);
	expect(list("FREQ=YEARLY")).toEqual(["2012-02-29", "2016-02-29"]);
});

test.each([
	"RSCALE=CHINESE;FREQ=YEARLY",
	"RSCALE=ETHIOPIC;FREQ=MONTHLY;BYMONTH=13",
	"RSCALE=HEBREW;FREQ=YEARLY;BYMONTH=5L;BYMONTHDAY=8;SKIP=FORWARD",
])("RFC 7529: %s is in a calendar that isn't supported", (text) => {
	const start = dayFromString("2013-01-01");
	const rule = recurrenceRuleFromString(text);
	expect(() => recurrenceNext({ start, rule }, start)).toThrow(
		new RangeError(
			`Invalid recurrence series: finding dates in the ${rule.rscale} calendar is not supported, only in the gregorian one`,
		),
	);
});
