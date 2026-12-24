import {
	dayDaysInMonth,
	dayFromEpochDay,
	dayIsLeapYear,
	dayOfWeek,
	dayOfYear,
	dayToEpochDay,
	dayWeekOfYear,
	isDay,
	isLocalDateTime,
	timeOfDay,
	timeOfDayFromMillis,
	timeOfDayToMillis,
	weeksInYear,
} from "../datetime";
import type { Day, LocalDateTime } from "../datetime";
import { isGregorian, isObject, recurrenceRule, show, WEEKDAYS } from "./rule";
import type { RecurrenceRule, RecurrenceWeekday } from "./types";

/**
 * Finding the dates of a rule. How a rule is read is JSCalendar's description of it (RFC 8984,
 * section 4.3.3.1), which spells out what RFC 5545 and RFC 7529 say.
 *
 * A rule goes through periods: every second month, say. In each one, the dates are the days that
 * fit the fields about days, at the times that fit the fields about times. `bySetPosition` then
 * picks from those. Any period can be worked out without the ones before it, so a search starts
 * at the period it's asked about.
 *
 * An hourly rule or finer goes a day at a time, because the hours that fit are often on few days.
 *
 * Everything here is on the wall clock: a number is milliseconds as if the zone were UTC. So
 * nothing here uses the time zone data; the functions in zone.ts turn the dates into instants.
 */

export const MS_PER_DAY = 86400000;

/** The calendar repeats every 400 years, weekdays included. */
const CYCLE_DAYS = 146097;
const CYCLE_MONTHS = 4800;

/** 9999-12-31 as a day number: RRULE text has no later year. */
const LAST_DAY = 2932896;

/** What an hourly rule or finer counts, in milliseconds. */
const UNITS: { [frequency: string]: number | undefined } = {
	hourly: 3600000,
	minutely: 60000,
	secondly: 1000,
};

/** A day number, and the times on that day in order, in milliseconds. There's at least one. */
type DayTimes = readonly [day: number, times: readonly number[]];

const NONE: readonly never[] = [];

type Writable<T> = { -readonly [K in keyof T]: T[K] };

/** The remainder, never negative. (For numbers this large it's up to twice as fast as %.) */
const mod = (a: number, b: number): number => a - Math.floor(a / b) * b;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Sorted, each one once. */
const sortedSet = (list: readonly number[]): number[] =>
	list
		.slice()
		.sort((a, b) => a - b)
		.filter((n, i, all) => !i || n !== all[i - 1]);

/** True if the list has `i`, the `i`th of `count`, by its number from the start or the end. */
const hasNth = (list: readonly number[], i: number, count: number): boolean =>
	list.indexOf(i) !== -1 || list.indexOf(i - count - 1) !== -1;

const weekdayOf = (d: Day): RecurrenceWeekday =>
	WEEKDAYS[(dayOfWeek(d) + 5) % 7] as RecurrenceWeekday;

/** The first day of a month, counted in months from January of the year 0. */
const monthStart = (month: number): number =>
	dayToEpochDay({
		year: Math.floor(month / 12),
		month: mod(month, 12) + 1,
		day: 1,
	});

/** The rule with what it leaves out taken from the start. */
const withStart = (
	rule: RecurrenceRule,
	{ day, time }: LocalDateTime,
): RecurrenceRule => {
	const { frequency, byDay, byMonth, byMonthDay, byWeekNo } = rule;
	const r: Writable<RecurrenceRule> = { ...rule };
	if (frequency !== "secondly") {
		r.bySecond = rule.bySecond || [time.second];
		if (frequency !== "minutely") {
			r.byMinute = rule.byMinute || [time.minute];
			if (frequency !== "hourly") {
				r.byHour = rule.byHour || [time.hour];
			}
		}
	}
	if (frequency === "weekly") {
		r.byDay = byDay || [{ day: weekdayOf(day) }];
	}
	if (frequency === "monthly" && !byDay && !byMonthDay) {
		r.byMonthDay = [day.day];
	}
	if (frequency === "yearly" && !rule.byYearDay) {
		if (!byMonth && !byWeekNo && (byMonthDay || !byDay)) {
			r.byMonth = [String(day.month)];
		}
		if (!byMonthDay && !byDay) {
			if (byWeekNo) {
				r.byDay = [{ day: weekdayOf(day) }];
			} else {
				r.byMonthDay = [day.day];
			}
		}
	}
	return r;
};

