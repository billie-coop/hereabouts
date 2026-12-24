import {
	day,
	dayFromString,
	dayToString,
	isDay,
	localDateTimeFromString,
	localDateTimeToInstant,
	localDateTimeToString,
	type Day,
	type LocalDateTime,
} from "../../src/datetime";
import {
	isRecurrenceSeries,
	recurrenceBetween,
	recurrenceBetweenInZone,
	type RecurrenceChanges,
	type RecurrenceDate,
	recurrenceNext,
	recurrenceNextInZone,
	recurrencePrevious,
	recurrencePreviousInZone,
	recurrenceRuleFromString,
	recurrenceSeries,
	type RecurrenceSeries,
} from "../../src/recurrence";

/** Dates that were added, removed and moved, and the ids that find them again. */

type Start = Day | LocalDateTime;

const read = (s: string): Start =>
	s.includes("T") ? localDateTimeFromString(s) : dayFromString(s);
const short = (s: string) => s.replace(/:00$/, "");
const write = (d: RecurrenceDate | undefined): string | undefined => {
	if (!d) {
		return undefined;
	}
	const at = short(
		isDay(d.start) ? dayToString(d.start) : localDateTimeToString(d.start),
	);
	return short(d.id) === at ? at : `${short(d.id)} at ${at}`;
};

/** Changes with dates and ids as text, ids without the seconds. */
interface Changes {
	added?: string[];
	removed?: string[];
	moved?: { [id: string]: string };
}

const id = (s: string) => (s.includes("T") ? `${s}:00` : s);
const changesOf = ({ added, removed, moved }: Changes): RecurrenceChanges => ({
	added: added?.map(read),
	removed: removed?.map(id),
	moved:
		moved &&
		Object.fromEntries(
			Object.entries(moved).map(([from, to]) => [id(from), read(to)]),
		),
});

const series = (
	start: string,
	rule: string,
	changes: Changes,
): RecurrenceSeries => ({
	start: read(start),
	rule: recurrenceRuleFromString(rule),
	...changesOf(changes),
});

/** Every date from 2000 to 2099, checked against next and previous. */
const list = (start: string, rule: string, changes: Changes) => {
	const s = series(start, rule, changes);
	expect(isRecurrenceSeries(s)).toBe(true);
	const edge = (year: number): Start =>
		isDay(s.start) ? day(year, 1, 1) : { ...s.start, day: day(year, 1, 1) };
	const [from, before] = [edge(2000), edge(2100)];
	const all = recurrenceBetween(s, { from, before });
	const times = all.map((d) => JSON.stringify(d.start));
	const forward: unknown[] = [];
	for (let d = recurrenceNext(s, from); d; d = recurrenceNext(s, d.start)) {
		forward.push(d);
	}
	const back: unknown[] = [];
	for (
		let d = recurrencePrevious(s, before);
		d;
		d = recurrencePrevious(s, d.start)
	) {
		back.unshift(d);
	}
	// Of the ones at the same time, next gives the first and previous the last.
	expect(forward).toEqual(all.filter((_, i) => times.indexOf(times[i]) === i));
	expect(back).toEqual(all.filter((_, i) => times.lastIndexOf(times[i]) === i));
	// A count neither skips nor repeats one, also where two are at the same time.
	for (let count = 0; count <= Math.min(all.length, 12); count++) {
		expect(recurrenceBetween(s, { from, count })).toEqual(all.slice(0, count));
	}
	return all.map(write);
};

const MEETINGS = "FREQ=WEEKLY;COUNT=5";

describe("a team meeting every Tuesday at 9:00", () => {
	// One is cancelled, one moves to Wednesday at 10:00, and there's an extra one.
	const changes = {
		added: ["2026-12-18T14:00"],
		removed: ["2026-12-08T09:00"],
		moved: { "2026-12-15T09:00": "2026-12-16T10:00" },
	};
	const expected = [
		"2026-12-01T09:00",
		"2026-12-15T09:00 at 2026-12-16T10:00",
		"2026-12-18T14:00",
		"2026-12-22T09:00",
		"2026-12-29T09:00",
	];

	test("without a zone", () => {
		expect(list("2026-12-01T09:00", MEETINGS, changes)).toEqual(expected);
	});

	test("in a zone, from stored JSON", () => {
		const meetings = {
			...series("2026-12-01T09:00", MEETINGS, changes),
			zone: "America/Vancouver",
		};
		const stored = JSON.parse(JSON.stringify(meetings));
		expect(stored).toEqual(meetings);
		const range = { from: 0, before: Date.UTC(2100, 0) };
		const all = recurrenceBetweenInZone(stored, range);
		expect(all.map(write)).toEqual(expected);
		expect(all[1]).toEqual({
			id: "2026-12-15T09:00:00",
			start: localDateTimeFromString("2026-12-16T10:00"),
			instant: Date.parse("2026-12-16T10:00-07:00"),
		});
		// One after the other, in both directions
		all.forEach((d, i) => {
			expect(recurrenceNextInZone(stored, d.instant)).toEqual(all[i + 1]);
			expect(recurrencePreviousInZone(stored, d.instant)).toEqual(all[i - 1]);
		});
	});

	test("on whole days", () => {
		expect(
			list("2026-12-01", MEETINGS, {
				added: ["2026-12-18"],
				removed: ["2026-12-08"],
				moved: { "2026-12-15": "2026-12-16" },
			}),
		).toEqual([
			"2026-12-01",
			"2026-12-15 at 2026-12-16",
			"2026-12-18",
			"2026-12-22",
			"2026-12-29",
		]);
	});
});

