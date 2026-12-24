import {
	dayStartInstant,
	isDay,
	localDateTimeFromInstant,
	localDateTimeToInstant,
	timeZoneId,
	timeZoneOffset,
} from "../datetime";
import type { Day, Instant } from "../datetime";
import { checkInstant, MAX_INSTANT, wallToInstant } from "../datetime/zone";
import {
	type ChangedSearch,
	type Found,
	idToString,
	searchChanged,
	searchRange,
} from "./changes";
import { invalidSeries, MS_PER_DAY, type Search, searchSeries } from "./search";
import {
	type Convert,
	readRule,
	ruleOrThrow,
	ruleOrUndefined,
	writeRule,
} from "./text";
import type {
	RecurrenceDateInZone,
	RecurrenceRange,
	RecurrenceRule,
	RecurrenceSeriesInZone,
} from "./types";

/**
 * RRULE text and dates for a series with a time zone. These are the only functions in this folder
 * that use the time zone data.
 *
 * In RRULE text the only difference is UNTIL: the text has it in UTC, and the rule has the local
 * time in the zone. The zone is checked even when there's no UNTIL to convert, so an unknown one
 * always fails.
 */

const convert = (from: string, to: string): Convert => {
	const a = timeZoneId(from);
	const b = timeZoneId(to);
	return (dt) => localDateTimeFromInstant(localDateTimeToInstant(dt, a), b);
};

/**
 * Read RRULE text for a series that starts at a time in `zone`. The same as
 * {@link recurrenceRuleParse}, except that UNTIL can also be in UTC, as RFC 5545 wants it for such
 * a series: `until` is then the local time in the zone.
 *
 * Returns undefined if the text isn't a valid rule. Throws a RangeError for an unknown zone.
 *
 * When the clocks go back, an hour happens twice, and `until` can't say which one it means. An
 * UNTIL in the second one is read as the same time on the clock, so a date later in that hour is
 * after it.
 *
 * @public
 */
export const recurrenceRuleParseInZone = (
	text: string,
	zone: string,
): RecurrenceRule | undefined =>
	ruleOrUndefined(readRule(text, convert("UTC", zone)));

/**
 * Like {@link recurrenceRuleParseInZone}, but throws a RangeError if the text isn't a valid rule,
 * which says which part is wrong and why.
 *
 * @public
 */
export const recurrenceRuleFromStringInZone = (
	text: string,
	zone: string,
): RecurrenceRule => ruleOrThrow(readRule(text, convert("UTC", zone)));

/**
 * Write RRULE text for a series that starts at a time in `zone`. The same as
 * {@link recurrenceRuleToString}, except that an `until` with a time is written in UTC, as RFC 5545
 * wants it for such a series. An `until` that is a day has no zone and is written as a date.
 *
 * When the clocks change over the `until`, it's converted like `localDateTimeToInstant`
 * does: a time that happens twice is the first one, and a skipped time moves forward by the
 * length of the gap.
 *
 * @public
 */
export const recurrenceRuleToStringInZone = (
	rule: RecurrenceRule,
	zone: string,
): string => writeRule(rule, convert(zone, "UTC"));

/**
 * A series is worked out on the wall clock (search.ts), and its dates are then turned into
 * instants. When the clocks change, those can be in another order: 2:30 is skipped and becomes
 * 3:30, which is after 3:00.
 *
 * So these give the wall clock times that may be on either side of an instant: any time before
 * the first is before the instant, and any time from the second on isn't. They're the same unless
 * the clocks changed in the day before it. (No zone has skipped or repeated more than a day.)
 */
const wallsAround = (zone: string, instant: Instant): [number, number] => {
	const offsetAt = (t: number) =>
		timeZoneOffset(zone, Math.max(-MAX_INSTANT, Math.min(t, MAX_INSTANT)));
	const now = offsetAt(instant);
	const earlier = offsetAt(instant - MS_PER_DAY);
	return [instant + Math.min(now, earlier), instant + Math.max(now, earlier)];
};

/** Like the other functions that take an instant, a fraction of a millisecond is left off. */
const pointOf = (instant: Instant): Instant => {
	checkInstant(instant);
	return Math.floor(instant);
};

