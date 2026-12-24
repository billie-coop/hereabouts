/**
 * Everything `@billie-coop/hereabouts/recurrence` exports, for the docs. `api.test.ts` compares it
 * with the library's API report, so a new or changed export fails until it's here too.
 */

export interface ApiFunction {
	name: string;
	/** What follows the name in TypeScript, without `<T extends …>` and `<S extends …>`. */
	signature: string;
	about: string;
}

export interface ApiType {
	name: string;
	about: string;
	/** What it is, for a type that has no fields. */
	is?: string;
	/** The type whose fields it has too. */
	and?: string;
	/** Name (with `?` when it can be left out), type, and what it's for. */
	fields?: [name: string, type: string, about: string][];
}

export const FUNCTIONS: [group: string, functions: ApiFunction[]][] = [
	[
		"Write a series, and check it",
		[
			{
				name: "recurrenceSeries",
				signature: "(series: RecurrenceSeries<T>): RecurrenceSeries<T>",
				about:
					"Gives the same object back, or throws an error that says what’s wrong.",
			},
			{
				name: "recurrenceSeries",
				signature: "(series: RecurrenceSeriesInZone): RecurrenceSeriesInZone",
				about:
					"The same, with a time zone. It doesn’t look up the zone’s name.",
			},
			{
				name: "isRecurrenceSeries",
				signature:
					"(v: unknown): v is RecurrenceSeries | RecurrenceSeriesInZone",
				about: "True for a valid series, such as one from stored JSON.",
			},
		],
	],
	[
		"Find dates",
		[
			{
				name: "recurrenceNext",
				signature:
					"(series: RecurrenceSeries<T>, after: T): RecurrenceDate<T> | undefined",
				about: "The first date after a day or time.",
			},
			{
				name: "recurrencePrevious",
				signature:
					"(series: RecurrenceSeries<T>, before: T): RecurrenceDate<T> | undefined",
				about: "The last date before a day or time.",
			},
			{
				name: "recurrenceBetween",
				signature:
					"(series: RecurrenceSeries<T>, range: RecurrenceRange<T>): RecurrenceDate<T>[]",
				about: "The dates in a month, or the next five.",
			},
		],
	],
	[
		"Find dates in a time zone",
		[
			{
				name: "recurrenceNextInZone",
				signature:
					"(series: RecurrenceSeriesInZone, after: Instant): RecurrenceDateInZone | undefined",
				about: "The first date after an instant, such as Date.now().",
			},
			{
				name: "recurrencePreviousInZone",
				signature:
					"(series: RecurrenceSeriesInZone, before: Instant): RecurrenceDateInZone | undefined",
				about: "The last date before an instant.",
			},
			{
				name: "recurrenceBetweenInZone",
				signature:
					"(series: RecurrenceSeriesInZone, range: RecurrenceRange<Day | Instant>): RecurrenceDateInZone[]",
				about: "The dates between two days there, or the next five.",
			},
		],
	],
	[
		"Change one date",
		[
			{
				name: "recurrenceRemove",
				signature: "(series: S, id: string): S",
				about: "Cancels a date.",
			},
			{
				name: "recurrenceMove",
				signature: '(series: S, id: string, to: S["start"]): S',
				about: "Moves a date to another day or time. It keeps its id.",
			},
			{
				name: "recurrenceAdd",
				signature: '(series: S, date: S["start"]): S',
				about: "Adds an extra date.",
			},
			{
				name: "recurrenceRestore",
				signature: "(series: S, id: string): S",
				about: "Puts a cancelled or moved date back.",
			},
		],
	],
	[
		"Check only a rule",
		[
			{
				name: "recurrenceRule",
				signature: "(rule: RecurrenceRule): RecurrenceRule",
				about:
					"Gives the rule back, or throws an error that says what’s wrong.",
			},
			{
				name: "isRecurrenceRule",
				signature: "(v: unknown): v is RecurrenceRule",
				about: "True for a valid rule, such as one from stored JSON.",
			},
		],
	],
	[
		"Read and write RRULE text",
		[
			{
				name: "recurrenceRuleFromString",
				signature: "(text: string): RecurrenceRule",
				about: "Reads text, or throws an error that says what’s wrong.",
			},
			{
				name: "recurrenceRuleParse",
				signature: "(text: string): RecurrenceRule | undefined",
				about: "Reads text, or gives undefined when it isn’t a valid rule.",
			},
			{
				name: "recurrenceRuleToString",
				signature: "(rule: RecurrenceRule): string",
				about: "Writes a rule as text.",
			},
		],
	],
	[
		"The same, when the series has a time zone",
		[
			{
				name: "recurrenceRuleFromStringInZone",
				signature: "(text: string, zone: string): RecurrenceRule",
				about: "Turns an end in UTC into the time in the zone.",
			},
			{
				name: "recurrenceRuleParseInZone",
				signature: "(text: string, zone: string): RecurrenceRule | undefined",
				about: "The same, with undefined instead of an error.",
			},
			{
				name: "recurrenceRuleToStringInZone",
				signature: "(rule: RecurrenceRule, zone: string): string",
				about: "Writes the end in UTC.",
			},
		],
	],
];

