/**
 * A second way to find the dates of a rule, to compare the real one with. It follows the steps in
 * "Interpreting Recurrence Rules" (RFC 8984, section 4.3.3.1, and the same text in the JSCalendar
 * draft) one by one and builds the whole list from the start, so it's slow and meant to be
 * obviously right. It shares nothing with src/recurrence but the types.
 *
 * Times are milliseconds on the wall clock, as if the zone were UTC.
 */
import type { RecurrenceRule } from "../../src/recurrence";

const DAY = 86400000;
const NAMES = ["su", "mo", "tu", "we", "th", "fr", "sa"];

/** A date in a period. `day` can be one the month doesn't have: 31 April, or 0. */
interface Candidate {
	year: number;
	month: number;
	day: number;
}

const utc = (year: number, month: number, day: number): number =>
	Date.UTC(2000, month - 1, day) +
	(Date.UTC(year, month - 1, 1) - Date.UTC(2000, month - 1, 1));
const daysInMonth = (year: number, month: number): number =>
	new Date(Date.UTC(year, month, 0)).getUTCDate();
const weekday = (t: number): string => NAMES[new Date(t).getUTCDay()];
const yearOf = (t: number): number => new Date(t).getUTCFullYear();

/** The list has the nth one of `count`, by its number from the start or from the end. */
const picks = (list: readonly number[], nth: number, count: number): boolean =>
	list.some((n) => (n > 0 ? n === nth : count + 1 + n === nth));

/** Which one of its weekday `t` is from the day `first` to the day `last`, and of how many. */
const nthWeekday = (t: number, first: number, last: number) => {
	let nth = 0;
	let count = 0;
	for (let d = first; d <= last; d += DAY) {
		if (weekday(d) === weekday(t)) {
			count++;
			nth += d <= t ? 1 : 0;
		}
	}
	return [nth, count] as const;
};

/** The week `t` is in, and how many weeks the year it's counted in has. */
const weekNumber = (t: number, firstDay: string) => {
	let monday = t;
	while (weekday(monday) !== firstDay) {
		monday -= DAY;
	}
	// The year with at least four days of the week is the one with its fourth day.
	const fourth = monday + 3 * DAY;
	let week = 1;
	while (yearOf(fourth - week * 7 * DAY) === yearOf(fourth)) {
		week++;
	}
	let weeks = week;
	while (yearOf(fourth + (weeks - week + 1) * 7 * DAY) === yearOf(fourth)) {
		weeks++;
	}
	return [week, weeks] as const;
};

/** "The following properties MUST be implicitly added to the rule under the given conditions" */
const withImplied = (rule: RecurrenceRule, start: number): RecurrenceRule => {
	const at = new Date(start);
	const add: { -readonly [K in keyof RecurrenceRule]?: RecurrenceRule[K] } = {};
	const f = rule.frequency;
	if (f !== "secondly" && !rule.bySecond) {
		add.bySecond = [at.getUTCSeconds()];
	}
	if (f !== "secondly" && f !== "minutely" && !rule.byMinute) {
		add.byMinute = [at.getUTCMinutes()];
	}
	if (f !== "secondly" && f !== "minutely" && f !== "hourly" && !rule.byHour) {
		add.byHour = [at.getUTCHours()];
	}
	const day = [{ day: weekday(start) as "mo" }];
	if (f === "weekly" && !rule.byDay) {
		add.byDay = day;
	}
	if (f === "monthly" && !rule.byDay && !rule.byMonthDay) {
		add.byMonthDay = [at.getUTCDate()];
	}
	if (f === "yearly" && !rule.byYearDay) {
		if (!rule.byMonth && !rule.byWeekNo && (rule.byMonthDay || !rule.byDay)) {
			add.byMonth = [String(at.getUTCMonth() + 1)];
		}
		if (!rule.byMonthDay && !rule.byWeekNo && !rule.byDay) {
			add.byMonthDay = [at.getUTCDate()];
		}
		if (rule.byWeekNo && !rule.byMonthDay && !rule.byDay) {
			add.byDay = day;
		}
	}
	return { ...rule, ...add };
};

const range = (from: number, to: number): number[] =>
	Array.from({ length: to - from + 1 }, (_, i) => from + i);