/**
 * Tells whether a day fits the fields about days. `moved` is for one that `skip` moved to: its
 * month and day of the month are those of the date that doesn't exist, which already fit.
 */
const dayFilter = (rule: RecurrenceRule) => {
	const { byDay, byMonth, byMonthDay, byWeekNo, byYearDay } = rule;
	const firstDay =
		((WEEKDAYS.indexOf(rule.firstDayOfWeek || "mo") + 1) % 7) + 1;
	const nthInYear = rule.frequency === "yearly" && !byMonth;

	return (n: number, moved: boolean): boolean => {
		const d = dayFromEpochDay(n);
		if (moved) {
			if (byWeekNo || byYearDay) {
				return false;
			}
		} else if (
			(byMonth && byMonth.indexOf(String(d.month)) === -1) ||
			(byMonthDay && !hasNth(byMonthDay, d.day, dayDaysInMonth(d)))
		) {
			return false;
		}
		const yearDays = dayIsLeapYear(d) ? 366 : 365;
		if (byYearDay && !hasNth(byYearDay, dayOfYear(d), yearDays)) {
			return false;
		}
		if (byWeekNo) {
			const { year, week } = dayWeekOfYear(d, firstDay);
			if (!hasNth(byWeekNo, week, weeksInYear(year, firstDay))) {
				return false;
			}
		}
		if (!byDay) {
			return true;
		}
		const weekday = weekdayOf(d);
		return byDay.some(({ day, nthOfPeriod }) => {
			if (day !== weekday || nthOfPeriod === undefined) {
				return day === weekday;
			}
			const [i, days] = nthInYear
				? [dayOfYear(d), yearDays]
				: [d.day, dayDaysInMonth(d)];
			const nth = Math.ceil(i / 7);
			return hasNth([nthOfPeriod], nth, nth + Math.floor((days - i) / 7));
		});
	};
};

/** Which of `count` dates `bySetPosition` keeps, from 0. */
const positions = (list: readonly number[], count: number): number[] =>
	sortedSet(list.map((p) => (p > 0 ? p - 1 : count + p))).filter(
		(i) => i >= 0 && i < count,
	);

/** Every combination, in order, in milliseconds. */
const timesOf = (
	hours: readonly number[],
	minutes: readonly number[],
	seconds: readonly number[],
): number[] => {
	const r: number[] = [];
	for (const h of hours) {
		for (const m of minutes) {
			for (const s of seconds) {
				r.push(((h * 60 + m) * 60 + s) * 1000);
			}
		}
	}
	return r;
};

/**
 * The times of an hourly rule or finer on a day. They only depend on where in the day its first
 * step falls, so each such list is worked out once.
 *
 * `step` is the length of a step, and they're counted from `first`, the start.
 */
const stepTimes = (rule: RecurrenceRule, first: number, step: number) => {
	const { frequency, byHour, byMinute, bySecond, bySetPosition } = rule;
	const found: { [second: number]: number[] } = {};
	const fits = (list: readonly number[] | undefined, n: number) =>
		!list || list.indexOf(n) !== -1;

	return (day: number): readonly number[] => {
		const offset = mod(first - day * MS_PER_DAY, step);
		if (offset >= MS_PER_DAY) {
			return NONE;
		}
		const known = found[offset / 1000];
		if (known) {
			return known;
		}
		const r: number[] = [];
		for (let t = offset; t < MS_PER_DAY; t += step) {
			const h = Math.floor(t / 3600000);
			const m = Math.floor(t / 60000) % 60;
			const s = (t / 1000) % 60;
			if (
				!fits(byHour, h) ||
				(frequency !== "hourly" && !fits(byMinute, m)) ||
				(frequency === "secondly" && !fits(bySecond, s))
			) {
				continue;
			}
			const times = timesOf(
				[h],
				frequency === "hourly" ? byMinute! : [m],
				frequency === "secondly" ? [s] : bySecond!,
			);
			const kept = bySetPosition
				? positions(bySetPosition, times.length).map((i) => times[i])
				: times;
			for (const time of kept) {
				r.push(time);
			}
		}
		found[offset / 1000] = r;
		return r;
	};
};

