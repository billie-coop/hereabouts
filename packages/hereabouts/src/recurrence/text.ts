import {
	dayParse,
	isDay,
	localDateTimeParse,
	localDateTimeToString,
	dayToString,
} from "../datetime";
import type { Day, LocalDateTime } from "../datetime";
import {
	isGregorian,
	type Problem,
	recurrenceRule,
	ruleProblem,
	WEEKDAYS,
} from "./rule";
import type { RecurrenceDay, RecurrenceRule } from "./types";

/**
 * Reading and writing RRULE text (RFC 5545 section 3.3.10, and RFC 7529 for RSCALE and SKIP).
 *
 * One reader and one writer do the work, here and for the functions that take a zone (zone.ts).
 * Only UNTIL can depend on a zone, so they're handed a function that converts it. They don't
 * import one: that would put the time zone data in every bundle that reads RRULE text.
 */

/** Converts a date-time between UTC and local time in a zone. */
export type Convert = (dt: LocalDateTime) => LocalDateTime;

type Field = keyof RecurrenceRule;

/** Each part's name and its field, in the order they're written. RFC 5545 wants FREQ first. */
const PARTS: readonly [string, Field][] = [
	["FREQ", "frequency"],
	["RSCALE", "rscale"],
	["SKIP", "skip"],
	["INTERVAL", "interval"],
	["COUNT", "count"],
	["UNTIL", "until"],
	["WKST", "firstDayOfWeek"],
	["BYMONTH", "byMonth"],
	["BYWEEKNO", "byWeekNo"],
	["BYYEARDAY", "byYearDay"],
	["BYMONTHDAY", "byMonthDay"],
	["BYDAY", "byDay"],
	["BYHOUR", "byHour"],
	["BYMINUTE", "byMinute"],
	["BYSECOND", "bySecond"],
	["BYSETPOS", "bySetPosition"],
];

/** True if the field says what the rule would mean without it. */
const isDefault = (field: Field, value: unknown): boolean =>
	(field === "interval" && value === 1) ||
	(field === "skip" && value === "omit") ||
	(field === "firstDayOfWeek" && value === "mo") ||
	(field === "rscale" && isGregorian(value));

/** Every entry of a list, or undefined if there is one `read` can't read. */
const readList = <T>(
	value: string,
	read: (entry: string) => T | undefined,
): T[] | undefined => {
	const r: T[] = [];
	for (const entry of value.split(",")) {
		const v = read(entry.trim());
		if (v === undefined) {
			return undefined;
		}
		r.push(v);
	}
	return r;
};

const readInt = (s: string): number | undefined =>
	/^\d+$/.test(s) ? Number(s) : undefined;

const readSignedInt = (s: string): number | undefined =>
	/^[+-]?\d+$/.test(s) ? Number(s) : undefined;

const readMonth = (s: string): string | undefined => {
	const m = /^(\d+)(L?)$/.exec(s);
	return m ? String(Number(m[1])) + m[2] : undefined;
};

const readDay = (s: string): RecurrenceDay | undefined => {
	const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(s);
	if (!m) {
		return undefined;
	}
	const day = m[2].toLowerCase() as RecurrenceDay["day"];
	return m[1] ? { day, nthOfPeriod: Number(m[1]) } : { day };
};

const UNTIL_RE = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/;

/** The day or date-time, or what's wrong with it. */
const readUntil = (
	value: string,
	toLocal: Convert | undefined,
): Day | LocalDateTime | string => {
	const m = UNTIL_RE.exec(value);
	if (m) {
		const date = `${m[1]}-${m[2]}-${m[3]}`;
		if (!m[4]) {
			const d = dayParse(date);
			if (d) {
				return d;
			}
		} else {
			// RFC 5545, section 3.3.12: without leap seconds, 60 is read as 59.
			const second = m[6] === "60" ? "59" : m[6];
			const dt = localDateTimeParse(`${date}T${m[4]}:${m[5]}:${second}`);
			if (dt && !m[7]) {
				return dt;
			}
			if (dt) {
				return toLocal
					? toLocal(dt)
					: `is in UTC (${value}), so reading it takes the start's time zone: use recurrenceRuleFromStringInZone`;
			}
		}
	}
	return (
		`can't be ${JSON.stringify(value)}: it's a date (20261231) or a date and ` +
		"time (20261231T090000, or 20261231T090000Z in UTC)"
	);
};