const UNITS: { [frequency: string]: number } = {
	hourly: 3600,
	minutely: 60,
	secondly: 1,
};

/**
 * Step 1, "A set of candidates is generated", for period number `n`: the days in it, and `from`,
 * where it starts. An hourly period or shorter is in one day.
 */
const candidates = (
	rule: RecurrenceRule,
	start: number,
	n: number,
): { from: number; days: Candidate[] } => {
	const at = new Date(start);
	const [y, m, d] = [at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()];
	const midnight = Date.UTC(y, m, d);
	const dayOf = (t: number): Candidate => ({
		year: yearOf(t),
		month: new Date(t).getUTCMonth() + 1,
		day: new Date(t).getUTCDate(),
	});
	// "presume each month has the maximum number of days any month may have"
	const presume = (rule.skip || "omit") !== "omit" && !!rule.byMonthDay;
	const daysOf = (year: number, month: number): Candidate[] =>
		(presume ? range(-30, 31) : range(1, daysInMonth(year, month))).map(
			(day) => ({ year, month, day }),
		);

	switch (rule.frequency) {
		case "yearly":
			return {
				from: utc(y + n, 1, 1),
				days: range(1, 12).flatMap((month) => daysOf(y + n, month)),
			};
		case "monthly": {
			const from = Date.UTC(y, m + n, 1);
			return { from, days: daysOf(yearOf(from), dayOf(from).month) };
		}
		case "weekly": {
			let from = midnight + n * 7 * DAY;
			while (weekday(from) !== (rule.firstDayOfWeek || "mo")) {
				from -= DAY;
			}
			return { from, days: range(0, 6).map((i) => dayOf(from + i * DAY)) };
		}
		case "daily":
			return { from: midnight + n * DAY, days: [dayOf(midnight + n * DAY)] };
		default: {
			const unit = UNITS[rule.frequency] * 1000;
			const from = (Math.floor(start / unit) + n) * unit;
			return { from, days: [dayOf(from)] };
		}
	}
};

/** The times in a period that match byHour, byMinute and bySecond, in seconds of the day. */
const timesIn = (rule: RecurrenceRule, from: number): number[] => {
	const { byHour, byMinute, bySecond } = rule;
	const unit = UNITS[rule.frequency];
	if (unit) {
		const first = (from / 1000) % 86400;
		return range(first, first + unit - 1).filter(
			(t) =>
				(!byHour || byHour.includes(Math.floor(t / 3600))) &&
				(!byMinute || byMinute.includes(Math.floor(t / 60) % 60)) &&
				(!bySecond || bySecond.includes(t % 60)),
		);
	}
	// A longer period has all three (withImplied), so the matching seconds of a day are these.
	// There are no leap seconds here.
	return byHour!.flatMap((h) =>
		byMinute!.flatMap((m) =>
			bySecond!.filter((s) => s < 60).map((s) => (h * 60 + m) * 60 + s),
		),
	);
};

/**
 * Step 2, "Each date-time candidate is compared against all of the byX properties", for the ones
 * about days. Gives the day, or undefined if it's eliminated.
 */
const matching = (
	rule: RecurrenceRule,
	{ year, month, day }: Candidate,
): number | undefined => {
	const length = daysInMonth(year, month);
	const valid = day >= 1 && day <= length;
	const first = utc(year, month, 1);
	let t = first + (day - 1) * DAY;

	if (rule.byMonth && !rule.byMonth.includes(String(month))) {
		return undefined;
	}
	if (rule.byWeekNo) {
		const [week, weeks] = weekNumber(t, rule.firstDayOfWeek || "mo");
		if (!valid || !picks(rule.byWeekNo, week, weeks)) {
			return undefined;
		}
	}
	if (rule.byYearDay) {
		const nth = (t - utc(year, 1, 1)) / DAY + 1;
		const days = (utc(year + 1, 1, 1) - utc(year, 1, 1)) / DAY;
		if (!valid || !picks(rule.byYearDay, nth, days)) {
			return undefined;
		}
	}
	if (rule.byMonthDay && !picks(rule.byMonthDay, day, length)) {
		return undefined;
	}
	if (!valid) {
		// "change the date to the first day of the next month (if "skip" is "forward") or the last
		// day of the current month", or for a day before the 1st, the first day of the month or the
		// last day of the previous one.
		const next = first + length * DAY;
		const edge = day > length ? next : first;
		t = rule.skip === "forward" ? edge : edge - DAY;
	}
	if (!rule.byDay) {
		return t;
	}
	const inYear = rule.frequency === "yearly" && !rule.byMonth;
	const [y, m] = [yearOf(t), new Date(t).getUTCMonth() + 1];
	const matches = rule.byDay.some((d) => {
		if (d.day !== weekday(t) || d.nthOfPeriod === undefined) {
			return d.day === weekday(t);
		}
		const [nth, count] = inYear
			? nthWeekday(t, utc(y, 1, 1), utc(y, 12, 31))
			: nthWeekday(t, utc(y, m, 1), utc(y, m, daysInMonth(y, m)));
		return picks([d.nthOfPeriod], nth, count);
	});
	return matches ? t : undefined;
};

