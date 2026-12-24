import type { Day, LocalDateTime } from "../datetime";
import { readChanges } from "./changes";
import { checkSeries } from "./search";
import type { RecurrenceSeries, RecurrenceSeriesInZone } from "./types";

/** Throws a RangeError if a series isn't valid: its start, rule and changes, and a zone's type. */
export const check = (
	series: RecurrenceSeries | RecurrenceSeriesInZone,
): void => {
	checkSeries(series);
	readChanges(series);
};

/**
 * Checks a series, with its rule and its changes, and returns it: the same object, which is plain
 * data and can be saved as JSON. Throws a RangeError that says what's wrong and why.
 *
 * TypeScript knows what the parts have to be here, so they can be written as they are, without
 * {@link recurrenceRule} around the rule:
 * `recurrenceSeries({ start: day(2027, 1, 1), rule: { frequency: "monthly" } })`.
 *
 * A valid series is one the functions that find dates take, with one exception: they also need to
 * know the zone. Looking one up takes the time zone data, so only the functions whose names end in
 * `InZone` do that. To check a zone from someone else, use `timeZoneId`.
 *
 * For a series read from stored JSON, use {@link isRecurrenceSeries}.
 *
 * @public
 */
export function recurrenceSeries<T extends Day | LocalDateTime>(
	series: RecurrenceSeries<T>,
): RecurrenceSeries<T>;
/**
 * The same, for a series with a time zone.
 *
 * @public
 */
export function recurrenceSeries(
	series: RecurrenceSeriesInZone,
): RecurrenceSeriesInZone;
export function recurrenceSeries(
	series: RecurrenceSeries | RecurrenceSeriesInZone,
): RecurrenceSeries | RecurrenceSeriesInZone {
	check(series);
	return series;
}

/**
 * True if the value is a valid series, such as one read from stored JSON. If it has a `zone`, it's
 * a {@link RecurrenceSeriesInZone}, for the functions whose names end in `InZone`.
 * `recurrenceSeries` makes the same check, and says what's wrong.
 *
 * @public
 */
export const isRecurrenceSeries = (
	v: unknown,
): v is RecurrenceSeries | RecurrenceSeriesInZone => {
	try {
		check(v as RecurrenceSeries);
		return true;
	} catch {
		return false;
	}
};
