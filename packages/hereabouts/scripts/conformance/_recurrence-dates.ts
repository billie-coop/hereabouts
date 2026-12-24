import {
	cases as dateutil,
	dateutilSeries,
} from "../../__tests__/recurrence/dateutil-series";
import { compareSample } from "../../__tests__/recurrence/random";
import { EXAMPLES, readDates } from "../../__tests__/recurrence/rfc-cases";
import {
	dayFromString,
	isDay,
	localDateTimeFromString,
	localDateTimeToInstant,
} from "../../src/datetime";
import {
	recurrenceBetween,
	recurrenceBetweenInZone,
	recurrenceNext,
	recurrenceNextInZone,
	recurrencePrevious,
	recurrencePreviousInZone,
	recurrenceRuleFromString,
	recurrenceRuleFromStringInZone,
	type RecurrenceSeries,
	type RecurrenceSeriesInZone,
	type RecurrenceRange,
	type Day,
	type LocalDateTime,
} from "../../src/recurrence";
import type { collector } from "./_shared";

const ny = "America/New_York";
const local = localDateTimeFromString;
const read = (s: string) => (s.includes("T") ? local(s) : dayFromString(s));
const rule = recurrenceRuleFromString;

export const dateCases = (add: ReturnType<typeof collector>["add"]): void => {
	const between = (
		s: RecurrenceSeries,
		range: RecurrenceRange<Day | LocalDateTime>,
	) => add("recurrenceBetween", [s, range], () => recurrenceBetween(s, range));
	const inZone = (
		s: RecurrenceSeriesInZone,
		range: RecurrenceRange<Day | number>,
	) =>
		add("recurrenceBetweenInZone", [s, range], () =>
			recurrenceBetweenInZone(s, range),
		);
	const near = (s: RecurrenceSeries, t: Day | LocalDateTime) => {
		add("recurrenceNext", [s, t], () => recurrenceNext(s, t));
		add("recurrencePrevious", [s, t], () => recurrencePrevious(s, t));
	};
	const nearInZone = (s: RecurrenceSeriesInZone, t: number) => {
		add("recurrenceNextInZone", [s, t], () => recurrenceNextInZone(s, t));
		add("recurrencePreviousInZone", [s, t], () =>
			recurrencePreviousInZone(s, t),
		);
	};

	for (const { start, rules, dates, more } of EXAMPLES) {
		const times = readDates(dates);
		for (const text of rules) {
			const s = {
				start: local(start),
				rule: recurrenceRuleFromStringInZone(text, ny),
				zone: ny,
			};
			inZone(s, {
				from: 0,
				before: more ? times[times.length - 1] + 1 : Date.UTC(2100, 0),
			});
			nearInZone(s, times[0]);
			nearInZone(s, times[times.length - 1]);
		}
	}
	for (const [name, start, text, theirs] of dateutil) {
		const { series, expected } = dateutilSeries(name, start, text, theirs);
		between(series, { from: series.start, count: expected.length + 1 });
	}
	compareSample(({ start, rule, horizon }, zone) => {
		const s = { start, rule };
		between(s, { from: start, count: 8 });
		near(s, start);
		if (!isDay(start)) {
			const zoned = { start, rule, zone };
			inZone(zoned, { from: localDateTimeToInstant(start, zone), count: 6 });
			nearInZone(zoned, horizon);
		}
	});
	for (const [start, text] of [
		["2012-02-29", "FREQ=YEARLY;SKIP=FORWARD"],
		["2026-01-31", "FREQ=MONTHLY;SKIP=BACKWARD"],
		["2026-01-31", "FREQ=MONTHLY;BYMONTHDAY=-31;SKIP=BACKWARD"],
		[
			"2026-02-01T09:00",
			"FREQ=MONTHLY;SKIP=FORWARD;BYMONTHDAY=1,31;BYHOUR=9,17;BYSETPOS=1,-1",
		],
		["2026-01-01", "FREQ=MONTHLY;BYDAY=MO;BYSETPOS=5,-5"],
		["2026-01-01", "FREQ=DAILY;BYSECOND=60;UNTIL=20260103T000000"],
		["2026-01-01", "FREQ=DAILY;UNTIL=20250101"],
		["2026-01-04", "FREQ=YEARLY;BYWEEKNO=1;BYDAY=SU;WKST=SU"],
		["2028-02-29", "FREQ=YEARLY;INTERVAL=3;BYMONTH=2;BYMONTHDAY=29;BYDAY=MO"],
		["0000-01-01", "FREQ=WEEKLY;WKST=SU"],
		["9999-12-31T23:59:58", "FREQ=SECONDLY"],
	]) {
		const s = { start: read(start), rule: rule(text) };
		between(s, { from: s.start, count: 6 });
		near(s, s.start);
	}
	const tuesday = local("2026-12-22T09:00");
	for (const text of [
		"FREQ=MONTHLY;BYDAY=6MO",
		"FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30",
		"FREQ=DAILY;INTERVAL=7;BYDAY=MO",
		"FREQ=HOURLY;INTERVAL=2;BYHOUR=10",
		"FREQ=MINUTELY;INTERVAL=2;BYMINUTE=1",
		"FREQ=SECONDLY;INTERVAL=2;BYSECOND=1",
		"FREQ=SECONDLY;INTERVAL=86399;BYDAY=MO;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
		"FREQ=SECONDLY;INTERVAL=9007199254740991",
	])
		near({ start: tuesday, rule: rule(text) }, tuesday);
	for (const text of [
		"FREQ=SECONDLY",
		"FREQ=SECONDLY;COUNT=86401",
		"FREQ=DAILY;BYHOUR=9,12,15;COUNT=20000",
	]) {
		near(
			{ start: local("2006-12-24T09:00"), rule: rule(text) },
			local("2026-12-24T12:00"),
		);
	}
	for (const [start, zone, text] of [
		["2026-03-08T00:00", ny, "FREQ=HOURLY;COUNT=5"],
		["2026-03-08T02:30", ny, "FREQ=DAILY;COUNT=1"],
		["2026-03-07T02:30", ny, "FREQ=DAILY;BYHOUR=2,3;BYMINUTE=0,30"],
		["2026-10-31T01:30", ny, "FREQ=DAILY"],
		["2026-04-04T01:45", "Australia/Lord_Howe", "FREQ=DAILY"],
		["2011-12-29T09:00", "Pacific/Apia", "FREQ=DAILY"],
	]) {
		const s = { start: local(start), rule: rule(text), zone };
		const t = localDateTimeToInstant(s.start, zone);
		inZone(s, { from: s.start.day, count: 6 });
		inZone(s, { from: s.start.day, before: t + 3 * 86400000 });
		nearInZone(s, t - 1);
		nearInZone(s, t + 1);
	}
};