describe("a moved date", () => {
	const start = "2026-12-01T09:00";

	test("is found by where it is now", () => {
		const s = series(start, "FREQ=WEEKLY", {
			moved: { "2026-12-15T09:00": "2027-01-06T10:00" },
		});
		const between = (from: string, before: string) =>
			recurrenceBetween(s, { from: read(from), before: read(before) }).map(
				write,
			);
		const moved = "2026-12-15T09:00 at 2027-01-06T10:00";
		expect(between("2026-12-14T00:00", "2026-12-21T00:00")).toEqual([]);
		expect(between("2027-01-06T00:00", "2027-01-07T00:00")).toEqual([moved]);
		expect(between("2027-01-06T10:00", "2027-01-06T10:01")).toEqual([moved]);
		expect(between("2027-01-06T09:00", "2027-01-06T10:00")).toEqual([]);
	});

	test("can be before the start or after the end", () => {
		const changes = {
			moved: {
				"2026-12-01T09:00": "2026-11-28T09:00",
				"2026-12-08T09:00": "2027-02-01T09:00",
				"2026-12-15T09:00": "2026-11-27T09:00",
			},
		};
		const expected = [
			"2026-12-15T09:00 at 2026-11-27T09:00",
			"2026-12-01T09:00 at 2026-11-28T09:00",
			"2026-12-08T09:00 at 2027-02-01T09:00",
		];
		expect(list(start, "FREQ=WEEKLY;COUNT=3", changes)).toEqual(expected);
		const until = "FREQ=WEEKLY;UNTIL=20261215";
		expect(list(start, until, changes)).toEqual(expected);
	});

	test("onto another date, leaves both, each with its id", () => {
		expect(
			list(start, "FREQ=WEEKLY;COUNT=3", {
				added: ["2026-12-10T09:00"],
				moved: {
					"2026-12-01T09:00": "2026-12-08T09:00",
					"2026-12-15T09:00": "2026-12-10T09:00",
				},
			}),
		).toEqual([
			"2026-12-01T09:00 at 2026-12-08T09:00",
			"2026-12-08T09:00",
			"2026-12-10T09:00",
			"2026-12-15T09:00 at 2026-12-10T09:00",
		]);
		// Also one from later onto one that stays where the rule has it
		const moved = { "2026-12-15T09:00": "2026-12-08T09:00" };
		expect(list(start, "FREQ=WEEKLY;COUNT=3", { moved })).toEqual([
			"2026-12-01T09:00",
			"2026-12-08T09:00",
			"2026-12-15T09:00 at 2026-12-08T09:00",
		]);
	});

	test("can swap with another", () => {
		expect(
			list(start, "FREQ=WEEKLY;COUNT=2", {
				moved: {
					"2026-12-01T09:00": "2026-12-08T09:00",
					"2026-12-08T09:00": "2026-12-01T09:00",
				},
			}),
		).toEqual([
			"2026-12-08T09:00 at 2026-12-01T09:00",
			"2026-12-01T09:00 at 2026-12-08T09:00",
		]);
	});

	test("is gone when the rule doesn't give it any more", () => {
		const moved = { "2026-12-15T09:00": "2026-12-16T10:00" };
		for (const rule of [
			"FREQ=WEEKLY;UNTIL=20261209",
			"FREQ=WEEKLY;COUNT=2",
			"FREQ=WEEKLY;INTERVAL=7;UNTIL=20261231",
		]) {
			const dates = list(start, rule, {});
			expect(list(start, rule, { moved })).toEqual(dates);
		}
	});

	test("is found in a rule with a count, whatever the order of the ids", () => {
		// The first two aren't dates of the rule. Looking for them mustn't count a date twice.
		const s = series(start, "FREQ=DAILY;COUNT=10", {
			moved: {
				"2026-12-08T10:00": "2026-12-01T11:00",
				"2026-12-02T10:00": "2026-12-01T12:00",
				"2026-12-09T09:00": "2026-12-01T13:00",
			},
		});
		expect(write(recurrenceNext(s, read("2026-12-01T10:00")))).toBe(
			"2026-12-09T09:00 at 2026-12-01T13:00",
		);
	});
});

