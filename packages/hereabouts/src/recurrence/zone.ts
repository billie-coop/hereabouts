import {
	localDateTimeFromInstant,
	localDateTimeToInstant,
	timeZoneId,
} from "../datetime";
import {
	type Convert,
	readRule,
	ruleOrThrow,
	ruleOrUndefined,
	writeRule,
} from "./text";
import type { RecurrenceRule } from "./types";

/**
 * RRULE text for a series with a time zone. The only difference is UNTIL: the text has it in UTC,
 * and the rule has the local time in the zone. These are the only functions in this folder that
 * use the time zone data.
 *
 * The zone is checked even when there's no UNTIL to convert, so an unknown one always fails.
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