/** Every date up to `horizon`, in order. `wholeDays` is for a start that is a day. */
export const slowDates = (
	start: number,
	wholeDays: boolean,
	given: RecurrenceRule,
	horizon: number,
): number[] => {
	const rule = withImplied(
		// RFC 5545, section 3.3.10: with a DATE start these "MUST be ignored".
		wholeDays
			? {
					...given,
					byHour: undefined,
					byMinute: undefined,
					bySecond: undefined,
				}
			: given,
		start,
	);
	const found = new Set<number>();
	for (let n = 0; ; n += rule.interval || 1) {
		const { from, days } = candidates(rule, start, n);
		// `skip` can move a date to the month before.
		if (from > horizon + DAY) {
			break;
		}
		const set = new Set<number>();
		for (const candidate of days) {
			const day = matching(rule, candidate);
			if (day !== undefined) {
				timesIn(rule, from).forEach((s) => set.add(day + s * 1000));
			}
		}
		let dates = [...set].sort((a, b) => a - b);
		// Step 3: "This property specifies the indexes of date-times to keep"
		if (rule.bySetPosition) {
			dates = dates.filter((_, i) =>
				picks(rule.bySetPosition!, i + 1, dates.length),
			);
		}
		dates.forEach((t) => found.add(t));
	}

	// Step 4 drops what is before the start, and the start is always the first one.
	const later = [...found].filter((t) => t > start).sort((a, b) => a - b);
	const { count, until } = rule;
	let all = [start, ...later];
	if (until) {
		const last =
			"time" in until
				? utc(until.day.year, until.day.month, until.day.day) +
					((until.time.hour * 60 + until.time.minute) * 60 +
						until.time.second) *
						1000
				: utc(until.year, until.month, until.day) + DAY - 1;
		all = [start, ...later.filter((t) => t <= last)];
	}
	return all.slice(0, count || Infinity).filter((t) => t <= horizon);
};

/** A date and its id. `at` is an instant in a zone, and the wall clock time without one. */
export interface SlowDate {
	readonly id: number;
	readonly at: number;
}

/** Changes to a series, with every date and id as a wall clock time. */
export interface SlowChanges {
	readonly added: readonly number[];
	readonly removed: readonly number[];
	readonly moved: readonly (readonly [id: number, to: number])[];
}

/** The dates after the changes, which are made one after the other to the whole list. */
export const slowChanged = (
	dates: readonly SlowDate[],
	{ added, removed, moved }: SlowChanges,
	toAt: (wall: number) => number,
): SlowDate[] => {
	// RFC 5545, section 3.8.5.2: "Duplicate instances are ignored."
	const extra = [...new Set(added)]
		.filter((id) => !dates.some((d) => d.id === id))
		.map((id) => ({ id, at: toAt(id) }));
	return (
		[...dates, ...extra]
			// Section 3.8.5.1: excluded dates "take precedence over those specified by inclusion"
			.filter((d) => !removed.includes(d.id))
			.map((d) => {
				const move = moved.find(([id]) => id === d.id);
				return move ? { id: d.id, at: toAt(move[1]) } : d;
			})
			.sort((a, b) => a.at - b.at || a.id - b.id)
	);
};
