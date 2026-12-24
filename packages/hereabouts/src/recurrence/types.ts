import type { Day, Instant, LocalDateTime } from "../datetime";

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
 * nothing about when the series starts, and it has no time zone: those belong to the
 * {@link RecurrenceSeries}.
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

/**
 * Something that repeats: its first date, and the rule for the others. An object with more in it,
 * such as an app's own booking, works too.
 *
 * `start` is a {@link Day} for whole days, such as a due date or a birthday, and a
 * {@link LocalDateTime} in whole seconds for something at a time. It's always the first date, and
 * a `count` includes it, even when it doesn't fit the rule.
 *
 * What the rule leaves out comes from the start: a monthly rule with no days is on the start's day
 * of the month, at its time. A yearly rule with days of the month but no month is in the start's
 * month. (RFC 8984 and RFC 5545 agree on that; rrule.js uses every month.)
 *
 * @public
 */
export interface RecurrenceSeries<
	T extends Day | LocalDateTime = Day | LocalDateTime,
> {
	readonly start: T;
	readonly rule: RecurrenceRule;
	/** A series with a zone is a {@link RecurrenceSeriesInZone}, which has its own functions. */
	readonly zone?: undefined;
}

/**
 * A {@link RecurrenceSeries} at a time in a time zone: every Tuesday at 9:00 in Vancouver. The
 * time on the clock stays the same when the clocks change.
 *
 * @public
 */
export interface RecurrenceSeriesInZone {
	readonly start: LocalDateTime;
	readonly rule: RecurrenceRule;
	/** An IANA id, such as 'America/Vancouver'. */
	readonly zone: string;
}

/**
 * One of the dates of a series. `start` is the same kind of value as the start of the series.
 *
 * @public
 */
export interface RecurrenceDate<
	T extends Day | LocalDateTime = Day | LocalDateTime,
> {
	readonly start: T;
}

/**
 * One of the dates of a series with a time zone: `start` is what the clocks there show, and
 * `instant` is the moment.
 *
 * @public
 */
export interface RecurrenceDateInZone extends RecurrenceDate<LocalDateTime> {
	readonly instant: Instant;
}

/**
 * Where to look for dates: from `from`, included, up to `before`, which isn't. So one week's
 * `before` is the next week's `from`, and no date is in both.
 *
 * @public
 */
export interface RecurrenceRange<T extends Day | LocalDateTime | Instant> {
	readonly from: T;
	readonly before: T;
}
