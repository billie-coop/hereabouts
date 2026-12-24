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
 * What was changed by hand in a {@link RecurrenceSeries}: one date is cancelled, another moves to
 * the next day, and there's an extra one. It's plain data, like the rule.
 *
 * `removed` and `moved` name a date by its {@link RecurrenceDate} `id`. An id that isn't one of the
 * series does nothing, so ones that are left over after the rule changes are harmless. It has to
 * be written exactly as it was given, though: anything else is an error. An id in `removed` is out,
 * whatever else is said about it.
 *
 * {@link recurrenceRemove}, {@link recurrenceMove}, {@link recurrenceAdd} and
 * {@link recurrenceRestore} make these changes.
 *
 * @public
 */
export interface RecurrenceChanges<
	T extends Day | LocalDateTime = Day | LocalDateTime,
> {
	/**
	 * Extra dates, the same kind of value as the start. They can be anywhere, also before the start
	 * or after the rule's `until`, and a `count` doesn't include them. The id is the date itself, so
	 * one that the series already has is still one date.
	 */
	readonly added?: readonly T[];
	/** The ids of dates that are cancelled. A `count` still includes them, as RFC 5545 says. */
	readonly removed?: readonly string[];
	/**
	 * Where dates were moved to, by id. That can be anywhere, also onto another date: both are then
	 * there, each with its own id. An added date can be moved too.
	 */
	readonly moved?: { readonly [id: string]: T };
}

/**
 * Something that repeats: its first date, and the rule for the others. An object with more in it,
 * such as an app's own booking, works too.
 *
 * `start` is a {@link Day} for whole days, such as a due date or a birthday, and a
 * {@link LocalDateTime} in whole seconds for something at a time. It's always the first date the
 * rule gives, and a `count` includes it, even when it doesn't fit the rule. To cancel or move that
 * date, use `removed` or `moved` like for any other: the rule keeps counting from `start`.
 *
 * What the rule leaves out comes from the start: a monthly rule with no days is on the start's day
 * of the month, at its time. A yearly rule with days of the month but no month is in the start's
 * month. (RFC 8984 and RFC 5545 agree on that; rrule.js uses every month.)
 *
 * @public
 */
export interface RecurrenceSeries<
	T extends Day | LocalDateTime = Day | LocalDateTime,
> extends RecurrenceChanges<T> {
	readonly start: T;
	readonly rule: RecurrenceRule;
	/** A series with a zone is a {@link RecurrenceSeriesInZone}, which has its own functions. */
	readonly zone?: undefined;
}

/**
 * A {@link RecurrenceSeries} at a time in a time zone: every Tuesday at 9:00 in Vancouver. The
 * time on the clock stays the same when the clocks change. Added and moved dates are local times
 * in the zone too.
 *
 * @public
 */
export interface RecurrenceSeriesInZone extends RecurrenceChanges<LocalDateTime> {
	readonly start: LocalDateTime;
	readonly rule: RecurrenceRule;
	/** An IANA id, such as 'America/Vancouver'. */
	readonly zone: string;
}

/**
 * One of the dates of a series. `start` is when it is, the same kind of value as the start of the
 * series.
 *
 * `id` names this one date, to keep something with it: a booking, a note or a payment. It's the
 * date the rule gave, before any move, as text: `2026-12-15T09:00:00`, or `2026-12-15` when the
 * start is a {@link Day}. It stays the same when the date is moved, when others are added or
 * removed, and when the clocks change: a daily 2:30 that is skipped and becomes 3:30 still has
 * 2:30 in its id. Each date has one text, and sorting the ids sorts them by date.
 *
 * The ids come from the start and the rule. Changing those can change every id, and changing the
 * time of the series always does, because the time is in it. To keep the ids of past dates, end
 * the series with `until` and start another one.
 *
 * @public
 */
export interface RecurrenceDate<
	T extends Day | LocalDateTime = Day | LocalDateTime,
> {
	readonly id: string;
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
 * Where to look for dates: from `from`, included, up to `before`, which isn't, or as many as
 * `count`. With `before`, one week's is the next week's `from`, and no date is in both.
 *
 * A `count` is of the dates there are, after the changes: a removed one isn't counted, and an added
 * one is. There are fewer when the series ends first.
 *
 * @public
 */
export type RecurrenceRange<T extends Day | LocalDateTime | Instant> =
	| { readonly from: T; readonly before: T; readonly count?: undefined }
	| { readonly from: T; readonly count: number; readonly before?: undefined };
