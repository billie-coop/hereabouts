import { isDay, isLocalDateTime } from "../datetime";
import type { RecurrenceRule } from "./types";

/**
 * Checking a rule. The limits and the combinations that aren't allowed are RFC 5545's (section
 * 3.3.10, with errata 1913 and 3779). JSCalendar has the same fields and says they mean the same.
 *
 * Whether a rule ever has a date isn't checked here: the sixth Monday of a month is a valid rule.
 */

/**
 * What is wrong with a rule: the field, and the rest of the sentence. The field is apart so that
 * an error about RRULE text can use its name there.
 */
export type Problem = readonly [field: string, why: string];

const FREQUENCIES = [
	"yearly",
	"monthly",
	"weekly",
	"daily",
	"hourly",
	"minutely",
	"secondly",
];

export const WEEKDAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];

const SKIPS = ["omit", "backward", "forward"];

const MAX_INT = 9007199254740991;

/**
 * The lists of numbers: the smallest and largest value, the largest in a calendar other than the
 * Gregorian one, and whether they can count from the end. We don't know the other calendars'
 * limits, so those are what fits in RRULE text.
 */
const NUMBER_LISTS: readonly [string, number, number, number, boolean][] = [
	["byMonthDay", 1, 31, 99, true],
	["byYearDay", 1, 366, 999, true],
	["byWeekNo", 1, 53, 99, true],
	["byHour", 0, 23, 23, false],
	["byMinute", 0, 59, 59, false],
	["bySecond", 0, 60, 60, false],
	["bySetPosition", 1, 366, 999, true],
];

const FIELDS = [
	"@type",
	"frequency",
	"interval",
	"rscale",
	"skip",
	"firstDayOfWeek",
	"byDay",
	"byMonthDay",
	"byMonth",
	"byYearDay",
	"byWeekNo",
	"byHour",
	"byMinute",
	"bySecond",
	"bySetPosition",
	"count",
	"until",
];

type Fields = Record<string, unknown>;

/** The value as it would be written in code, for an error. */
export const show = (v: unknown): string => {
	try {
		return typeof v === "number" ? String(v) : JSON.stringify(v) || String(v);
	} catch {
		return String(v);
	}
};

export const isObject = (v: unknown): v is Fields =>
	typeof v === "object" && v !== null && !Array.isArray(v);

const isIntIn = (v: unknown, min: number, max: number): v is number =>
	typeof v === "number" && Math.floor(v) === v && v >= min && v <= max;

/** The first field that has a value and isn't one we know, such as a misspelled one. */
const unknownField = (v: Fields, known: string[]): string | undefined =>
	Object.keys(v).filter(
		(k) => v[k] !== undefined && known.indexOf(k) === -1,
	)[0];

/** True for the calendar a rule counts in unless it says otherwise, by either CLDR name. */
export const isGregorian = (rscale: unknown): boolean =>
	rscale === undefined || rscale === "gregorian" || rscale === "gregory";

const oneOf = (v: Fields, field: string, values: string[]) =>
	v[field] === undefined || values.indexOf(v[field] as string) !== -1
		? undefined
		: ([
				field,
				`must be one of ${values.join(", ")}, not ${show(v[field])}`,
			] as const);

/** What is wrong with a list, given what is wrong with one entry of it. */
const listProblem = (
	v: Fields,
	field: string,
	entryProblem: (entry: unknown) => string | undefined,
): Problem | undefined => {
	const list = v[field];
	if (list === undefined) {
		return undefined;
	}
	if (!Array.isArray(list)) {
		return [field, `must be a list, not ${show(list)}`];
	}
	// It could mean no days or any day.
	if (!list.length) {
		return [field, "is an empty list: leave it out if it doesn't matter"];
	}
	for (let i = 0; i < list.length; i++) {
		const why = entryProblem(list[i]);
		if (why) {
			return [field, `has ${show(list[i])}: ${why}`];
		}
	}
	return undefined;
};

const byDayProblem = (entry: unknown, max: number): string | undefined => {
	if (!isObject(entry)) {
		return "each one is an object with a day";
	}
	const unknown = unknownField(entry, ["@type", "day", "nthOfPeriod"]);
	if (unknown) {
		return `${show(unknown)} isn't a field`;
	}
	if (WEEKDAYS.indexOf(entry.day as string) === -1) {
		return `the day must be one of ${WEEKDAYS.join(", ")}`;
	}
	const nth = entry.nthOfPeriod;
	return nth === undefined || (nth !== 0 && isIntIn(nth, -max, max))
		? undefined
		: `the number must be 1 to ${max}, or -${max} to -1`;
};

const untilProblem = (until: unknown): string | undefined => {
	if (until === undefined || isDay(until)) {
		return undefined;
	}
	if (!isLocalDateTime(until)) {
		return (
			`must be a Day or a LocalDateTime, not ${show(until)}` +
			(typeof until === "string"
				? ": dayFromString and localDateTimeFromString read text"
				: "")
		);
	}
	return until.time.millis
		? "has milliseconds: a rule's dates are whole seconds"
		: undefined;
};

/**
 * The first thing wrong with a rule, or undefined if it's valid.
 */
