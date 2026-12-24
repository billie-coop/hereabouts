/** Shared recurrence cases. Keep the rule's fields as well as its canonical text:
 * reading preserves duplicates and order, writing removes them. */
import { DATEUTIL_CASES } from "../../__tests__/recurrence/dateutil-cases";
import { randomSeries, ZONES } from "../../__tests__/recurrence/random";
import {
	DEFINITIONS,
	EXAMPLES,
	REFUSED,
} from "../../__tests__/recurrence/text-cases";
import { day, localDateTimeFromString } from "../../src/datetime";
import {
	type RecurrenceRule,
	isRecurrenceRule,
	recurrenceRuleFromString,
	recurrenceRuleFromStringInZone,
	recurrenceRuleToString,
	recurrenceRuleToStringInZone,
} from "../../src/recurrence";
import { changeCases } from "./_recurrence-changes";
import { dateCases } from "./_recurrence-dates";
import { collector, type ConformanceCase, random } from "./_shared";

export const cases = (): ConformanceCase[] => {
	const { cases, add } = collector();
	const ny = "America/New_York";
	const write = (rule: RecurrenceRule, zone?: string) => {
		if (zone) {
			add("recurrenceRuleToStringInZone", [rule, zone], () =>
				recurrenceRuleToStringInZone(rule, zone),
			);
		} else {
			add("recurrenceRuleToString", [rule], () => recurrenceRuleToString(rule));
		}
	};
	const read = (text: string, zone?: string) => {
		let rule: RecurrenceRule | undefined;
		if (zone) {
			add("recurrenceRuleFromStringInZone", [text, zone], () => {
				rule = recurrenceRuleFromStringInZone(text, zone);
				return rule;
			});
		} else {
			add("recurrenceRuleFromString", [text], () => {
				rule = recurrenceRuleFromString(text);
				return rule;
			});
		}
		if (rule) write(rule, zone);
	};
	for (const [text] of DEFINITIONS) read(text, "UTC");
	for (const [text] of EXAMPLES) read(text, ny);
	for (const [text] of REFUSED) read(text);
	for (const line of DATEUTIL_CASES.trim().split("\n"))
		read(line.split("|")[2].trim());

	for (const text of [
		"RRULE:FREQ=WEEKLY;INTER\r\n VAL=2;BYDAY=MO,\n TU\r\n",
		"  freq = weekly ;;interval=02; byday=mo, tu ;",
		"WKST=MO;SKIP=OMIT;RSCALE=GREGORY;INTERVAL=1;FREQ=DAILY",
		"FREQ=MONTHLY;BYDAY=+1MO,-1TU,MO,1MO;BYMONTH=01;BYHOUR=09",
		"FREQ=YEARLY;RSCALE=HEBREW;BYMONTH=12,5L,6,5;SKIP=FORWARD",
		"FREQ=YEARLY;SKIP=BACKWARD",
		"FREQ=MONTHLY;BYMONTHDAY=-1,10,-2,9,10",
		"FREQ=DAILY;UNTIL=20161231T235960",
		"FREQ=DAILY;UNTIL=00000101",
		"FREQ=DAILY;UNTIL=20261231T140000Z",
		"FREQ=DAILY;INTERVAL=9007199254740991",
		"FREQ=DAILY;BYHOUR=+1",
	])
		read(text);
	for (const until of [
		"20261231",
		"20260308T023000",
		"20261101T013000",
		"20261101T063000Z",
	]) {
		read("FREQ=DAILY;UNTIL=" + until, ny);
	}
	read("FREQ=DAILY;UNTIL=99991231T235959Z", "Asia/Tokyo");
	read("FREQ=DAILY", "Mars/Base");
	write({ frequency: "daily" }, "Mars/Base");
	write({ frequency: "daily", until: day(10000, 1, 1) });
	const check = (rule: RecurrenceRule) => {
		add("isRecurrenceRule", [rule], () => isRecurrenceRule(rule));
		write(rule);
	};
	const rules: RecurrenceRule[] = [
		{ frequency: "daily", interval: 2 ** 53 },
		{ frequency: "weekly", count: 0 },
		{ frequency: "daily", count: 2, until: day(2026, 1, 1) },
		{ frequency: "monthly", byDay: [] },
		{ frequency: "monthly", byDay: [{ day: "mo", nthOfPeriod: 6 }] },
		{ frequency: "monthly", byDay: [{ day: "mo", nthOfPeriod: 54 }] },
		{ frequency: "weekly", byDay: [{ day: "mo", nthOfPeriod: 2 }] },
		{
			frequency: "yearly",
			byDay: [{ day: "mo", nthOfPeriod: 2 }],
			byWeekNo: [1],
		},
		{ frequency: "yearly", byMonth: ["01"] },
		{ frequency: "weekly", byMonthDay: [1] },
		{ frequency: "daily", byYearDay: [1] },
		{ frequency: "monthly", byWeekNo: [20] },
		{ frequency: "monthly", bySetPosition: [1] },
		{ frequency: "yearly", byMonth: ["2"], byMonthDay: [30] },
		{ frequency: "yearly", byHour: [-1] },
		{ frequency: "daily", byMinute: [60] },
		{ frequency: "daily", bySecond: [61] },
		{
			frequency: "daily",
			until: localDateTimeFromString("2026-01-01T09:00:00.001"),
		},
		{ frequency: "yearly", rscale: "HEBREW" },
		{
			frequency: "yearly",
			rscale: "hebrew",
			byMonth: ["5L", "13"],
			byYearDay: [385],
			byMonthDay: [32],
		},
	];
	for (const rule of rules) check(rule);
	const rng = random(1972);
	for (let i = 0; i < 40; i++)
		check(randomSeries(ZONES[i % ZONES.length], rng.next).rule);
	dateCases(add);
	changeCases(add);
	return cases;
};