/** The value for a field, or undefined if the text isn't in the right form. */
const readValue = (field: Field, value: string): unknown => {
	switch (field) {
		case "interval":
		case "count":
			return readInt(value);
		case "byHour":
		case "byMinute":
		case "bySecond":
			return readList(value, readInt);
		case "byMonth":
			return readList(value, readMonth);
		case "byDay":
			return readList(value, readDay);
		case "byMonthDay":
		case "byYearDay":
		case "byWeekNo":
		case "bySetPosition":
			return readList(value, readSignedInt);
		default:
			// The ones that are a word. The check knows which words there are.
			return value ? value.toLowerCase() : undefined;
	}
};

const partProblem = ([field, why]: Problem): string => {
	const part = PARTS.filter((p) => p[1] === field)[0];
	return `${part ? part[0] : field} ${why}`;
};

/**
 * The rule RRULE text stands for, or what's wrong with the text. `toLocal` converts an UNTIL in
 * UTC; without it, one is an error.
 *
 * Anything with a single meaning is accepted, such as lower case and stray spaces. Anything that
 * would have to be guessed or ignored isn't, because the dates could come out wrong.
 */
export const readRule = (
	text: string,
	toLocal?: Convert,
): RecurrenceRule | string => {
	if (typeof text !== "string") {
		return "it must be text";
	}
	// Only ASCII, so changing the case can't turn another letter into one of ours.
	if (/[^\t\r\n -~]/.test(text)) {
		return "it has a character that isn't used in RRULE text";
	}
	// Calendar files fold a long line: a line break, then one space or tab.
	const line = text
		.replace(/\r?\n[ \t]/g, "")
		.trim()
		.toUpperCase()
		.replace(/^RRULE:/, "");

	const found: { [F in Field]?: unknown } = {};
	for (const s of line.split(";")) {
		const part = s.trim();
		// Nothing between two semicolons, or after the last one
		if (!part) {
			continue;
		}
		const eq = part.indexOf("=");
		if (eq === -1) {
			return `${JSON.stringify(part)} isn't a part: they look like NAME=VALUE`;
		}
		const name = part.slice(0, eq).trim();
		const value = part.slice(eq + 1).trim();
		const known = PARTS.filter((p) => p[0] === name)[0];
		if (!known) {
			return `${JSON.stringify(name)} isn't a part of a rule`;
		}
		const field = known[1];
		if (found[field] !== undefined) {
			return `${name} is there twice`;
		}
		if (field === "until") {
			const until = readUntil(value, toLocal);
			if (typeof until === "string") {
				return `UNTIL ${until}`;
			}
			found.until = until;
		} else {
			const v = readValue(field, value);
			if (v === undefined) {
				return `${name} can't be ${JSON.stringify(value)}`;
			}
			found[field] = v;
		}
	}

	const problem = ruleProblem(found);
	if (problem) {
		return partProblem(problem);
	}
	// Always in the same order and without defaults, so the same rule is the same JSON.
	const rule: { [F in Field]?: unknown } = {};
	for (const [, field] of PARTS) {
		if (found[field] !== undefined && !isDefault(field, found[field])) {
			rule[field] = found[field];
		}
	}
	return rule as unknown as RecurrenceRule;
};

/** The rule, or a RangeError with what's wrong. */
export const ruleOrThrow = (r: RecurrenceRule | string): RecurrenceRule => {
	if (typeof r === "string") {
		throw new RangeError(`Invalid RRULE: ${r}`);
	}
	return r;
};

/** The rule, or undefined. */
export const ruleOrUndefined = (
	r: RecurrenceRule | string,
): RecurrenceRule | undefined => (typeof r === "string" ? undefined : r);

/** Sorts a list's entries by their keys, which are different for different entries. */
const writeList = (entries: (readonly [key: number, text: string])[]): string =>
	entries
		.sort((a, b) => a[0] - b[0])
		.filter((e, i) => !i || e[0] !== entries[i - 1][0])
		.map((e) => e[1])
		.join(",");

