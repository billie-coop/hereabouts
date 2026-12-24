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

const NY = "America/New_York";

/**
 * Every example in RFC 5545, section 3.8.5.3, in its order and its own words, and the one in
 * section 3.3.10. The dates are copied from it, with these changes: a list with "..." in the
 * middle is written out, one that ends in "..." has `more: true`, and the times are in the
 * heading when they're all the same.
 *
 * With erratum 3883, "every 3 hours from 9:00 AM to 5:00 PM" ends at 21:00 UTC.
 */
interface Example {
	start: string;
	rules: string[];
	dates: string;
	more?: boolean;
}

const EXAMPLES: Example[] = [
	// Daily for 10 occurrences
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=DAILY;COUNT=10"],
		dates: "(1997 9:00 EDT) September 2-11",
	},
	// Daily until December 24, 1997
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=DAILY;UNTIL=19971224T000000Z"],
		dates: `(1997 9:00 EDT) September 2-30;October 1-25
			(1997 9:00 EST) October 26-31;November 1-30;December 1-23`,
	},
	// Every other day - forever
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=DAILY;INTERVAL=2"],
		dates: `(1997 9:00 EDT) September 2,4,6,8,10,12,14,16,18,20,22,24,26,28,30;
			October 2,4,6,8,10,12,14,16,18,20,22,24
			(1997 9:00 EST) October 26,28,30;
			November 1,3,5,7,9,11,13,15,17,19,21,23,25,27,29;December 1,3`,
		more: true,
	},
	// Every 10 days, 5 occurrences
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=DAILY;INTERVAL=10;COUNT=5"],
		dates: "(1997 9:00 EDT) September 2,12,22;October 2,12",
	},
	// Every day in January, for 3 years
	{
		start: "1998-01-01T09:00",
		rules: [
			"FREQ=YEARLY;UNTIL=20000131T140000Z;BYMONTH=1;BYDAY=SU,MO,TU,WE,TH,FR,SA",
			"FREQ=DAILY;UNTIL=20000131T140000Z;BYMONTH=1",
		],
		dates: `(1998 9:00 EST) January 1-31
			(1999 9:00 EST) January 1-31
			(2000 9:00 EST) January 1-31`,
	},
	// Weekly for 10 occurrences
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=WEEKLY;COUNT=10"],
		dates: `(1997 9:00 EDT) September 2,9,16,23,30;October 7,14,21
			(1997 9:00 EST) October 28;November 4`,
	},
	// Weekly until December 24, 1997
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=WEEKLY;UNTIL=19971224T000000Z"],
		dates: `(1997 9:00 EDT) September 2,9,16,23,30;October 7,14,21
			(1997 9:00 EST) October 28;November 4,11,18,25;December 2,9,16,23`,
	},
	// Every other week - forever
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=WEEKLY;INTERVAL=2;WKST=SU"],
		dates: `(1997 9:00 EDT) September 2,16,30;October 14
			(1997 9:00 EST) October 28;November 11,25;December 9,23
			(1998 9:00 EST) January 6,20;February 3,17`,
		more: true,
	},
	// Weekly on Tuesday and Thursday for five weeks
	{
		start: "1997-09-02T09:00",
		rules: [
			"FREQ=WEEKLY;UNTIL=19971007T000000Z;WKST=SU;BYDAY=TU,TH",
			"FREQ=WEEKLY;COUNT=10;WKST=SU;BYDAY=TU,TH",
		],
		dates: "(1997 9:00 EDT) September 2,4,9,11,16,18,23,25,30;October 2",
	},
	// Every other week on Monday, Wednesday, and Friday until December 24, 1997, starting on
	// Monday, September 1, 1997
	{
		start: "1997-09-01T09:00",
		rules: [
			"FREQ=WEEKLY;INTERVAL=2;UNTIL=19971224T000000Z;WKST=SU;BYDAY=MO,WE,FR",
		],
		dates: `(1997 9:00 EDT) September 1,3,5,15,17,19,29;October 1,3,13,15,17
			(1997 9:00 EST) October 27,29,31;November 10,12,14,24,26,28;December 8,10,12,22`,
	},
	// Every other week on Tuesday and Thursday, for 8 occurrences
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=WEEKLY;INTERVAL=2;COUNT=8;WKST=SU;BYDAY=TU,TH"],
		dates: "(1997 9:00 EDT) September 2,4,16,18,30;October 2,14,16",
	},
	// Monthly on the first Friday for 10 occurrences
	{
		start: "1997-09-05T09:00",
		rules: ["FREQ=MONTHLY;COUNT=10;BYDAY=1FR"],
		dates: `(1997 9:00 EDT) September 5;October 3
			(1997 9:00 EST) November 7;December 5
			(1998 9:00 EST) January 2;February 6;March 6;April 3
			(1998 9:00 EDT) May 1;June 5`,
	},
	// Monthly on the first Friday until December 24, 1997
	{
		start: "1997-09-05T09:00",
		rules: ["FREQ=MONTHLY;UNTIL=19971224T000000Z;BYDAY=1FR"],
		dates: `(1997 9:00 EDT) September 5;October 3
			(1997 9:00 EST) November 7;December 5`,
	},
	// Every other month on the first and last Sunday of the month for 10 occurrences
	{
		start: "1997-09-07T09:00",
		rules: ["FREQ=MONTHLY;INTERVAL=2;COUNT=10;BYDAY=1SU,-1SU"],
		dates: `(1997 9:00 EDT) September 7,28
			(1997 9:00 EST) November 2,30
			(1998 9:00 EST) January 4,25;March 1,29
			(1998 9:00 EDT) May 3,31`,
	},
	// Monthly on the second-to-last Monday of the month for 6 months
	{
		start: "1997-09-22T09:00",
		rules: ["FREQ=MONTHLY;COUNT=6;BYDAY=-2MO"],
		dates: `(1997 9:00 EDT) September 22;October 20
			(1997 9:00 EST) November 17;December 22
			(1998 9:00 EST) January 19;February 16`,
	},
	// Monthly on the third-to-the-last day of the month, forever
	{
		start: "1997-09-28T09:00",
		rules: ["FREQ=MONTHLY;BYMONTHDAY=-3"],
		dates: `(1997 9:00 EDT) September 28
			(1997 9:00 EST) October 29;November 28;December 29
			(1998 9:00 EST) January 29;February 26`,
		more: true,
	},
	// Monthly on the 2nd and 15th of the month for 10 occurrences
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=MONTHLY;COUNT=10;BYMONTHDAY=2,15"],
		dates: `(1997 9:00 EDT) September 2,15;October 2,15
			(1997 9:00 EST) November 2,15;December 2,15
			(1998 9:00 EST) January 2,15`,
	},
	// Monthly on the first and last day of the month for 10 occurrences
	{
		start: "1997-09-30T09:00",
		rules: ["FREQ=MONTHLY;COUNT=10;BYMONTHDAY=1,-1"],
		dates: `(1997 9:00 EDT) September 30;October 1
			(1997 9:00 EST) October 31;November 1,30;December 1,31
			(1998 9:00 EST) January 1,31;February 1`,
	},
	// Every 18 months on the 10th thru 15th of the month for 10 occurrences
	{
		start: "1997-09-10T09:00",
		rules: ["FREQ=MONTHLY;INTERVAL=18;COUNT=10;BYMONTHDAY=10,11,12,13,14,15"],
		dates: `(1997 9:00 EDT) September 10,11,12,13,14,15
			(1999 9:00 EST) March 10,11,12,13`,
	},
	// Every Tuesday, every other month
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=MONTHLY;INTERVAL=2;BYDAY=TU"],
		dates: `(1997 9:00 EDT) September 2,9,16,23,30
			(1997 9:00 EST) November 4,11,18,25
			(1998 9:00 EST) January 6,13,20,27;March 3,10,17,24,31`,
		more: true,
	},
	// Yearly in June and July for 10 occurrences
	{
		start: "1997-06-10T09:00",
		rules: ["FREQ=YEARLY;COUNT=10;BYMONTH=6,7"],
		dates: `(1997 9:00 EDT) June 10;July 10
			(1998 9:00 EDT) June 10;July 10
			(1999 9:00 EDT) June 10;July 10
			(2000 9:00 EDT) June 10;July 10
			(2001 9:00 EDT) June 10;July 10`,
	},
	// Every other year on January, February, and March for 10 occurrences
	{
		start: "1997-03-10T09:00",
		rules: ["FREQ=YEARLY;INTERVAL=2;COUNT=10;BYMONTH=1,2,3"],
		dates: `(1997 9:00 EST) March 10
			(1999 9:00 EST) January 10;February 10;March 10
			(2001 9:00 EST) January 10;February 10;March 10
			(2003 9:00 EST) January 10;February 10;March 10`,
	},
	// Every third year on the 1st, 100th, and 200th day for 10 occurrences
	{
		start: "1997-01-01T09:00",
		rules: ["FREQ=YEARLY;INTERVAL=3;COUNT=10;BYYEARDAY=1,100,200"],
		dates: `(1997 9:00 EST) January 1
			(1997 9:00 EDT) April 10;July 19
			(2000 9:00 EST) January 1
			(2000 9:00 EDT) April 9;July 18
			(2003 9:00 EST) January 1
			(2003 9:00 EDT) April 10;July 19
			(2006 9:00 EST) January 1`,
	},
	// Every 20th Monday of the year, forever
	{
		start: "1997-05-19T09:00",
		rules: ["FREQ=YEARLY;BYDAY=20MO"],
		dates: `(1997 9:00 EDT) May 19
			(1998 9:00 EDT) May 18
			(1999 9:00 EDT) May 17`,
		more: true,
	},
	// Monday of week number 20 (where the default start of the week is Monday), forever
	{
		start: "1997-05-12T09:00",
		rules: ["FREQ=YEARLY;BYWEEKNO=20;BYDAY=MO"],
		dates: `(1997 9:00 EDT) May 12
			(1998 9:00 EDT) May 11
			(1999 9:00 EDT) May 17`,
		more: true,
	},
	// Every Thursday in March, forever
	{
		start: "1997-03-13T09:00",
		rules: ["FREQ=YEARLY;BYMONTH=3;BYDAY=TH"],
		dates: `(1997 9:00 EST) March 13,20,27
			(1998 9:00 EST) March 5,12,19,26
			(1999 9:00 EST) March 4,11,18,25`,
		more: true,
	},
	// Every Thursday, but only during June, July, and August, forever
	{
		start: "1997-06-05T09:00",
		rules: ["FREQ=YEARLY;BYDAY=TH;BYMONTH=6,7,8"],
		dates: `(1997 9:00 EDT) June 5,12,19,26;July 3,10,17,24,31;August 7,14,21,28
			(1998 9:00 EDT) June 4,11,18,25;July 2,9,16,23,30;August 6,13,20,27
			(1999 9:00 EDT) June 3,10,17,24;July 1,8,15,22,29;August 5,12,19,26`,
		more: true,
	},
	// Every Friday the 13th, forever. The RFC leaves out the start, 2 September, with an EXDATE;
	// it's the first date of the rule itself.
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=MONTHLY;BYDAY=FR;BYMONTHDAY=13"],
		dates: `(1997 9:00 EDT) September 2
			(1998 9:00 EST) February 13;March 13;November 13
			(1999 9:00 EDT) August 13
			(2000 9:00 EDT) October 13`,
		more: true,
	},
	// The first Saturday that follows the first Sunday of the month, forever
	{
		start: "1997-09-13T09:00",
		rules: ["FREQ=MONTHLY;BYDAY=SA;BYMONTHDAY=7,8,9,10,11,12,13"],
		dates: `(1997 9:00 EDT) September 13;October 11
			(1997 9:00 EST) November 8;December 13
			(1998 9:00 EST) January 10;February 7;March 7
			(1998 9:00 EDT) April 11;May 9;June 13`,
		more: true,
	},
	// Every 4 years, the first Tuesday after a Monday in November, forever (U.S. Presidential
	// Election day)
	{
		start: "1996-11-05T09:00",
		rules: [
			"FREQ=YEARLY;INTERVAL=4;BYMONTH=11;BYDAY=TU;BYMONTHDAY=2,3,4,5,6,7,8",
		],
		dates: `(1996 9:00 EST) November 5
			(2000 9:00 EST) November 7
			(2004 9:00 EST) November 2`,
		more: true,
	},
	// The third instance into the month of one of Tuesday, Wednesday, or Thursday, for the next
	// 3 months
	{
		start: "1997-09-04T09:00",
		rules: ["FREQ=MONTHLY;COUNT=3;BYDAY=TU,WE,TH;BYSETPOS=3"],
		dates: `(1997 9:00 EDT) September 4;October 7
			(1997 9:00 EST) November 6`,
	},
	// The second-to-last weekday of the month
	{
		start: "1997-09-29T09:00",
		rules: ["FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-2"],
		dates: `(1997 9:00 EDT) September 29
			(1997 9:00 EST) October 30;November 27;December 30
			(1998 9:00 EST) January 29;February 26;March 30`,
		more: true,
	},
	// Every 3 hours from 9:00 AM to 5:00 PM on a specific day
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=HOURLY;INTERVAL=3;UNTIL=19970902T210000Z"],
		dates: "(1997 9:00,12:00,15:00 EDT) September 2",
	},
	// Every 15 minutes for 6 occurrences
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=MINUTELY;INTERVAL=15;COUNT=6"],
		dates: "(1997 9:00,9:15,9:30,9:45,10:00,10:15 EDT) September 2",
	},
	// Every hour and a half for 4 occurrences
	{
		start: "1997-09-02T09:00",
		rules: ["FREQ=MINUTELY;INTERVAL=90;COUNT=4"],
		dates: "(1997 9:00,10:30,12:00,13:30 EDT) September 2",
	},
	// Every 20 minutes from 9:00 AM to 4:40 PM every day
	{
		start: "1997-09-02T09:00",
		rules: [
			"FREQ=DAILY;BYHOUR=9,10,11,12,13,14,15,16;BYMINUTE=0,20,40",
			"FREQ=MINUTELY;INTERVAL=20;BYHOUR=9,10,11,12,13,14,15,16",
		],
		dates: `(1997 9:00,9:20,9:40,10:00,10:20,10:40,11:00,11:20,11:40,12:00,12:20,12:40,
			13:00,13:20,13:40,14:00,14:20,14:40,15:00,15:20,15:40,16:00,16:20,16:40 EDT)
			September 2,3`,
		more: true,
	},
	// An example where the days generated makes a difference because of WKST
	{
		start: "1997-08-05T09:00",
		rules: ["FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=MO"],
		dates: "(1997 9:00 EDT) August 5,10,19,24",
	},
	{
		start: "1997-08-05T09:00",
		rules: ["FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU"],
		dates: "(1997 9:00 EDT) August 5,17,19,31",
	},
	// An example where an invalid date (i.e., February 30) is ignored
	{
		start: "2007-01-15T09:00",
		rules: ["FREQ=MONTHLY;BYMONTHDAY=15,30;COUNT=5"],
		dates: `(2007 9:00 EST) January 15,30
			(2007 9:00 EST) February 15
			(2007 9:00 EDT) March 15,30`,
	},
	// Section 3.3.10: "every Sunday in January at 8:30:00 AM and 9:30:00 AM, every other year"
	{
		start: "1997-01-05T08:30",
		rules: ["FREQ=YEARLY;INTERVAL=2;BYMONTH=1;BYDAY=SU;BYHOUR=8,9;BYMINUTE=30"],
		dates: `(1997 8:30,9:30 EST) January 5,12,19,26
			(1999 8:30,9:30 EST) January 3,10,17,24,31`,
		more: true,
	},
];

/** The instants in a list such as "(1997 9:00 EDT) September 2-30;October 1,3". */
const readDates = (text: string): number[] => {
	const r: number[] = [];
	const parts = /\((\d+) ([\d:,\s]+) (E[DS]T)\)([^(]+)/g;
	for (const [, year, times, zone, months] of text.matchAll(parts)) {
		for (const month of months.split(";")) {
			const [name, ...rest] = month.trim().split(/\s+/);
			for (const days of rest.join("").split(",")) {
				const [from, to = from] = days.split("-").map(Number);
				for (let day = from; day <= to; day++) {
					for (const time of times.split(",")) {
						r.push(
							Date.parse(`${name} ${day}, ${year} ${time.trim()} ${zone}`),
						);
					}
				}
			}
		}
	}
	return r;
};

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
