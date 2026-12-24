import {
	day,
	dayCompare,
	dayToString,
	localDateTime,
	timeOfDay,
} from "@billie-coop/hereabouts/datetime";
import { describe, expect, test } from "vite-plus/test";
import {
	addDate,
	cancelDate,
	type Choices,
	codeOf,
	datesOf,
	dayOf,
	firstChoices,
	keepChanges,
	moveDate,
	restoreDate,
	rruleOf,
} from "./choices";
import { run } from "./run-example";

const NEW_YORK = "America/New_York";
// Every Tuesday and Thursday at 9:00 in New York, over the clock change on 14 March.
const lessons = firstChoices(day(2027, 3, 3), NEW_YORK);
const wholeDays: Choices = { ...lessons, time: undefined };
const ids = (c: Choices) => datesOf(c).map((d) => d.id);

const changed = (c: Choices): Choices => {
	const [, second, third] = ids(c) as [string, string, string];
	const moved = moveDate(
		cancelDate(c, second),
		third,
		day(2027, 3, 20),
		timeOfDay(14, 30),
	);
	return addDate(moved, day(2027, 2, 20), timeOfDay(8));
};

const cases: [string, Choices][] = [
	["at a time in a zone", lessons],
	["at a time", { ...lessons, zone: undefined }],
	["whole days", wholeDays],
	["every other week", { ...lessons, interval: 2 }],
	["on the start's weekday", { ...wholeDays, weekdays: ["tu"] }],
	["daily, 5 times", { ...lessons, repeats: "daily", ends: { count: 5 } }],
	["monthly", { ...wholeDays, repeats: "monthly" }],
	[
		"on the last day of the month",
		{ ...lessons, repeats: "monthly", monthlyOn: "last-day" },
	],
	[
		"on the second Tuesday",
		{ ...lessons, repeats: "monthly", monthlyOn: "nth-weekday" },
	],
	[
		"yearly until a day",
		{ ...wholeDays, repeats: "yearly", ends: { until: day(2030, 1, 1) } },
	],
];

describe.each(cases)("%s", (_, choices) => {
	test.each([
		["as it is", choices],
		["with changes", changed(choices)],
	])("%s, the code gives the dates shown", (_, c) => {
		const { dates, text } = run(
			`${codeOf(c)}\nimport { recurrenceRuleToString, recurrenceRuleToStringInZone } from "@billie-coop/hereabouts/recurrence";\nexport { dates };\nexport const text = ${rruleOf(c).code};`,
		);
		const shown = datesOf(c)
			.filter((d) => d.change !== "removed")
			.map(({ change: _, ...date }) => date);
		expect(dates).toEqual(shown);
		expect(text).toEqual(rruleOf(c).text);
		expect(shown.length).toBeGreaterThan(2);
	});
});

test("starts on the next Tuesday, or today", () => {
	expect(dayToString(lessons.start)).toEqual("2027-03-09");
	expect(firstChoices(day(2027, 3, 9), NEW_YORK).start).toEqual(
		day(2027, 3, 9),
	);
});

test("every changed date is in the list, in order", () => {
	const dates = datesOf(changed(wholeDays));
	expect(
		dates.map((d) => [d.id, dayToString(dayOf(d.start)), d.change]),
	).toEqual([
		["2027-02-20", "2027-02-20", "added"],
		["2027-03-09", "2027-03-09", undefined],
		["2027-03-11", "2027-03-11", "removed"],
		["2027-03-18", "2027-03-18", undefined],
		["2027-03-16", "2027-03-20", "moved"],
		["2027-03-23", "2027-03-23", undefined],
		["2027-03-25", "2027-03-25", undefined],
		["2027-03-30", "2027-03-30", undefined],
		["2027-04-01", "2027-04-01", undefined],
	]);
	expect(
		dates
			.map((d) => dayOf(d.start))
			.every((d, i, all) => {
				const next = all[i + 1];
				return !next || dayCompare(d, next) <= 0;
			}),
	).toBe(true);
});

test("putting dates back gives the rule's own dates", () => {
	const { added: _, ...others } = changed(lessons);
	const back = ids(others).reduce(restoreDate, others);
	expect(codeOf(back)).toEqual(codeOf(lessons));
});

test("an added date can be moved, cancelled and put back like the others", () => {
	const id = "2027-03-13";
	const shown = (c: Choices) => {
		const date = datesOf(c).find((d) => d.id === id);
		return date && [dayToString(dayOf(date.start)), date.change];
	};
	const added = addDate(wholeDays, day(2027, 3, 13));
	const moved = moveDate(added, id, day(2027, 3, 14));
	const cancelled = cancelDate(moved, id);
	expect(shown(added)).toEqual([id, "added"]);
	expect(shown(moved)).toEqual(["2027-03-14", "moved"]);
	expect(shown(cancelled)).toEqual([id, "removed"]);
	expect(shown(restoreDate(cancelled, id))).toEqual([id, "added"]);
	// It isn't one of the rule's, so it stays as it is when the rule changes.
	expect(shown(keepChanges({ ...moved, weekdays: ["tu"] }))).toEqual(
		shown(moved),
	);
});

test("adding a date that the rule has puts it back, and adds nothing", () => {
	const thursday = day(2027, 3, 11);
	const cancelled = cancelDate(wholeDays, "2027-03-11");
	expect(addDate(wholeDays, thursday).added).toEqual([]);
	expect(datesOf(addDate(cancelled, thursday))).toEqual(datesOf(wholeDays));
});

test("changes that no longer do anything are dropped", () => {
	const kept = keepChanges({ ...changed(wholeDays), weekdays: ["tu"] });
	expect(kept.removed).toEqual([]);
	expect(Object.keys(kept.moved ?? {})).toEqual(["2027-03-16"]);
	expect(kept.added).toEqual([day(2027, 2, 20)]);
	// From whole days to times, no change can stay: the ids are other ones.
	const timed = keepChanges({ ...changed(wholeDays), time: timeOfDay(9) });
	expect(codeOf(timed)).toEqual(codeOf(lessons));
	expect(addDate(lessons, day(2027, 3, 13), timeOfDay(8, 15)).added).toEqual([
		localDateTime(day(2027, 3, 13), timeOfDay(8, 15)),
	]);
});
