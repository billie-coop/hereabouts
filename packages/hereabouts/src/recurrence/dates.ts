import {
	dayFromEpochDay,
	dayToEpochDay,
	isDay,
	isLocalDateTime,
	timeOfDayFromMillis,
	timeOfDayToMillis,
} from "../datetime";
import type { Day, LocalDateTime } from "../datetime";
import { MS_PER_DAY, type Search, searchSeries } from "./search";
import type {
	RecurrenceDate,
	RecurrenceRange,
	RecurrenceSeries,
} from "./types";

/**
 * The dates of a series without a time zone. The ones for a series with a zone are in zone.ts.
 */

type Start = Day | LocalDateTime;

const search = (series: RecurrenceSeries): Search => {
	const s = searchSeries(series);
	// TypeScript refuses this too. Without the zone, next could be a date that has passed.
	if (series.zone !== undefined) {
		throw new RangeError(
			"Invalid recurrence series: it has a zone, so use the function whose name ends in InZone",
		);
	}
	return s;
};

/** A point to look from, which is the same kind of value as the start, in milliseconds. */
const millisOf = (series: RecurrenceSeries, name: string, v: Start): number => {
	const wholeDays = isDay(series.start);
	if (wholeDays && isDay(v)) {
		return dayToEpochDay(v) * MS_PER_DAY;
	}
	if (!wholeDays && isLocalDateTime(v)) {
		return dayToEpochDay(v.day) * MS_PER_DAY + timeOfDayToMillis(v.time);
	}
	throw new RangeError(
		`Invalid ${name}: it must be a ${wholeDays ? "Day" : "LocalDateTime"}, like the start of the series`,
	);
};

const dateOf = <T extends Start>(
	series: RecurrenceSeries<T>,
	ms: number,
): RecurrenceDate<T> => {
	const n = Math.floor(ms / MS_PER_DAY);
	const day = dayFromEpochDay(n);
	const start: Start = isDay(series.start)
		? day
		: { day, time: timeOfDayFromMillis(ms - n * MS_PER_DAY) };
	return { start: start as T };
};

/**
 * The first date of a series after `after`, or undefined if there are no more. A date exactly at
 * `after` isn't it, so passing the last result back in gives the one after that.
 *
 * `after` is the same kind of value as the start: a {@link Day} or a {@link LocalDateTime}. For
 * a series in a time zone, use {@link recurrenceNextInZone}.
 *
 * With `rent` as `{ start: day(2026, 1, 31), rule: { frequency: "monthly", byMonthDay: [-1] } }`,
 * `recurrenceNext(rent, day(2026, 2, 1))` is `{ start: 2026-02-28 }`.
 *
 * It starts looking at `after`, so a series that began long ago is as quick as a new one, except
 * that a rule with a `count` goes through the days from the start. A rule that can never match
 * again gives undefined. No date is later than the year 9999, the last one RRULE text can have.
 *
 * Throws a RangeError if the series isn't valid. It also does for a calendar other than the
 * Gregorian one, which a rule can name but isn't supported here, and for an hourly rule or finer
 * that starts on a {@link Day}. With such a start, `byHour`, `byMinute` and `bySecond` are
 * ignored, as RFC 5545 says.
 *
 * @public
 */
export const recurrenceNext = <T extends Day | LocalDateTime>(
	series: RecurrenceSeries<T>,
	after: T,
): RecurrenceDate<T> | undefined => {
	const ms = search(series).next(millisOf(series, "after", after));
	return ms === undefined ? ms : dateOf(series, ms);
};

/**
 * The last date of a series before `before`, or undefined if that's before the start. A date
 * exactly at `before` isn't it. Otherwise it's like {@link recurrenceNext}.
 *
 * @public
 */
export const recurrencePrevious = <T extends Day | LocalDateTime>(
	series: RecurrenceSeries<T>,
	before: T,
): RecurrenceDate<T> | undefined => {
	const ms = search(series).previous(millisOf(series, "before", before));
	return ms === undefined ? ms : dateOf(series, ms);
};

/**
 * The dates of a series from `range.from`, included, up to `range.before`, which isn't, in order.
 * For December: `{ from: day(2026, 12, 1), before: day(2027, 1, 1) }`. Otherwise it's like
 * {@link recurrenceNext}.
 *
 * It gives every date there is, and a rule can be every second: check the frequency of a rule
 * from someone else before asking for a long range.
 *
 * @public
 */
export const recurrenceBetween = <T extends Day | LocalDateTime>(
	series: RecurrenceSeries<T>,
	range: RecurrenceRange<T>,
): RecurrenceDate<T>[] =>
	search(series)
		.between(
			millisOf(series, "from", range.from),
			millisOf(series, "before", range.before),
		)
		.map((ms) => dateOf(series, ms));