describe("a removed date", () => {
	const start = "2026-12-01T09:00";

	test("counts, and an added one doesn't", () => {
		expect(
			list(start, "FREQ=WEEKLY;COUNT=3", {
				added: ["2026-12-02T09:00", "2027-01-20T09:00"],
				removed: ["2026-12-08T09:00"],
			}),
		).toEqual([
			"2026-12-01T09:00",
			"2026-12-02T09:00",
			"2026-12-15T09:00",
			"2027-01-20T09:00",
		]);
	});

	test("can be the start, and the rule still counts from there", () => {
		const s = "FREQ=WEEKLY;INTERVAL=2;COUNT=3";
		expect(list(start, s, { removed: [start] })).toEqual([
			"2026-12-15T09:00",
			"2026-12-29T09:00",
		]);
		expect(list(start, "FREQ=DAILY;COUNT=1", { removed: [start] })).toEqual([]);
	});

	test("can be any number of them in a row", () => {
		const removed = ["02", "03", "04", "05"].map((d) => `2026-12-${d}T09:00`);
		expect(list(start, "FREQ=DAILY;COUNT=6", { removed })).toEqual([
			"2026-12-01T09:00",
			"2026-12-06T09:00",
		]);
	});

	test("that isn't in the series does nothing", () => {
		const removed = [
			"2026-12-02T09:00",
			"2026-12-08T10:00",
			"1999-01-01T09:00",
		];
		expect(list(start, "FREQ=WEEKLY;COUNT=2", { removed })).toEqual([
			"2026-12-01T09:00",
			"2026-12-08T09:00",
		]);
	});

	test("that was moved is out, and back where it was moved to", () => {
		const moved = { "2026-12-08T09:00": "2026-12-09T10:00" };
		const rule = "FREQ=WEEKLY;COUNT=2";
		const removed = ["2026-12-08T09:00"];
		expect(list(start, rule, { moved, removed })).toEqual([start]);
		expect(list(start, rule, { moved, removed: [] })).toEqual([
			start,
			"2026-12-08T09:00 at 2026-12-09T10:00",
		]);
	});
});

describe("an added date", () => {
	const start = "2026-12-01T09:00";
	const rule = "FREQ=WEEKLY;COUNT=2";

	test("that the series already has is one date", () => {
		const added = ["2026-12-08T09:00", "2026-12-04T09:00", "2026-12-04T09:00"];
		expect(list(start, rule, { added })).toEqual([
			"2026-12-01T09:00",
			"2026-12-04T09:00",
			"2026-12-08T09:00",
		]);
	});

	test("can be before the start, and in any order", () => {
		const added = ["2026-12-20T09:00", "2026-11-20T09:00"];
		expect(list(start, rule, { added })).toEqual([
			"2026-11-20T09:00",
			"2026-12-01T09:00",
			"2026-12-08T09:00",
			"2026-12-20T09:00",
		]);
	});

	test("can be moved and removed like the others", () => {
		const added = ["2026-12-04T09:00", "2026-12-05T09:00"];
		expect(
			list(start, rule, {
				added,
				removed: ["2026-12-05T09:00"],
				moved: { "2026-12-04T09:00": "2026-12-06T09:00" },
			}),
		).toEqual([
			"2026-12-01T09:00",
			"2026-12-04T09:00 at 2026-12-06T09:00",
			"2026-12-08T09:00",
		]);
	});
});

describe("when the clocks change", () => {
	const zone = "America/New_York";
	/** The ones on 14 March 2027, when 2:00 becomes 3:00. */
	const list = (rule: string, changes: Changes) => {
		const s = { ...series("2027-03-13T02:30", rule, changes), zone };
		const at = (text: string) =>
			localDateTimeToInstant(localDateTimeFromString(text), zone);
		return recurrenceBetweenInZone(s as never, {
			from: at("2027-03-14T00:00"),
			before: at("2027-03-15T00:00"),
		}).map(write);
	};

	test("a time that is skipped has the time from before in its id", () => {
		const skipped = "2027-03-14T02:30";
		expect(list("FREQ=DAILY", {})).toEqual([`${skipped} at 2027-03-14T03:30`]);
		// The id finds it, and what the clocks show isn't one.
		expect(list("FREQ=DAILY", { removed: [skipped] })).toEqual([]);
		expect(
			list("FREQ=DAILY", {
				removed: ["2027-03-14T03:30"],
				moved: { [skipped]: "2027-03-14T08:00" },
			}),
		).toEqual([`${skipped} at 2027-03-14T08:00`]);
	});

	test("of two dates at one moment, the id is from the one on the clock", () => {
		const both = "FREQ=DAILY;BYHOUR=2,3";
		expect(list(both, {})).toEqual(["2027-03-14T03:30"]);
		// So the other isn't a date: it doesn't take its place, and moving it does nothing.
		expect(list(both, { removed: ["2027-03-14T03:30"] })).toEqual([]);
		const moved = { "2027-03-14T02:30": "2027-03-14T12:00" };
		expect(list(both, { moved })).toEqual(["2027-03-14T03:30"]);
	});

	test("an added or moved date moves forward like the others", () => {
		expect(
			list("FREQ=DAILY", {
				added: ["2027-03-14T02:15"],
				moved: { "2027-03-14T02:30": "2027-03-14T02:45" },
			}),
		).toEqual([
			"2027-03-14T02:15 at 2027-03-14T03:15",
			"2027-03-14T02:30 at 2027-03-14T03:45",
		]);
	});

	test("an added date doesn't change the id of another", () => {
		expect(list("FREQ=DAILY", { added: ["2027-03-14T03:30"] })).toEqual([
			"2027-03-14T02:30 at 2027-03-14T03:30",
			"2027-03-14T03:30",
		]);
	});
});