/** Looks for the dates of a series, by instant. */
const searchInZone = (series: RecurrenceSeriesInZone): ChangedSearch => {
	const search = searchSeries(series);
	const zone = timeZoneId(series.zone);
	if (!series.start.time) {
		throw invalidSeries(
			"the start is a day, which is the same in every zone, so use the function whose name doesn't end in InZone",
		);
	}
	const toInstant = (wall: number) => wallToInstant(wall, zone, "compatible");

	const between = (from: Instant, before: Instant): Found[] =>
		search
			.between(wallsAround(zone, from)[0], wallsAround(zone, before)[1])
			.map((id): Found => ({ id, at: toInstant(id) }))
			.filter((d) => d.at >= from && d.at < before)
			// Two dates can be at the same instant: 2:00 is skipped and becomes 3:00. Only one is
			// kept, the one that is at 3:00 anyway, which is the later one on the clock.
			.sort((a, b) => a.at - b.at || b.id - a.id)
			.filter((d, i, all) => !i || d.at !== all[i - 1].at);

	const rule: Search<Found> = {
		between,

		next: (after) => {
			// This one is later for sure. One that a clock change moved can still be sooner.
			const wall = search.next(wallsAround(zone, after)[1]);
			const to = wall === undefined ? after + MS_PER_DAY : toInstant(wall);
			return between(after + 1, to + 1)[0];
		},

		previous: (before) => {
			const wall = search.previous(wallsAround(zone, before)[0]);
			const from = wall === undefined ? before - MS_PER_DAY : toInstant(wall);
			return between(from, before).pop();
		},
	};
	// Those two dates are one before any change. Otherwise, removing the date at 3:00 would leave
	// the other one there.
	return searchChanged(series, rule, toInstant);
};

const dateOf = (
	{ zone }: RecurrenceSeriesInZone,
	{ id, at }: Found,
): RecurrenceDateInZone => ({
	id: idToString(id, false),
	start: localDateTimeFromInstant(at, zone),
	instant: at,
});

/**
 * The first date of a series after an instant, such as `Date.now()`, or undefined if there are no
 * more. A date exactly at `after` isn't it, so passing the last result's `instant` back in gives
 * the one after that.
 *
 * The series is worked out on the clocks in the zone, like {@link recurrenceNext} does without
 * one, so every day at 9:00 stays at 9:00 and every 12 hours from 8:00 stays at 8:00 and 20:00.
 * When the clocks change:
 *
 * - A time that is skipped moves forward by the length of the gap: 2:30 becomes 3:30.
 * - A time that happens twice is the first one.
 * - Two dates of the rule that are then at the same time come out once, and a `count` counts both.
 *   An hourly rule has nothing at 2:00 when that's skipped, only its date at 3:00.
 *
 * `start` is what the clocks show, and `id` has the time from before a clock change moved it: 2:30
 * for the date at 3:30. Show `start`, and use `id` to remove or move the date, or to keep something
 * with it.
 *
 * Dates that were added, removed or moved are taken into account like in {@link recurrenceNext}.
 * So when one was moved onto another, this gives only the first by id, and
 * {@link recurrenceBetweenInZone} gives both.
 *
 * Throws a RangeError for an unknown zone, and for a series that starts on a day: that's the same
 * day in every zone, so use {@link recurrenceNext}, with `dayToday` for today.
 *
 * @public
 */
export const recurrenceNextInZone = (
	series: RecurrenceSeriesInZone,
	after: Instant,
): RecurrenceDateInZone | undefined => {
	const d = searchInZone(series).next(pointOf(after));
	return d && dateOf(series, d);
};

/**
 * The last date of a series before an instant, or undefined if there is none. A date exactly at
 * `before` isn't it. Of two at the same time, it gives only the last by id. Otherwise it's like
 * {@link recurrenceNextInZone}.
 *
 * @public
 */
export const recurrencePreviousInZone = (
	series: RecurrenceSeriesInZone,
	before: Instant,
): RecurrenceDateInZone | undefined => {
	const d = searchInZone(series).previous(pointOf(before));
	return d && dateOf(series, d);
};

/**
 * The dates of a series from `range.from`, included, up to `range.before`, which isn't, or as many
 * as `range.count`, in order. Each end is an instant, such as `Date.now()`, or a {@link Day}, which
 * is when that day starts in the series' zone. So December there is
 * `{ from: day(2026, 12, 1), before: day(2027, 1, 1) }`. Otherwise it's like
 * {@link recurrenceNextInZone}, and {@link recurrenceBetween} about long ranges.
 *
 * @public
 */
export const recurrenceBetweenInZone = (
	series: RecurrenceSeriesInZone,
	range: RecurrenceRange<Day | Instant>,
): RecurrenceDateInZone[] =>
	searchRange(searchInZone(series), range, (_, v) =>
		isDay(v) ? dayStartInstant(v, series.zone) : pointOf(v),
	).map((d) => dateOf(series, d));
