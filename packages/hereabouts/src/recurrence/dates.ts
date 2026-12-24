import { isDay, isLocalDateTime } from "../datetime";
import type { Day, LocalDateTime } from "../datetime";
import {
	type ChangedSearch,
	type Found,
	idToString,
	searchChanged,
	searchRange,
} from "./changes";
import {
	dateFromWall,
	invalidSeries,
	searchSeries,
	wallFromDate,
} from "./search";
import type {
	RecurrenceDate,
	RecurrenceRange,
	RecurrenceSeries,
} from "./types";

/**
 * The dates of a series without a time zone. The ones for a series with a zone are in zone.ts.
 */

type Start = Day | LocalDateTime;

/** Without a zone, a date is at its id until it's moved. */
const found = (wall: number | undefined): Found | undefined =>
	wall === undefined ? wall : { id: wall, at: wall };

const search = (series: RecurrenceSeries): ChangedSearch => {
	const rule = searchSeries(series);
	// TypeScript refuses this too. Without the zone, next could be a date that has passed.
	if (series.zone !== undefined) {
		throw invalidSeries(
			"it has a zone, so use the function whose name ends in InZone",
		);
	}
	return searchChanged(
		series,
		{
			next: (after) => found(rule.next(after)),
			previous: (before) => found(rule.previous(before)),
			between: (from, before) =>
				rule.between(from, before).map((wall) => found(wall)!),
		},
		(wall) => wall,
	);
};

/** A point to look from, which is the same kind of value as the start, in milliseconds. */
const millisOf = (series: RecurrenceSeries, name: string, v: Start): number => {
	const wholeDays = isDay(series.start);
	if (wholeDays ? isDay(v) : isLocalDateTime(v)) {
		return wallFromDate(v);
	}
	throw new RangeError(
		`Invalid ${name}: it must be a ${wholeDays ? "Day" : "LocalDateTime"}, like the start of the series`,
	);
};

const dateOf = <T extends Start>(
	series: RecurrenceSeries<T>,
	{ id, at }: Found,
): RecurrenceDate<T> => {
	const wholeDays = isDay(series.start);
	return {
		id: idToString(id, wholeDays),
		start: dateFromWall(at, wholeDays) as T,
	};
};

/**
 * The first date of a series after `after`, or undefined if there are no more. A date exactly at
 * `after` isn't it, so passing the last result back in gives the one after that.
 *
 * `after` is the same kind of value as the start: a {@link Day} or a {@link LocalDateTime}. For
 * a series in a time zone, use {@link recurrenceNextInZone}.
 *
 * With `rent` as `{ start: day(2026, 1, 31), rule: { frequency: "monthly", byMonthDay: [-1] } }`,
 * `recurrenceNext(rent, day(2026, 2, 1))` is `{ id: "2026-02-28", start: 2026-02-28 }`.
 *
 * Dates that were added, removed or moved ({@link RecurrenceChanges}) are taken into account. When
 * one was moved onto another, two are at the same time, and this gives only the first by id: going
 * from date to date misses the other. {@link recurrenceBetween} gives both.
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
	const d = search(series).next(millisOf(series, "after", after));
	return d && dateOf(series, d);
};

/**
 * The last date of a series before `before`, or undefined if there is none. A date exactly at
 * `before` isn't it. Of two at the same time, it gives only the last by id. Otherwise it's like
 * {@link recurrenceNext}.
 *
 * @public
 */
export const recurrencePrevious = <T extends Day | LocalDateTime>(
	series: RecurrenceSeries<T>,
	before: T,
): RecurrenceDate<T> | undefined => {
	const d = search(series).previous(millisOf(series, "before", before));
	return d && dateOf(series, d);
};

/**
 * The dates of a series from `range.from`, included, up to `range.before`, which isn't, in order.
 * For December: `{ from: day(2026, 12, 1), before: day(2027, 1, 1) }`. For the next five dates:
 * `{ from: today, count: 5 }`. A moved date is there if it was moved into the range, wherever it
 * was before. Otherwise it's like {@link recurrenceNext}.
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
	searchRange(search(series), range, (name, v) =>
		millisOf(series, name, v),
	).map((d) => dateOf(series, d));
