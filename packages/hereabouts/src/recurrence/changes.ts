import {
	dayParse,
	dayToString,
	isDay,
	isLocalDateTime,
	localDateTimeParse,
	localDateTimeToString,
} from "../datetime";
import type { Day, Instant, LocalDateTime } from "../datetime";
import { isObject, show } from "./rule";
import {
	checkSeriesDate,
	dateFromWall,
	invalidSeries,
	type Search,
	wallFromDate,
} from "./search";
import type { RecurrenceChanges, RecurrenceRange } from "./types";

/**
 * The dates of a series after the changes made by hand: added, removed and moved ones.
 *
 * A date's id is the one the rule gave, before any move, or the one that was added. Here it's a
 * number, in wall clock milliseconds, and the text of it is what an app sees.
 */

/**
 * One of the dates: its id, and the point it's at now, which is an instant in a series with a
 * zone and wall clock milliseconds in one without.
 */
export interface Found {
	readonly id: number;
	readonly at: number;
}

/** Looks for the dates that are left after the changes. */
export interface ChangedSearch extends Search<Found> {
	/** The first ones from a point, included. */
	first(from: number, count: number): Found[];
}

/** Several dates can be at one point, when some were moved there. Those are in order of id. */
const inOrder = (a: Found, b: Found): number => a.at - b.at || a.id - b.id;

/** An id as text. */
export const idToString = (id: number, wholeDays: boolean): string => {
	const date = dateFromWall(id, wholeDays);
	return isDay(date) ? dayToString(date) : localDateTimeToString(date);
};

type ChangedSeries = RecurrenceChanges & {
	readonly start: Day | LocalDateTime;
};

/** The changes by id. */
interface ById {
	readonly isAdded: { [id: number]: boolean };
	readonly isRemoved: { [id: number]: boolean };
	/** Where an added or moved one is now, in wall clock milliseconds. */
	readonly walls: { [id: number]: number };
}

/** Checks the changes of a series that starts at a valid date. */
export const readChanges = (series: ChangedSeries): ById => {
	const { start, added = [], removed = [], moved = {} } = series;
	const wholeDays = isDay(start);

	const readDate = (field: string, v: Day | LocalDateTime): number => {
		if (!(wholeDays ? isDay(v) : isLocalDateTime(v))) {
			throw invalidSeries(
				`${field} has ${show(v)}: it must be a ${wholeDays ? "Day" : "LocalDateTime"}, like the start`,
			);
		}
		checkSeriesDate(`a date in ${field}`, v);
		return wallFromDate(v);
	};
	// An id that is written another way would be ignored, and a cancelled date would be back.
	const readId = (field: string, id: string): number => {
		const date = wholeDays ? dayParse(id) : localDateTimeParse(id);
		if (!date || idToString(wallFromDate(date), wholeDays) !== id) {
			throw invalidSeries(
				`${field} has ${show(id)}, which isn't an id: they're written like ${idToString(wallFromDate(start), wholeDays)}`,
			);
		}
		checkSeriesDate(`an id in ${field}`, date);
		return wallFromDate(date);
	};

	if (!Array.isArray(added)) {
		throw invalidSeries(`added must be a list of dates, not ${show(added)}`);
	}
	if (!Array.isArray(removed)) {
		throw invalidSeries(`removed must be a list of ids, not ${show(removed)}`);
	}
	if (!isObject(moved)) {
		throw invalidSeries(
			`moved must be an object with a date for each id, not ${show(moved)}`,
		);
	}

	const isAdded: { [id: number]: boolean } = {};
	const isRemoved: { [id: number]: boolean } = {};
	const walls: { [id: number]: number } = {};
	for (const date of added) {
		const wall = readDate("added", date);
		isAdded[wall] = true;
		walls[wall] = wall;
	}
	for (const id of removed) {
		isRemoved[readId("removed", id)] = true;
	}
	for (const id of Object.keys(moved)) {
		walls[readId("moved", id)] = readDate("moved", moved[id]);
	}
	return { isAdded, isRemoved, walls };
};

/**
 * Looks for the dates of a series with its changes. `rule` looks for the ones the rule gives, and
 * `toPoint` turns wall clock milliseconds into a point.
 *
 * It takes no more time for a long series. Moved dates are found in the list of moves, by where
 * they are now, and the rule is then only asked whether it still gives that id.
 */
export const searchChanged = (
	series: ChangedSeries,
	rule: Search<Found>,
	toPoint: (wall: number) => number,
): ChangedSearch => {
	const { isAdded, isRemoved, walls } = readChanges(series);

	/** The added and moved ones, in order. The rule's own search gives the rest. */
	const changed = Object.keys(walls)
		.map(Number)
		.filter((id) => !isRemoved[id])
		.map((id): Found => ({ id, at: toPoint(walls[id]) }))
		.sort(inOrder);
	const isUnchanged = ({ id }: Found): boolean =>
		!isRemoved[id] && walls[id] === undefined;

	/** False for a move of a date that the rule doesn't give, or no longer does. */
	const exists = ({ id }: Found): boolean => {
		const at = toPoint(id);
		return isAdded[id] || rule.between(at, at + 1).some((d) => d.id === id);
	};

	/** The nearest one after a point, or before it. */
	const nearest = (point: number, back: boolean): Found | undefined => {
		const find = back ? rule.previous : rule.next;
		let found = find(point);
		while (found && !isUnchanged(found)) {
			found = find(found.at);
		}
		const list = back ? changed.slice().reverse() : changed;
		for (const d of list) {
			if (found && inOrder(d, found) > 0 !== back) {
				break;
			}
			if ((back ? d.at < point : d.at > point) && exists(d)) {
				return d;
			}
		}
		return found;
	};

	return {
		next: (after) => nearest(after, false),
		previous: (before) => nearest(before, true),
		// Not by going from one to the next, which misses one of two at the same point.
		first: (from, count) => {
			const r: Found[] = [];
			let found = rule.next(from - 1);
			while (found && r.length < count) {
				if (isUnchanged(found)) {
					r.push(found);
				}
				found = rule.next(found.at);
			}
			const last = r.length < count ? Infinity : r[count - 1]?.at;
			return r
				.concat(
					changed.filter((d) => d.at >= from && d.at <= last && exists(d)),
				)
				.sort(inOrder)
				.slice(0, count);
		},
		between: (from, before) =>
			rule
				.between(from, before)
				.filter(isUnchanged)
				.concat(
					changed.filter((d) => d.at >= from && d.at < before && exists(d)),
				)
				.sort(inOrder),
	};
};

/** The dates in a range. `toPoint` reads its `from` or `before`, whichever `name` says. */
export const searchRange = <T extends Day | LocalDateTime | Instant>(
	search: ChangedSearch,
	range: RecurrenceRange<T>,
	toPoint: (name: string, v: T) => number,
): Found[] => {
	const from = toPoint("from", range.from);
	if (range.count === undefined) {
		return search.between(from, toPoint("before", range.before));
	}
	if (range.before !== undefined) {
		throw new RangeError("Invalid range: it has both a before and a count");
	}
	const count: unknown = range.count;
	if (typeof count !== "number" || count < 0 || count % 1 !== 0) {
		throw new RangeError(
			`Invalid count: it must be a whole number, not ${show(count)}`,
		);
	}
	return search.first(from, count);
};
