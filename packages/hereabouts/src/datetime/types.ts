/**
 * A calendar day in the proleptic Gregorian calendar, such as 31 January 2026. It has no time
 * and no time zone: a due date or a birthday. `month` is 1-12 and `day` is 1-31.
 *
 * Create one with {@link day} or {@link dayParse}; values are never changed after creation.
 *
 * @public
 */
export interface Day {
	readonly year: number;
	readonly month: number;
	readonly day: number;
}

/**
 * A wall clock time, such as 06:30. It has no day and no time zone: the time an alarm rings
 * or a reminder is sent, whatever zone it is resolved in.
 *
 * Create one with {@link timeOfDay} or {@link timeOfDayParse}; values are never changed after
 * creation.
 *
 * @public
 */
export interface TimeOfDay {
	readonly hour: number;
	readonly minute: number;
	readonly second: number;
	readonly millis: number;
}

/**
 * A calendar day and a wall clock time, with no time zone: 9:00 on 15 December 2026, wherever
 * it is read. An event's start, or a reminder that rings at 9:00 local time.
 *
 * Its parts are a {@link Day} and a {@link TimeOfDay}, so the functions for those work on
 * `dt.day` and `dt.time`. It isn't an {@link Instant} until a zone is chosen: see
 * {@link localDateTimeToInstant}.
 *
 * Create one with {@link localDateTime} or {@link localDateTimeParse}; values are never changed
 * after creation.
 *
 * @public
 */
export interface LocalDateTime {
	readonly day: Day;
	readonly time: TimeOfDay;
}

/**
 * A week of a year, such as week 53 of 2026. `year` is the year the week is counted in, which
 * can differ from the calendar year of its days: 1 January 2027 is in week 53 of 2026.
 *
 * What a week number means depends on the first day of the week and the minimum days in week
 * one, so keep them with a week you store. See {@link dayWeekOfYear}.
 *
 * @public
 */
export interface WeekOfYear {
	readonly year: number;
	readonly week: number;
}

/**
 * A single moment, the same everywhere: milliseconds since 1970-01-01T00:00:00Z, as returned
 * by `Date.now()`. Durations between instants are plain milliseconds.
 *
 * @public
 */
export type Instant = number;

/**
 * A calendar duration, added to or subtracted from a {@link Day}. Years and months are applied
 * first (the day of month is clamped to the end of a shorter month), then weeks and days.
 *
 * @public
 */
export interface DayDuration {
	years?: number;
	months?: number;
	weeks?: number;
	days?: number;
}

/**
 * A duration added to a {@link LocalDateTime}: a {@link DayDuration} and an amount of time on
 * the wall clock.
 *
 * @public
 */
export interface LocalDateTimeDuration extends DayDuration {
	hours?: number;
	minutes?: number;
	seconds?: number;
	millis?: number;
}

/**
 * Units for {@link dayUntil}.
 *
 * @public
 */
export type DayUnit = "days" | "weeks" | "months" | "years";

/**
 * How to turn a wall clock time into an instant when the clocks change on that day.
 *
 * - `compatible` (default): a skipped time moves forward by the length of the gap (02:30 on a
 *   spring-forward day becomes 03:30); a repeated time takes the first occurrence.
 * - `earlier`: the earlier of the two possible instants.
 * - `later`: the later of the two possible instants.
 * - `reject`: throw a RangeError if the time is skipped or repeated.
 *
 * The names and behaviour match the `disambiguation` option of the JavaScript Temporal API.
 *
 * @public
 */
export type Disambiguation = "compatible" | "earlier" | "later" | "reject";