describe("what isn't valid", () => {
	const start = localDateTimeFromString("2026-12-01T09:00");
	const rule = recurrenceRuleFromString("FREQ=WEEKLY");
	const WRITTEN = "which isn't an id: they're written like 2026-12-01T09:00:00";
	const at = localDateTimeFromString("2026-12-08T09:00");

	test.each<[string, object, string]>([
		[
			"added as one date",
			{ added: at },
			"added must be a list of dates, not {",
		],
		[
			"removed as text",
			{ removed: "x" },
			'removed must be a list of ids, not "x"',
		],
		[
			"moved as a list",
			{ moved: [] },
			"moved must be an object with a date for each id, not []",
		],
		["null", { removed: null }, "removed must be a list of ids, not null"],
		[
			"an added day",
			{ added: [at.day] },
			'added has {"year":2026,"month":12,"day":8}: it must be a LocalDateTime, like the start',
		],
		[
			"an added date as text",
			{ added: ["2026-12-08T09:00:00"] },
			'added has "2026-12-08T09:00:00": it must be a LocalDateTime, like the start',
		],
		[
			"a move to text",
			{ moved: { "2026-12-08T09:00:00": "2026-12-09" } },
			'moved has "2026-12-09": it must be a LocalDateTime, like the start',
		],
		[
			"a date with milliseconds",
			{ added: [localDateTimeFromString("2026-12-08T09:00:00.5")] },
			"a date in added has milliseconds: dates are whole seconds",
		],
		[
			"a date after 9999",
			{ moved: { "2026-12-08T09:00:00": { ...at, day: day(10000, 1, 1) } } },
			"a date in moved must be in the years 0 to 9999, not 10000",
		],
		[
			"an id without seconds",
			{ removed: ["2026-12-08T09:00"] },
			`removed has "2026-12-08T09:00", ${WRITTEN}`,
		],
		[
			"an id with a space",
			{ removed: ["2026-12-08 09:00:00"] },
			`removed has "2026-12-08 09:00:00", ${WRITTEN}`,
		],
		[
			"an id that is a day",
			{ moved: { "2026-12-08": at } },
			`moved has "2026-12-08", ${WRITTEN}`,
		],
		["an id that is a date", { removed: [at] }, `removed has {"day"`],
		[
			"an id with milliseconds",
			{ removed: ["2026-12-08T09:00:00.500"] },
			"an id in removed has milliseconds: dates are whole seconds",
		],
	])("%s", (_, changes, why) => {
		const s = { start, rule, ...changes } as RecurrenceSeries<LocalDateTime>;
		const inZone = { ...s, zone: "America/Vancouver" } as never;
		const message = `Invalid recurrence series: ${why}`;
		expect(() => recurrenceNext(s, at)).toThrow(RangeError);
		expect(() => recurrenceNext(s, at)).toThrow(message);
		expect(() => recurrencePrevious(s, at)).toThrow(message);
		expect(() => recurrenceBetween(s, { from: at, before: at })).toThrow(
			message,
		);
		expect(() => recurrenceNextInZone(inZone, 0)).toThrow(message);
		expect(() => recurrenceSeries(s)).toThrow(message);
		expect(isRecurrenceSeries(inZone)).toBe(false);
	});

	test("a change with a time, when the start is a day", () => {
		const s = { start: start.day, rule };
		expect(() =>
			// @ts-expect-error: it needs a day
			recurrenceNext({ ...s, added: [at] }, start.day),
		).toThrow("it must be a Day, like the start");
		expect(() =>
			recurrenceNext({ ...s, removed: ["2026-12-08T09:00:00"] }, start.day),
		).toThrow("they're written like 2026-12-01");
	});
});