// From the start (1, 2, …) and then from the end (…, -2, -1). No number is past 999.
const order = (n: number): number => (n < 0 ? 2000 + n : n);

const writeUntil = (
	until: Day | LocalDateTime,
	toUTC: Convert | undefined,
): string => {
	const isDate = isDay(until);
	const dt = isDate || !toUTC ? until : toUTC(until);
	const text = isDay(dt) ? dayToString(dt) : localDateTimeToString(dt);
	// Other years have a sign and six digits.
	if (!/^\d{4}-/.test(text)) {
		throw new RangeError(
			`RRULE text can't have an until outside the years 0 to 9999: ${text}`,
		);
	}
	return text.replace(/[-:]/g, "") + (isDate || !toUTC ? "" : "Z");
};

const writeValue = (
	rule: RecurrenceRule,
	field: Field,
	toUTC: Convert | undefined,
): string => {
	switch (field) {
		case "until":
			return writeUntil(rule.until!, toUTC);
		case "byDay":
			return writeList(
				rule.byDay!.map(({ day, nthOfPeriod: n }) => [
					order(n || 0) * 7 + WEEKDAYS.indexOf(day),
					(n || "") + day.toUpperCase(),
				]),
			);
		case "byMonth":
			// '5L' comes after '5'.
			return writeList(
				rule.byMonth!.map((m) => [
					parseInt(m, 10) + (/L/.test(m) ? 0.5 : 0),
					m,
				]),
			);
		default: {
			const v = rule[field] as string | number | readonly number[];
			return typeof v === "object"
				? writeList(v.map((n) => [order(n), String(n)]))
				: String(v).toUpperCase();
		}
	}
};

/**
 * RRULE text for a rule. `toUTC` converts an until with a time, which is then written in UTC;
 * without it, the until is written as it is.
 */
export const writeRule = (rule: RecurrenceRule, toUTC?: Convert): string => {
	recurrenceRule(rule);
	const parts: string[] = [];
	for (const [name, field] of PARTS) {
		if (rule[field] !== undefined && !isDefault(field, rule[field])) {
			parts.push(`${name}=${writeValue(rule, field, toUTC)}`);
		} else if (
			field === "rscale" &&
			rule.skip !== undefined &&
			!isDefault("skip", rule.skip)
		) {
			// RFC 7529 doesn't allow SKIP without RSCALE.
			parts.push("RSCALE=GREGORIAN");
		}
	}
	return parts.join(";");
};

/**
 * Read RRULE text, such as `FREQ=WEEKLY;BYDAY=TU,TH`. Returns undefined if it isn't a valid rule;
 * {@link recurrenceRuleFromString} says why.
 *
 * Letter case, the order of the parts, a leading `RRULE:` and spaces around the parts don't
 * matter. A part that's given twice or isn't known makes the text invalid, because ignoring it
 * could change the dates. Parts with their default value, such as `INTERVAL=1`, are left out of
 * the rule.
 *
 * UNTIL can be a date, or a date and time without a zone. One in UTC (`20261231T140000Z`) is for a
 * series with a time zone, and isn't valid here: use {@link recurrenceRuleParseInZone}.
 *
 * @public
 */
export const recurrenceRuleParse = (text: string): RecurrenceRule | undefined =>
	ruleOrUndefined(readRule(text));

/**
 * Like {@link recurrenceRuleParse}, but throws a RangeError if the text isn't a valid rule, which
 * says which part is wrong and why.
 *
 * @public
 */
export const recurrenceRuleFromString = (text: string): RecurrenceRule =>
	ruleOrThrow(readRule(text));

/**
 * Write a rule as RRULE text, without `RRULE:` in front. Throws a RangeError if the rule isn't
 * valid.
 *
 * Rules that mean the same because only the order of a list differs, or a default is spelled out,
 * have the same text, so it can be stored, compared and used as a key.
 *
 * An `until` with a time is written without a zone, which is right for a series that has none. If
 * the start has a time zone, RFC 5545 wants it in UTC: use {@link recurrenceRuleToStringInZone}.
 *
 * @public
 */
export const recurrenceRuleToString = (rule: RecurrenceRule): string =>
	writeRule(rule);
