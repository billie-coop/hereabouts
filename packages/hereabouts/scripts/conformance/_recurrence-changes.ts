import {
	day,
	localDateTimeFromString,
	localDateTimeToInstant,
	type Day,
	type LocalDateTime,
} from "../../src/datetime";
import {
	isRecurrenceSeries,
	recurrenceAdd,
	recurrenceBetween,
	recurrenceBetweenInZone,
	recurrenceMove,
	recurrenceNext,
	recurrenceNextInZone,
	recurrencePrevious,
	recurrencePreviousInZone,
	recurrenceRemove,
	recurrenceRestore,
	type RecurrenceChanges,
	type RecurrenceSeries,
	type RecurrenceSeriesInZone,
} from "../../src/recurrence";
import type { collector } from "./_shared";

export const changeCases = (add: ReturnType<typeof collector>["add"]): void => {
	type Series = RecurrenceSeries | RecurrenceSeriesInZone;
	const check = (s: Series) =>
		add("isRecurrenceSeries", [s], () => isRecurrenceSeries(s));
	const edits = <S extends Series>(s: S, id: string, date: S["start"]) => {
		add("recurrenceAdd", [s, date], () => recurrenceAdd(s, date));
		add("recurrenceRemove", [s, id], () => recurrenceRemove(s, id));
		add("recurrenceMove", [s, id, date], () => recurrenceMove(s, id, date));
		add("recurrenceRestore", [s, id], () => recurrenceRestore(s, id));
	};

	const jan = (n: number) => day(2027, 1, n);
	const first = "2027-01-05";
	const second = "2027-01-12";
	const third = "2027-01-19";
	const extra = "2027-01-23";
	const lessons: RecurrenceSeries<Day> = {
		start: jan(5),
		rule: { frequency: "weekly", count: 3 },
	};
	const days = (changes: RecurrenceChanges<Day>) => {
		const s = { ...lessons, ...changes };
		check(s);
		for (const range of [
			{ from: jan(1), before: jan(31) },
			{ from: jan(1), count: 2 },
			{ from: jan(12), count: 5 },
		])
			add("recurrenceBetween", [s, range], () => recurrenceBetween(s, range));
		for (const t of [jan(5), jan(13)]) {
			add("recurrenceNext", [s, t], () => recurrenceNext(s, t));
			add("recurrencePrevious", [s, t], () => recurrencePrevious(s, t));
		}
	};
	days({ removed: [first, second, third] });
	days({ removed: [first, first, extra], added: [jan(1), jan(12), jan(1)] });
	days({ moved: { [first]: jan(12), [third]: jan(12) } });
	days({ moved: { [first]: jan(12), [second]: jan(5) } });
	days({ moved: { [second]: jan(30), [third]: jan(2), [extra]: jan(1) } });
	days({
		added: [jan(23), jan(20)],
		moved: { [extra]: jan(20), [second]: jan(11) },
		removed: [second],
	});
	const cancelled = recurrenceRemove(lessons, second);
	const moved = recurrenceMove(lessons, second, jan(13));
	const added = recurrenceAdd(moved, jan(23));
	for (const s of [lessons, cancelled, moved, added]) {
		edits(s, second, jan(20));
		edits(s, second, jan(12));
	}
	edits(recurrenceRemove(added, first), extra, jan(23));
	edits(recurrenceMove(added, extra, jan(24)), extra, jan(25));
	edits(lessons, "2027-1-12", jan(13));
	check({ ...lessons, removed: ["2027-02-29"] });
	check({ ...lessons, moved: { [second]: day(10000, 1, 1) } });
	check({ ...lessons, rule: { frequency: "hourly" } });

	const local = localDateTimeFromString;
	const start = local("2027-03-13T02:30");
	const skipped = "2027-03-14T02:30:00";
	const shown = "2027-03-14T03:30:00";
	const zone = "America/New_York";
	const daily: RecurrenceSeries<LocalDateTime> = {
		start,
		rule: { frequency: "daily", count: 4 },
	};
	const from = local("2027-03-14T00:00");
	const before = local("2027-03-15T00:00");
	const timed = (changes: RecurrenceChanges<LocalDateTime>, both = false) => {
		const s = { ...daily, ...changes };
		if (both) s.rule = { ...s.rule, byHour: [2, 3] };
		const z = { ...s, zone };
		check(z);
		add("recurrenceBetween", [s, { from, before }], () =>
			recurrenceBetween(s, { from, before }),
		);
		for (const range of [
			{ from: from.day, before: before.day },
			{ from: from.day, count: 3 },
		])
			add("recurrenceBetweenInZone", [z, range], () =>
				recurrenceBetweenInZone(z, range),
			);
		const a = localDateTimeToInstant(from, zone);
		const b = localDateTimeToInstant(before, zone);
		add("recurrenceNextInZone", [z, a], () => recurrenceNextInZone(z, a));
		add("recurrencePreviousInZone", [z, b], () =>
			recurrencePreviousInZone(z, b),
		);
	};
	timed({ removed: [skipped] });
	timed({ removed: [shown] }, true);
	timed({ moved: { [skipped]: local("2027-03-14T12:00") } }, true);
	timed({ added: [local(shown)] });
	timed({
		added: [local("2027-03-14T02:15")],
		moved: { [skipped]: local("2027-03-14T02:45") },
	});
	const meeting = { ...daily, zone, removed: [skipped], added: [before] };
	edits(meeting, skipped, from);
	edits(daily, skipped, before);
	edits(daily, skipped, local("2027-03-14T02:30:00.1"));
	check({ ...meeting, zone: "Mars/Base" });
	for (const id of ["2027-03-14T02:30", "2027-03-14 02:30:00", second])
		check({ ...daily, removed: [id] });
};
