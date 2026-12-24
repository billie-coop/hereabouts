import {
	dayAdd,
	dayCompare,
	dayParse,
	dayToString,
	intOf,
	invalid,
	isDay,
} from "./day";
import {
	isTimeOfDay,
	timeOfDayCompare,
	timeOfDayFromMillis,
	timeOfDayParse,
	timeOfDayToMillis,
	timeOfDayToString,
} from "./time-of-day";
import type {
	Day,
	LocalDateTime,
	LocalDateTimeDuration,
	TimeOfDay,
} from "./types";

/**
 * A day and a time of day together, still without a zone. Nothing here uses the time zone data:
 * the functions that convert to and from an instant are in `zone.ts`.
 */

const MS_PER_DAY = 86400000;

/**
 * True if the value is a valid {@link LocalDateTime}: an object with a valid `day` and `time`.
 *
 * @public
 */
export const isLocalDateTime = (v: unknown): v is LocalDateTime => {
	const dt = v as LocalDateTime;
	return (
		typeof dt === "object" &&
		dt !== null &&
		isDay(dt.day) &&
		isTimeOfDay(dt.time)
	);
};

/**
 * Throws a RangeError unless `dt` is a valid local date-time. Every function that takes one
 * checks it, like the functions for days and times of day.
 *
 * @internal
 */
export const checkLocalDateTime = (dt: LocalDateTime): void => {
	if (!isLocalDateTime(dt)) {
		throw invalid("local date-time", dt);
	}
};

/**
 * Create a local date-time from a day and a time of day. Throws a RangeError if either isn't
 * valid.
 *
 * @public
 */
export const localDateTime = (day: Day, time: TimeOfDay): LocalDateTime => {
	const dt = { day, time };
	checkLocalDateTime(dt);
	return dt;
};

const LOCAL_RE = /^([^Tt ]+)[Tt ]([^Tt ]+)$/;

/**
 * Parse an ISO 8601 date and time without a UTC offset, `YYYY-MM-DDTHH:MM` with optional seconds
 * and fraction (up to 9 digits, truncated to milliseconds). A space may stand in for the `T`, as
 * in a database `timestamp` column. The day is read by {@link dayParse} and the time by
 * {@link timeOfDayParse}.
 *
 * Returns undefined if the text isn't in that form, or names a day or time that doesn't exist.
 * Text with an offset or `Z` is an instant, so it isn't accepted here: use `instantParse`.
 *
 * @public
 */
export const localDateTimeParse = (s: string): LocalDateTime | undefined => {
	const m = typeof s === "string" ? LOCAL_RE.exec(s) : null;
	if (!m) {
		return undefined;
	}
	const day = dayParse(m[1]);
	const time = timeOfDayParse(m[2]);
	return day && time ? { day, time } : undefined;
};

/**
 * Like {@link localDateTimeParse}, but throws a RangeError if the text isn't a valid local
 * date-time.
 *
 * @public
 */
export const localDateTimeFromString = (s: string): LocalDateTime => {
	const dt = localDateTimeParse(s);
	if (!dt) {
		throw invalid("local date-time", s);
	}
	return dt;
};

/**
 * Format as ISO 8601, always with seconds, and with milliseconds only if there are any:
 * `2026-12-15T09:00:00` or `2026-12-15T09:00:00.250`. ({@link timeOfDayToString} is shorter: it
 * leaves out seconds that are zero, `09:00`.)
 *
 * Each local date-time has exactly one text, so it can be stored and used as a key. For years
 * 0000-9999, sorting the text sorts the date-times, and text without milliseconds is also a
 * JSCalendar (RFC 8984) `LocalDateTime`.
 *
 * @public
 */
export const localDateTimeToString = (dt: LocalDateTime): string => {
	checkLocalDateTime(dt);
	const { second, millis } = dt.time;
	const seconds = second || millis ? "" : ":00";
	return `${dayToString(dt.day)}T${timeOfDayToString(dt.time)}${seconds}`;
};

/**
 * Compare two local date-times: -1 if `a` is before `b`, 0 if they are the same, 1 if after.
 * Works as a sort comparator.
 *
 * This compares what the clocks show. Two local date-times in different zones can be the other
 * way round as instants.
 *
 * @public
 */
export const localDateTimeCompare = (
	a: LocalDateTime,
	b: LocalDateTime,
): number => {
	checkLocalDateTime(a);
	checkLocalDateTime(b);
	return dayCompare(a.day, b.day) || timeOfDayCompare(a.time, b.time);
};

/**
 * Add a duration. Years, months, weeks and days are added to the day as {@link dayAdd} does, with
 * the day of month clamped to the end of a shorter month. Hours and smaller are then added to the
 * time, moving to another day when they pass midnight: 2026-01-31T23:00 plus 1 month and 2 hours
 * is 2026-03-01T01:00. Every field must be an integer; negative ones go back.
 *
 * This is arithmetic on the wall clock, where every day has 24 hours. For time that passes in a
 * zone, across a clock change, add milliseconds to an instant instead.
 *
 * @public
 */
export const localDateTimeAdd = (
	dt: LocalDateTime,
	duration: LocalDateTimeDuration,
): LocalDateTime => {
	checkLocalDateTime(dt);
	let days = intOf(duration.days, "days");
	let ms = 0;
	// Whole days are taken out of each amount first, so a large one stays exact.
	const add = (n: number, unit: number) => {
		const rest = n % (MS_PER_DAY / unit);
		days += (n - rest) / (MS_PER_DAY / unit);
		ms += rest * unit;
	};
	add(intOf(duration.hours, "hours"), 3600000);
	add(intOf(duration.minutes, "minutes"), 60000);
	add(intOf(duration.seconds, "seconds"), 1000);
	add(intOf(duration.millis, "millis"), 1);
	ms += timeOfDayToMillis(dt.time);
	const carry = Math.floor(ms / MS_PER_DAY);
	return {
		day: dayAdd(dt.day, {
			years: duration.years,
			months: duration.months,
			weeks: duration.weeks,
			days: days + carry,
		}),
		time: timeOfDayFromMillis(ms - carry * MS_PER_DAY),
	};
};
