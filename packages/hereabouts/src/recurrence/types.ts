import type { Day, LocalDateTime } from "../datetime";

/**
 * How often a rule repeats: the period that `interval` counts.
 *
 * @public
 */
export type RecurrenceFrequency =
	| "yearly"
	| "monthly"
	| "weekly"
	| "daily"
	| "hourly"
	| "minutely"
	| "secondly";

/**
 * A day of the week in a rule: its first two letters in English.
 *
 * @public
 */
export type RecurrenceWeekday = "mo" | "tu" | "we" | "th" | "fr" | "sa" | "su";

/**
 * What a yearly or monthly rule does with a date that doesn't exist, such as 31 April.
 *
 * - `omit` (default): leave it out.
 * - `backward`: move it to the last day before it that exists, 30 April.
 * - `forward`: move it to the first day after it that exists, 1 May.
 *
 * @public
 */
export type RecurrenceSkip = "omit" | "backward" | "forward";

/**
 * A weekday in a rule's `byDay`. Without `nthOfPeriod` it's every one of them. With it, it's one
 * of them, counted from the start of the month or year (2 is the second) or from the end when
 * negative (-1 is the last).
 *
 * @public
 */
export interface RecurrenceDay {
	readonly day: RecurrenceWeekday;
	readonly nthOfPeriod?: number;
}

/**
 * How something repeats: every week on Tuesday, or on the last Friday of each month. It says
 * nothing about when the series starts, and it has no time zone: those belong to the series.
 *
 * It's plain data, so it can be written as an object and stored as JSON. {@link recurrenceRule}
 * checks one.
 *
 * The fields and values are those of a JSCalendar `RecurrenceRule` (RFC 8984 and the draft that
 * replaces it), which are the parts of an iCalendar RRULE (RFC 5545 and RFC 7529) with longer
 * names. The one difference is `until`, which is a {@link Day} or a {@link LocalDateTime} here
 * and text in JSCalendar.
 *
 * @public
 */
export interface RecurrenceRule {
	/** RRULE's FREQ. */
	readonly frequency: RecurrenceFrequency;
	/** 2 is every other period. Default 1. RRULE's INTERVAL. */
	readonly interval?: number;
	/**
	 * The calendar the rule counts in, by its CLDR name in lower case. Default 'gregorian'. A rule
	 * can name any calendar, so that none is lost when it's stored. RRULE's RSCALE.
	 */
	readonly rscale?: string;
	/** What to do with dates that don't exist. Default 'omit'. RRULE's SKIP. */
	readonly skip?: RecurrenceSkip;
	/** The day weeks start on. Default 'mo'. RRULE's WKST. */
	readonly firstDayOfWeek?: RecurrenceWeekday;
	/** Days of the week. RRULE's BYDAY. */
	readonly byDay?: readonly RecurrenceDay[];
	/** Days of the month, 1 to 31, or -1 (the last) to -31. RRULE's BYMONTHDAY. */
	readonly byMonthDay?: readonly number[];
	/**
	 * Months, as text: '1' is January. Calendars with leap months add an L: '5L' is the leap month
	 * after the fifth. RRULE's BYMONTH.
	 */
	readonly byMonth?: readonly string[];
	/** Days of the year, 1 to 366, or -1 (the last) to -366. RRULE's BYYEARDAY. */
	readonly byYearDay?: readonly number[];
	/** ISO 8601 weeks of the year, 1 to 53, or -1 (the last) to -53. RRULE's BYWEEKNO. */
	readonly byWeekNo?: readonly number[];
	/** Hours, 0 to 23. RRULE's BYHOUR. */
	readonly byHour?: readonly number[];
	/** Minutes, 0 to 59. RRULE's BYMINUTE. */
	readonly byMinute?: readonly number[];
	/** Seconds, 0 to 60 (a leap second). RRULE's BYSECOND. */
	readonly bySecond?: readonly number[];
	/**
	 * Which of the dates the other fields pick in each period to keep: 1 is the first, -1 the last.
	 * RRULE's BYSETPOS.
	 */
	readonly bySetPosition?: readonly number[];
	/** How many dates there are, the start included. Not together with `until`. RRULE's COUNT. */
	readonly count?: number;
	/**
	 * The last day or date-time a date can be on. It's the same kind of value as the start of the
	 * series: a {@link Day} when that's a day, a {@link LocalDateTime} in whole seconds when it has a
	 * time. In a series with a time zone it's the local time there. Not together with `count`.
	 * RRULE's UNTIL.
	 */
	readonly until?: Day | LocalDateTime;
}
