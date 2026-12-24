import {
	day,
	localDateTime,
	timeOfDay,
	type Day,
	type LocalDateTime,
} from "../../src/datetime";
import {
	recurrenceAdd,
	recurrenceBetween,
	recurrenceBetweenInZone,
	recurrenceMove,
	recurrenceRemove,
	recurrenceRestore,
	recurrenceSeries,
	type RecurrenceSeries,
} from "../../src/recurrence";

/** Cancelling, moving, adding and putting back single dates. */

// Every Tuesday
const lessons = recurrenceSeries({
	start: day(2027, 1, 5),
	rule: { frequency: "weekly", count: 3 },
});
const [first, second, third] = ["2027-01-05", "2027-01-12", "2027-01-19"];

/** `2027-01-12 on 20` for one that is moved to the 20th */
const list = (s: RecurrenceSeries<Day>): string[] =>
	recurrenceBetween(s, { from: day(2026, 1, 1), count: 20 }).map(
		({ id, start }) =>
			start.day === Number(id.slice(8)) ? id : `${id} on ${start.day}`,
	);

test("cancel one, and put it back", () => {
	const cancelled = recurrenceRemove(lessons, second);
	expect(list(cancelled)).toEqual([first, third]);
	expect(cancelled.removed).toEqual([second]);
	expect(recurrenceRemove(cancelled, second)).toEqual(cancelled);
	expect(list(recurrenceRestore(cancelled, second))).toEqual(list(lessons));
	expect(list(recurrenceRestore(cancelled, first))).toEqual([first, third]);
});

test("move one, again, and put it back", () => {
	const moved = recurrenceMove(lessons, second, day(2027, 1, 13));
	expect(list(moved)).toEqual([first, `${second} on 13`, third]);
	const again = recurrenceMove(moved, second, day(2027, 1, 20));
	expect(list(again)).toEqual([first, third, `${second} on 20`]);
	expect(list(recurrenceRestore(again, second))).toEqual(list(lessons));
	// Moved to where it was, it isn't a moved one.
	const back = recurrenceMove(again, second, day(2027, 1, 12));
	expect(back.moved).toEqual({});
	expect(list(back)).toEqual(list(lessons));
});

test("add one, move it, cancel it, and put it back", () => {
	const extra = "2027-01-23";
	const added = recurrenceAdd(lessons, day(2027, 1, 23));
	expect(list(added)).toEqual([first, second, third, extra]);
	expect(recurrenceAdd(added, day(2027, 1, 23))).toEqual(added);
	const moved = recurrenceMove(added, extra, day(2027, 1, 24));
	expect(list(moved)).toEqual([first, second, third, `${extra} on 24`]);
	const cancelled = recurrenceRemove(moved, extra);
	expect(list(cancelled)).toEqual(list(lessons));
	expect(list(recurrenceRestore(cancelled, extra))).toEqual(list(added));
	expect(list(recurrenceAdd(cancelled, day(2027, 1, 23)))).toEqual(list(added));
});

test("the last change to a date is the one that counts", () => {
	const to = day(2027, 1, 20);
	const cancelled = recurrenceRemove(lessons, second);
	const moved = recurrenceMove(lessons, second, to);
	expect(list(recurrenceMove(cancelled, second, to))).toEqual(list(moved));
	expect(list(recurrenceRemove(moved, second))).toEqual(list(cancelled));
	// Adding a date the series has already puts it back, once.
	const own = day(2027, 1, 12);
	for (const s of [lessons, cancelled, moved]) {
		expect(list(recurrenceAdd(s, own))).toEqual(list(lessons));
	}
});

test("the series it's given stays as it is, and what else is in it is kept", () => {
	const booking = {
		...lessons,
		title: "Swimming",
		removed: [first],
		moved: { [second]: day(2027, 1, 13) },
		added: [day(2027, 1, 23)],
	};
	const before = JSON.stringify(booking);
	const all = [
		recurrenceRemove(booking, second),
		recurrenceMove(booking, first, day(2027, 1, 6)),
		recurrenceAdd(booking, day(2027, 1, 24)),
		recurrenceRestore(booking, first),
	];
	expect(JSON.stringify(booking)).toBe(before);
	expect(all.map((b) => b.title)).toEqual(all.map(() => "Swimming"));
});

test("at a time in a zone", () => {
	const nine = localDateTime(day(2027, 3, 9), timeOfDay(9));
	const at = (d: number, hour: number): LocalDateTime =>
		localDateTime(day(2027, 3, d), timeOfDay(hour));
	let meeting = recurrenceSeries({
		start: nine,
		rule: { frequency: "weekly" },
		zone: "America/New_York",
	});
	meeting = recurrenceRemove(meeting, "2027-03-09T09:00:00");
	meeting = recurrenceMove(meeting, "2027-03-16T09:00:00", at(17, 10));
	meeting = recurrenceAdd(meeting, at(12, 14));
	const range = { from: day(2027, 3, 1), count: 3 };
	const dates = recurrenceBetweenInZone(meeting, range);
	expect(dates.map((d) => [d.id, d.start])).toEqual([
		["2027-03-12T14:00:00", at(12, 14)],
		["2027-03-16T09:00:00", at(17, 10)],
		["2027-03-23T09:00:00", at(23, 9)],
	]);
});

test("what isn't valid", () => {
	const notAnId =
		"removed has \"2027-1-12\", which isn't an id: they're written like 2027-01-05";
	expect(() => recurrenceRemove(lessons, "2027-1-12")).toThrow(notAnId);
	expect(() => recurrenceRestore(lessons, "2027-1-12")).toThrow(notAnId);
	const to = day(2027, 1, 13);
	expect(() => recurrenceMove(lessons, "2027-1-12", to)).toThrow(
		'moved has "2027-1-12"',
	);
	const time = localDateTime(to, timeOfDay(9));
	// @ts-expect-error: the start is a day
	expect(() => recurrenceMove(lessons, second, time)).toThrow(
		"it must be a Day, like the start",
	);
	// @ts-expect-error: the start is a day
	expect(() => recurrenceAdd(lessons, time)).toThrow(
		"it must be a Day, like the start",
	);
});
