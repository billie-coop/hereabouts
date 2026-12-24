import { isDay } from "../datetime";
import type { Day, LocalDateTime } from "../datetime";
import { idToString } from "./changes";
import { wallFromDate } from "./search";
import { check } from "./series";
import type { RecurrenceSeries, RecurrenceSeriesInZone } from "./types";

/**
 * Changing single dates of a series. Each function gives a new series, and leaves the one it was
 * given as it is. A date has one change at a time, so the last one made is the one that counts.
 */

type Start = Day | LocalDateTime;

/** The id of a date that hasn't moved. */
const idOf = (date: Start): string =>
	idToString(wallFromDate(date), isDay(date));

const checked = <S extends RecurrenceSeries | RecurrenceSeriesInZone>(
	series: S,
): S => {
	check(series);
	return series;
};

/** A copy of the series without what was changed about a date, except that it was added. */
const unchanged = <S extends RecurrenceSeries | RecurrenceSeriesInZone>(
	series: S,
	id: string,
): S => {
	const { removed, moved } = series;
	const others: { [id: string]: Start } = { ...moved };
	delete others[id];
	return {
		...series,
		...(removed && { removed: removed.filter((r) => r !== id) }),
		...(moved && { moved: others }),
	};
};

/**
 * Cancel a date of a series, by its {@link RecurrenceDate} `id`. Gives a new series.
 *
 * It also cancels an added date, or one that was moved. {@link recurrenceRestore} puts it back. An
 * id that isn't one of the series does nothing.
 *
 * Throws a RangeError if the text isn't an id, or if the series isn't valid.
 *
 * @public
 */
export const recurrenceRemove = <
	S extends RecurrenceSeries | RecurrenceSeriesInZone,
>(
	series: S,
	id: string,
): S => {
	const rest = unchanged(series, id);
	return checked({ ...rest, removed: (rest.removed || []).concat(id) });
};

/**
 * Move a date of a series, by its {@link RecurrenceDate} `id`, to another day or time: the same
 * kind of value as the start. Gives a new series.
 *
 * The date keeps its id, so it's moved again with the same one, and what an app keeps under it
 * stays with it. A cancelled date is back, at its new place. Moving a date to where it was before
 * any move is the same as {@link recurrenceRestore}.
 *
 * Throws a RangeError if the text isn't an id, or if the date or the series isn't valid.
 *
 * @public
 */
export const recurrenceMove = <
	S extends RecurrenceSeries | RecurrenceSeriesInZone,
>(
	series: S,
	id: string,
	to: S["start"],
): S => {
	const rest = unchanged(series, id);
	const next = checked({ ...rest, moved: { ...rest.moved, [id]: to } });
	return idOf(to) === id ? rest : next;
};

/**
 * Add an extra date to a series: the same kind of value as the start. Gives a new series.
 *
 * If the series has that date already, it's still one date. If it was cancelled or moved, it's back
 * where it was.
 *
 * Throws a RangeError if the date or the series isn't valid.
 *
 * @public
 */
export const recurrenceAdd = <
	S extends RecurrenceSeries | RecurrenceSeriesInZone,
>(
	series: S,
	date: S["start"],
): S => {
	const added: readonly Start[] = series.added || [];
	const next = checked({ ...series, added: added.concat(date) });
	const id = idOf(date);
	return unchanged(added.some((d) => idOf(d) === id) ? series : next, id);
};

/**
 * Put a date of a series back, by its {@link RecurrenceDate} `id`, after it was cancelled or moved:
 * it's where the rule has it, or where it was added. Gives a new series.
 *
 * To take an added date away, use {@link recurrenceRemove}.
 *
 * Throws a RangeError if the text isn't an id, or if the series isn't valid.
 *
 * @public
 */
export const recurrenceRestore = <
	S extends RecurrenceSeries | RecurrenceSeriesInZone,
>(
	series: S,
	id: string,
): S => {
	// Text that isn't an id would do nothing, and the date would still be cancelled.
	recurrenceRemove(series, id);
	return unchanged(series, id);
};