/** A date in wall clock milliseconds. */
export const wallFromDate = (v: Day | LocalDateTime): number =>
	isDay(v)
		? dayToEpochDay(v) * MS_PER_DAY
		: dayToEpochDay(v.day) * MS_PER_DAY + timeOfDayToMillis(v.time);

/** The other way: a `Day` if the series is one of whole days. */
export const dateFromWall = (
	wall: number,
	wholeDays: boolean,
): Day | LocalDateTime => {
	const n = Math.floor(wall / MS_PER_DAY);
	const day = dayFromEpochDay(n);
	return wholeDays
		? day
		: { day, time: timeOfDayFromMillis(wall - n * MS_PER_DAY) };
};

/**
 * Looks for the dates of a series. Points are numbers, and so are the dates of a rule: wall clock
 * milliseconds.
 */
export interface Search<T = number> {
	/** The first date after a point. */
	next(after: number): T | undefined;
	/** The last date before a point. */
	previous(before: number): T | undefined;
	/** The dates from a point, included, up to another, which isn't. */
	between(from: number, before: number): T[];
}

/** The dates of a rule that starts at `start`, which is valid and has whole seconds. */
const searchRule = (original: RecurrenceRule, start: LocalDateTime): Search => {
	const startDay = dayToEpochDay(start.day);
	const first = wallFromDate(start);

	const rule: Writable<RecurrenceRule> = withStart(original, start);
	rule.byHour = rule.byHour && sortedSet(rule.byHour);
	rule.byMinute = rule.byMinute && sortedSet(rule.byMinute);
	// The clocks here have no leap seconds, so second 60 never comes.
	rule.bySecond =
		rule.bySecond && sortedSet(rule.bySecond).filter((s) => s < 60);

	const { frequency, byMonth, byMonthDay, bySetPosition } = rule;
	const interval = rule.interval || 1;
	const fits = dayFilter(rule);

	const unit = UNITS[frequency];
	const step = unit ? unit * interval : MS_PER_DAY;
	const allTimes = unit
		? []
		: timesOf(rule.byHour!, rule.byMinute!, rule.bySecond!);
	const timesOn = unit ? stepTimes(rule, first, step) : () => allTimes;

	// A period is `size` months or `size` days long, and the next one is `every` months or days
	// after it. `origin` is where the first one starts, the one with the start in it.
	const inMonths = frequency === "yearly" || frequency === "monthly";
	const size = frequency === "yearly" ? 12 : frequency === "weekly" ? 7 : 1;
	const every = unit ? 1 : size * interval;
	const monthOf = (d: Day) => d.year * 12 + d.month - 1;
	const origin =
		frequency === "yearly"
			? start.day.year * 12
			: inMonths
				? monthOf(start.day)
				: frequency === "weekly"
					? startDay -
						mod(
							WEEKDAYS.indexOf(weekdayOf(start.day)) -
								WEEKDAYS.indexOf(rule.firstDayOfWeek || "mo"),
							7,
						)
					: startDay;
	/** The day number that many months or days after the origin. No later than 10000-01-01. */
	const dayAt = (n: number) =>
		inMonths
			? monthStart(Math.min(origin + n, 120000))
			: Math.min(origin + n, LAST_DAY + 1);
	/** Which period a day is in, or the last one before it. */
	const periodOf = (n: number) =>
		Math.floor(((inMonths ? monthOf(dayFromEpochDay(n)) : n) - origin) / every);
	const lastPeriod = periodOf(LAST_DAY);

	// After this many periods the same days and times come round again. For steps that don't fit
	// in a day, that also takes as many days as it takes a step to be at the same time again.
	const stepDays = step / gcd(step, MS_PER_DAY);
	const cycle = inMonths
		? CYCLE_MONTHS / size
		: (CYCLE_DAYS / gcd(CYCLE_DAYS, size * stepDays)) * stepDays;

	const moves =
		inMonths && byMonthDay && (rule.skip || "omit") !== "omit"
			? rule.skip
			: undefined;

	/** The days that dates which don't exist are moved to, in a period that starts at `from`. */
	const movedDays = (from: number): number[] => {
		const r: number[] = [];
		for (let month = from; month < from + size; month++) {
			if (
				byMonth &&
				byMonth.indexOf(String(mod(origin + month, 12) + 1)) === -1
			) {
				continue;
			}
			const start = dayAt(month);
			const end = dayAt(month + 1);
			for (const n of byMonthDay!) {
				const d = n > 0 ? start + n - 1 : end + n;
				if (d < start || d >= end) {
					const edge = d < start ? start : end;
					r.push(moves === "forward" ? edge : edge - 1);
				}
			}
		}
		return r.filter((n) => fits(n, true));
	};

	/** The dates the rule picks in a period. */
	const datesIn = (n: number): readonly DayTimes[] => {
		const from = n * every;
		const start = dayAt(from);
		const times = timesOn(start);
		if (!times.length) {
			return NONE;
		}
		let days: number[] = [];
		const end = dayAt(from + size);
		for (let d = start; d < end; d++) {
			if (fits(d, false)) {
				days.push(d);
			}
		}
		if (moves) {
			days = sortedSet(days.concat(movedDays(from)));
		}
		// For an hourly rule or finer, stepTimes has already picked the positions.
		return bySetPosition && !unit
			? positions(bySetPosition, days.length * times.length).map((i) => [
					days[Math.floor(i / times.length)],
					[times[i % times.length]],
				])
			: days.map((d) => [d, times]);
	};

	/**
	 * The dates between the start of a period and the start of the next. They're the ones the rule
	 * picks in it, except that `skip` can move one into the month before or after.
	 */
	const datesFrom = (n: number): readonly DayTimes[] => {
		if (!moves) {
			return datesIn(n);
		}
		const start = dayAt(n * every);
		const end = dayAt((n + 1) * every);
		const key = ([day, times]: DayTimes) => day * MS_PER_DAY + times[0];
		return datesIn(n)
			.concat(
				n > 0 ? datesIn(n - 1) : NONE,
				n < lastPeriod ? datesIn(n + 1) : NONE,
			)
			.filter(([day]) => day >= start && day < end)
			.sort((a, b) => key(a) - key(b))
			.filter((d, i, all) => !i || key(d) !== key(all[i - 1]));
	};

	/**
	 * Calls `visit` for each day that has dates from `from` to `to`, both included, with the day's
	 * start and its times. It goes forward or back, and stops when `visit` returns true.
	 */
	const walk = (
		from: number,
		to: number,
		back: boolean,
		visit: (day: number, times: readonly number[]) => boolean,
	): void => {
		if (from > to) {
			return;
		}
		let n = periodOf(Math.floor((back ? to : from) / MS_PER_DAY));
		const last = back ? 0 : periodOf(Math.floor(to / MS_PER_DAY));
		// A rule that had nothing for a whole cycle never will.
		for (let empty = 0; empty <= cycle; n += back ? -1 : 1) {
			if (back ? n < last : n > last) {
				return;
			}
			const dates = datesFrom(n);
			empty = dates.length ? 0 : empty + 1;
			for (let i = 0; i < dates.length; i++) {
				const [d, all] = dates[back ? dates.length - 1 - i : i];
				const day = d * MS_PER_DAY;
				const times =
					day >= from && day + MS_PER_DAY <= to
						? all
						: all.filter((t) => day + t >= from && day + t <= to);
				if (times.length && visit(day, times)) {
					return;
				}
			}
		}
	};

	const { count, until } = rule;
	const lastTime = Math.min(
		(LAST_DAY + 1) * MS_PER_DAY - 1,
		!until
			? Infinity
			: isDay(until)
				? (dayToEpochDay(until) + 1) * MS_PER_DAY - 1
				: wallFromDate(until),
	);

	// How far the dates of a rule with a count were counted, how many are left after that, and the
	// last one once it's found. A search can ask many times, when dates in a row were removed.
	let counted = first;
	let left = count ? count - 1 : 0;
	let last = count === 1 ? first : undefined;

	/**
	 * The last time a date can be at. For a rule with a count that's its last date, which takes
	 * going through the days from the start. It doesn't look past `limit`, where the count makes no
	 * difference to what is asked.
	 */
	const endBy = (limit: number): number => {
		const to = Math.min(limit, lastTime);
		if (count && last === undefined && to > counted) {
			walk(counted + 1, to, false, (day, times) => {
				if (times.length < left) {
					left -= times.length;
					return false;
				}
				last = day + times[left - 1];
				return true;
			});
			counted = to;
		}
		return last === undefined ? lastTime : last;
	};

	return {
		next: (after) => {
			if (after < first) {
				return first;
			}
			let r: number | undefined;
			walk(after + 1, endBy(after), false, (day, times) => {
				r = day + times[0];
				return true;
			});
			return r;
		},

		previous: (before) => {
			if (before <= first) {
				return undefined;
			}
			let r = first;
			const to = Math.min(before - 1, endBy(before));
			walk(first + 1, to, true, (day, times) => {
				r = day + times[times.length - 1];
				return true;
			});
			return r;
		},

		between: (from, before) => {
			const r = from <= first && first < before ? [first] : [];
			const to = Math.min(before - 1, endBy(before));
			walk(Math.max(from, first + 1), to, false, (day, times) => {
				for (const t of times) {
					r.push(day + t);
				}
				return false;
			});
			return r;
		},
	};
};