export const ruleProblem = (rule: unknown): Problem | undefined => {
	if (!isObject(rule)) {
		return ["", `it must be an object, not ${show(rule)}`];
	}
	const unknown = unknownField(rule, FIELDS);
	if (unknown) {
		return ["", `${show(unknown)} isn't a field of a rule`];
	}

	const { frequency, rscale, byDay } = rule;
	if (frequency === undefined) {
		return ["frequency", "is missing"];
	}
	for (const field of ["interval", "count"]) {
		const n = rule[field];
		if (n !== undefined && !isIntIn(n, 1, MAX_INT)) {
			return [
				field,
				`must be a whole number from 1 to ${MAX_INT}, not ${show(n)}`,
			];
		}
	}
	if (
		rscale !== undefined &&
		!(typeof rscale === "string" && /^[a-z0-9-]+$/.test(rscale))
	) {
		return [
			"rscale",
			`must be a calendar's name in lower case, not ${show(rscale)}`,
		];
	}

	const gregorian = isGregorian(rscale);
	const nthMax = gregorian ? 53 : 99;
	const monthRe = gregorian ? /^([1-9]|1[0-2])$/ : /^[1-9]\d?L?$/;
	const months = gregorian ? '"1" to "12"' : '"1" to "99", or "5L"';
	let problem =
		oneOf(rule, "@type", ["RecurrenceRule"]) ||
		oneOf(rule, "frequency", FREQUENCIES) ||
		oneOf(rule, "skip", SKIPS) ||
		oneOf(rule, "firstDayOfWeek", WEEKDAYS) ||
		listProblem(rule, "byDay", (entry) => byDayProblem(entry, nthMax)) ||
		listProblem(rule, "byMonth", (entry) =>
			typeof entry === "string" && monthRe.test(entry)
				? undefined
				: `months are text, ${months}`,
		);
	for (const [field, min, max, otherMax, fromEnd] of NUMBER_LISTS) {
		const most = gregorian ? max : otherMax;
		problem =
			problem ||
			listProblem(rule, field, (n) =>
				isIntIn(n, min, most) || (fromEnd && isIntIn(n, -most, -min))
					? undefined
					: `it takes ${min} to ${most}` +
						(fromEnd ? `, or -${most} to -${min}` : ""),
			);
	}
	if (problem) {
		return problem;
	}

	// The fields are fine one by one. What RFC 5545 doesn't allow together:
	const yearly = frequency === "yearly";
	if (rule.count !== undefined && rule.until !== undefined) {
		return ["count", "can't be used with until: a rule ends one way"];
	}
	if (rule.byWeekNo && !yearly) {
		return ["byWeekNo", `needs a yearly rule, and this one is ${frequency}`];
	}
	if (
		rule.byYearDay &&
		(frequency === "daily" || frequency === "weekly" || frequency === "monthly")
	) {
		return ["byYearDay", `can't be used in a ${frequency} rule`];
	}
	if (rule.byMonthDay && frequency === "weekly") {
		return ["byMonthDay", "can't be used in a weekly rule"];
	}
	const numbered =
		byDay && (byDay as Fields[]).some((d) => d.nthOfPeriod !== undefined);
	if (numbered && !yearly && frequency !== "monthly") {
		return [
			"byDay",
			`has a number, such as the 2nd Tuesday: that needs a monthly or yearly rule, and this one is ${frequency}`,
		];
	}
	if (numbered && rule.byWeekNo) {
		return [
			"byDay",
			"has a number, such as the 2nd Tuesday: that can't be used with week numbers",
		];
	}
	if (
		rule.bySetPosition &&
		!byDay &&
		!rule.byMonth &&
		!NUMBER_LISTS.some(([f]) => f !== "bySetPosition" && !!rule[f])
	) {
		return ["bySetPosition", "needs another by… field to pick from"];
	}

	const why = untilProblem(rule.until);
	return why ? ["until", why] : undefined;
};

/**
 * Check a rule and return it. Throws a RangeError that says which field is wrong and why.
 *
 * A field that isn't part of a rule is an error too, because ignoring a misspelled one would
 * change the dates. (JSCalendar's `@type` is accepted.) So is a combination RFC 5545 doesn't
 * allow, such as `byWeekNo` in a monthly rule: other calendar apps refuse those or disagree about
 * the dates.
 *
 * `recurrenceRule({ frequency: "monthly", byDay: [{ day: "tu", nthOfPeriod: 2 }] })` is the second
 * Tuesday of every month.
 *
 * @public
 */
export const recurrenceRule = (rule: RecurrenceRule): RecurrenceRule => {
	const problem = ruleProblem(rule);
	if (problem) {
		const [field, why] = problem;
		throw new RangeError(
			`Invalid recurrence rule: ${field ? `${field} ` : ""}${why}`,
		);
	}
	return rule;
};

/**
 * True if the value is a valid {@link RecurrenceRule}, such as one read from stored JSON.
 * {@link recurrenceRule} makes the same check, and says what's wrong.
 *
 * @public
 */
export const isRecurrenceRule = (v: unknown): v is RecurrenceRule =>
	!ruleProblem(v);
