import {
	day,
	localDateTime,
	timeOfDay,
	type Day,
	type LocalDateTime,
} from "../../src/datetime";
import {
	isRecurrenceSeries,
	recurrenceNext,
	recurrenceNextInZone,
	recurrenceSeries,
	type RecurrenceSeries,
	type RecurrenceSeriesInZone,
} from "../../src/recurrence";

/** Checking a whole series. What isn't valid is with the functions that find dates. */

const first = day(2027, 1, 5);
const nine = localDateTime(first, timeOfDay(9));

const rent = {
	start: first,
	rule: { frequency: "monthly" },
	removed: ["2027-02-05"],
	moved: { "2027-03-05": day(2027, 3, 8) },
	added: [day(2027, 1, 20)],
} as const;
const meeting = {
	start: nine,
	rule: { frequency: "weekly", byDay: [{ day: "tu" }] },
	zone: "America/New_York",
} as const;

test("a series is the same object, before and after JSON", () => {
	expect(recurrenceSeries(rent)).toBe(rent);
	expect(recurrenceSeries(meeting)).toBe(meeting);
	for (const s of [rent, meeting]) {
		const saved: unknown = JSON.parse(JSON.stringify(s));
		expect(saved).toEqual(s);
		expect(isRecurrenceSeries(saved)).toBe(true);
	}
});

test("the types are right with nothing around the rule", () => {
	const days: RecurrenceSeries<Day> = recurrenceSeries({
		start: first,
		rule: { frequency: "weekly", byDay: [{ day: "tu" }, { day: "th" }] },
	});
	expect(recurrenceNext(days, first)?.start.day).toBe(7);

	const times: RecurrenceSeries<LocalDateTime> = recurrenceSeries({
		start: nine,
		rule: { frequency: "daily" },
	});
	expect(recurrenceNext(times, nine)?.start.time.hour).toBe(9);

	const zoned: RecurrenceSeriesInZone = recurrenceSeries({
		start: nine,
		rule: { frequency: "daily" },
		zone: "America/New_York",
	});
	expect(recurrenceNextInZone(zoned, 0)?.instant).toBe(
		Date.UTC(2027, 0, 5, 14),
	);

	// @ts-expect-error: a misspelled field
	recurrenceSeries({ start: first, rule: { frequency: "daily" }, remove: [] });
});

test("a stored series with a zone is for the functions in a zone", () => {
	const nextOf = (v: unknown): string | undefined => {
		if (!isRecurrenceSeries(v)) {
			return undefined;
		}
		return v.zone === undefined
			? recurrenceNext(v, v.start)?.id
			: recurrenceNextInZone(v, 0)?.id;
	};
	expect(nextOf(JSON.parse(JSON.stringify(rent)))).toBe("2027-01-20");
	expect(nextOf(JSON.parse(JSON.stringify(meeting)))).toBe(
		"2027-01-05T09:00:00",
	);
	expect(nextOf(JSON.parse("[]"))).toBeUndefined();
});

test("a zone is text, on a series at a time, and isn't looked up", () => {
	const why = (s: object): string => {
		expect(isRecurrenceSeries(s)).toBe(false);
		try {
			recurrenceSeries(s as RecurrenceSeriesInZone);
		} catch (e) {
			return (e as RangeError).message;
		}
		return "";
	};
	expect(why({ ...meeting, zone: null })).toBe(
		'Invalid recurrence series: the zone must be text, such as "America/Vancouver", not null',
	);
	expect(why({ ...rent, zone: "America/New_York" })).toBe(
		"Invalid recurrence series: the start is a day, which is the same in every zone, so leave out the zone",
	);
	const mars = recurrenceSeries({ ...meeting, zone: "Mars/Olympus" });
	expect(() => recurrenceNextInZone(mars, 0)).toThrow(
		'Unknown time zone: "Mars/Olympus"',
	);
});

test.each([undefined, null, 1, "", "FREQ=DAILY", [], {}, { start: first }])(
	"%j isn't a series",
	(v) => {
		expect(isRecurrenceSeries(v)).toBe(false);
	},
);