export const TYPES: [group: string, types: ApiType[]][] = [
	[
		"What you store",
		[
			{
				name: "RecurrenceSeries<T>",
				about: "Something that repeats, without a time zone.",
				and: "RecurrenceChanges<T>",
				fields: [
					["start", "T", "The first date."],
					["rule", "RecurrenceRule", "How it repeats."],
					["zone?", "undefined", "With a zone, use RecurrenceSeriesInZone."],
				],
			},
			{
				name: "RecurrenceSeriesInZone",
				about: "Something that repeats at a time in a time zone.",
				and: "RecurrenceChanges<LocalDateTime>",
				fields: [
					["start", "LocalDateTime", "The first date, on the clocks there."],
					["rule", "RecurrenceRule", "How it repeats."],
					["zone", "string", "Such as 'America/New_York'."],
				],
			},
			{
				name: "RecurrenceChanges<T>",
				about: "Single dates changed by hand. Part of both kinds of series.",
				fields: [
					["removed?", "string[]", "The ids of cancelled dates."],
					["moved?", "{ [id: string]: T }", "Where dates went, by id."],
					["added?", "T[]", "Extra dates."],
				],
			},
			{
				name: "RecurrenceRule",
				about: "How it repeats. Only the frequency is needed.",
				fields: [
					[
						"frequency",
						"RecurrenceFrequency",
						"'weekly', 'monthly' and so on.",
					],
					["interval?", "number", "2 is every other week, month and so on."],
					["byDay?", "RecurrenceDay[]", "Days of the week."],
					["byMonthDay?", "number[]", "1 to 31. -1 is the last day."],
					["byMonth?", "string[]", "'1' is January. They’re text."],
					["count?", "number", "How many dates, with the first."],
					["until?", "Day | LocalDateTime", "The last day or time it can be."],
					[
						"skip?",
						"RecurrenceSkip",
						"What to do in a month with no 31st. Leaves it out by default.",
					],
					[
						"bySetPosition?",
						"number[]",
						"Which of the matches in each period: 1 is the first, -1 the last.",
					],
					["byWeekNo?", "number[]", "Weeks of the year, 1 to 53."],
					["byYearDay?", "number[]", "Days of the year, 1 to 366."],
					["byHour?", "number[]", "0 to 23."],
					["byMinute?", "number[]", "0 to 59."],
					["bySecond?", "number[]", "0 to 60, for a leap second."],
					["firstDayOfWeek?", "RecurrenceWeekday", "Monday by default."],
					["rscale?", "string", "The calendar. 'gregorian' by default."],
				],
			},
		],
	],
	[
		"What you get",
		[
			{
				name: "RecurrenceDate<T>",
				about: "One of the dates.",
				fields: [
					["id", "string", "Its name. It stays the same when the date moves."],
					["start", "T", "When it is. Show this one."],
				],
			},
			{
				name: "RecurrenceDateInZone",
				about: "One of the dates, in a time zone.",
				and: "RecurrenceDate<LocalDateTime>",
				fields: [["instant", "Instant", "The moment it starts."]],
			},
		],
	],
	[
		"The small ones",
		[
			{
				name: "RecurrenceRange<T>",
				about:
					"Where to look for dates: from one point up to another, which isn’t included, or for a number of dates.",
				is: "{ from: T; before: T } | { from: T; count: number }",
			},
			{
				name: "RecurrenceDay",
				about: "A day of the week in a rule.",
				fields: [
					["day", "RecurrenceWeekday", "'tu' is every Tuesday."],
					["nthOfPeriod?", "number", "2 is the second, -1 the last."],
				],
			},
			{
				name: "RecurrenceFrequency",
				about: "How often.",
				is: '"yearly" | "monthly" | "weekly" | "daily" | "hourly" | "minutely" | "secondly"',
			},
			{
				name: "RecurrenceWeekday",
				about: "A day of the week.",
				is: '"mo" | "tu" | "we" | "th" | "fr" | "sa" | "su"',
			},
			{
				name: "RecurrenceSkip",
				about:
					"Leave out a date that doesn’t exist, or use the day before or after.",
				is: '"omit" | "backward" | "forward"',
			},
		],
	],
	[
		"From /datetime",
		[
			{
				name: "Day",
				about: "A date, with no time.",
				fields: [
					["year", "number", ""],
					["month", "number", "1 is January."],
					["day", "number", ""],
				],
			},
			{
				name: "LocalDateTime",
				about: "A date and a time, with no time zone.",
				fields: [
					["day", "Day", ""],
					["time", "TimeOfDay", "Hour, minute, second and millis."],
				],
			},
			{
				name: "Instant",
				about: "A moment, in milliseconds, like Date.now().",
				is: "number",
			},
		],
	],
];