export const invalidSeries = (why: string): RangeError =>
	new RangeError(`Invalid recurrence series: ${why}`);

/** Throws a RangeError for a date that can't be in a series. `what` is what it is there. */
export const checkSeriesDate = (what: string, v: Day | LocalDateTime): void => {
	const { year } = isDay(v) ? v : v.day;
	if (year < 0 || year > 9999) {
		throw invalidSeries(`${what} must be in the years 0 to 9999, not ${year}`);
	}
	if (!isDay(v) && v.time.millis) {
		throw invalidSeries(`${what} has milliseconds: dates are whole seconds`);
	}
};

/**
 * Checks the start, the rule and the zone of a series, without looking up the zone: that takes the
 * time zone data. Throws a RangeError if one isn't valid.
 */
export const checkSeries = (series: {
	readonly start: Day | LocalDateTime;
	readonly rule: RecurrenceRule;
	readonly zone?: string;
}): void => {
	if (!isObject(series)) {
		throw invalidSeries("it must be an object with a start and a rule");
	}
	const { start, zone } = series;
	const { frequency, rscale } = recurrenceRule(series.rule);
	const wholeDays = isDay(start);
	if (!wholeDays && !isLocalDateTime(start)) {
		throw invalidSeries("the start must be a Day or a LocalDateTime");
	}
	checkSeriesDate("the start", start);
	if (!isGregorian(rscale)) {
		throw invalidSeries(
			`finding dates in the ${rscale} calendar is not supported, only in the gregorian one`,
		);
	}
	if (wholeDays && UNITS[frequency]) {
		throw invalidSeries(
			`the start is a day, and the rule is ${frequency}: it needs a start with a time`,
		);
	}
	if (zone !== undefined && typeof zone !== "string") {
		throw invalidSeries(
			`the zone must be text, such as "America/Vancouver", not ${show(zone)}`,
		);
	}
	if (wholeDays && zone !== undefined) {
		throw invalidSeries(
			"the start is a day, which is the same in every zone, so leave out the zone",
		);
	}
};

/** Checks a series, and gets ready to look for the dates its rule gives. */
export const searchSeries = (
	series: Parameters<typeof checkSeries>[0],
): Search => {
	checkSeries(series);
	const { start, rule } = series;
	return isDay(start)
		? // RFC 5545, section 3.3.10: when the start is a day, the fields about times are ignored.
			searchRule(
				{
					...rule,
					byHour: undefined,
					byMinute: undefined,
					bySecond: undefined,
				},
				{ day: start, time: timeOfDay(0) },
			)
		: searchRule(rule, start);
};
