/**
 * Random series, and a comparison of what the library finds in them with what slow.ts finds.
 * dates.test.ts runs a small fixed set.
 */
import {
	day,
	dayFromEpochDay,
	dayToEpochDay,
	isDay,
	localDateTimeFromInstant,
	localDateTimeToInstant,
	timeZoneOffset,
	type Day,
	type LocalDateTime,
} from "../../src/datetime";
import {
	isRecurrenceRule,
	recurrenceBetween,
	recurrenceBetweenInZone,
	type RecurrenceChanges,
	type RecurrenceDate,
	type RecurrenceDateInZone,
	recurrenceNext,
	recurrenceNextInZone,
	recurrencePrevious,
	recurrencePreviousInZone,
	type RecurrenceRule,
	recurrenceRuleToString,
} from "../../src/recurrence";
import { RNG } from "../utils/rng";
import {
	type SlowChanges,
	slowChanged,
	type SlowDate,
	slowDates,
} from "./slow";

const DAY = 86400000;
const HOUR = 3600000;
const WEEKDAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"] as const;

/** Zones whose clocks change at different times and by different amounts. */
export const ZONES = [
	"America/New_York",
	"Australia/Lord_Howe",
	"America/Santiago",
	"Pacific/Apia",
	"Europe/London",
	"Africa/Casablanca",
	"Asia/Kolkata",
];

// For each frequency: how long to compare, in days, and the largest interval worth trying.
const FREQUENCIES = [
	["yearly", 365 * 30, 5],
	["monthly", 365 * 12, 14],
	["weekly", 365 * 4, 9],
	["daily", 365 * 2, 40],
	["hourly", 15, 100],
	["minutely", 3, 2000],
	["secondly", 0.08, 5000],
] as const;

/** A moment on each day from 1996 to 2031 on which the clocks in a zone changed. */
const changesIn = (zone: string): number[] => {
	const r: number[] = [];
	for (let n = 9496; n < 22280; n++) {
		if (timeZoneOffset(zone, n * DAY) !== timeZoneOffset(zone, (n + 1) * DAY)) {
			r.push(n * DAY);
		}
	}
	return r;
};

const CHANGES: { [zone: string]: number[] } = {};

const EDGES: readonly (readonly [month: number, day: number])[] = [
	[1, 1],
	[1, 31],
	[2, 28],
	[12, 31],
];

type Random = () => number;

const wall = (v: Day | LocalDateTime): number =>
	isDay(v)
		? dayToEpochDay(v) * DAY
		: dayToEpochDay(v.day) * DAY +
			((v.time.hour * 60 + v.time.minute) * 60 + v.time.second) * 1000 +
			v.time.millis;

const local = (t: number): LocalDateTime => localDateTimeFromInstant(t, "UTC");

type RecurrenceSeriesLike = RecurrenceChanges &
	Pick<RandomSeries, "start" | "rule">;

export interface RandomSeries {
	readonly start: Day | LocalDateTime;
	readonly rule: RecurrenceRule;
	readonly horizon: number;
}

/** A series to look at in `zone`: most of the ones over a few days have a clock change in them. */
export const randomSeries = (zone: string, random: Random): RandomSeries => {
	const changes = CHANGES[zone] || (CHANGES[zone] = changesIn(zone));
	const int = (from: number, to: number) =>
		from + Math.floor(random() * (to - from + 1));
	const chance = (p: number) => random() < p;
	const list = (from: number, to: number, most: number, negative = false) =>
		Array.from({ length: int(1, most) }, () => {
			const n = int(from, to);
			return negative && chance(0.4) ? -n : n;
		});

	for (;;) {
		const [frequency, days, mostInterval] =
			FREQUENCIES[int(0, FREQUENCIES.length - 1)];
		const wholeDays = chance(0.25);
		const large = frequency === "yearly" || frequency === "monthly";
		// Month ends and new year are where things go wrong.
		const [month, date] = EDGES[int(0, EDGES.length - 1)];
		const startDay =
			days < 365 && changes.length && chance(0.7)
				? dayFromEpochDay(
						changes[int(0, changes.length - 1)] / DAY + int(-1, 1),
					)
				: chance(0.3)
					? day(int(1996, 2030), month, date)
					: dayFromEpochDay(int(9496, 22000));
		const start = wholeDays
			? startDay
			: local(
					wall(startDay) +
						int(0, 23) * HOUR +
						int(0, 3) * 900000 +
						(chance(0.2) ? int(0, 59) * 1000 : 0),
				);
		const first = wall(start);
		const horizon = first + Math.floor(days * DAY);

		const rule: { -readonly [K in keyof RecurrenceRule]: RecurrenceRule[K] } = {
			frequency,
		};
		if (chance(0.5)) {
			rule.interval = chance(0.5) ? int(2, 4) : int(1, mostInterval);
		}
		if (chance(0.3)) {
			rule.firstDayOfWeek = WEEKDAYS[int(0, 6)];
		}
		if (chance(0.3)) {
			rule.skip = chance(0.5) ? "forward" : "backward";
		}
		// Over a few days, most of these would leave only the start.
		const often = days < 365 ? 0.3 : 1;
		if (chance(0.35 * often)) {
			rule.byMonth = list(1, 12, 4).map(String);
		}
		if (chance(0.3 * often)) {
			rule.byMonthDay = chance(0.5)
				? list(28, 31, 3, true)
				: list(1, 31, 6, true);
		}
		if (chance(0.12 * often)) {
			rule.byYearDay = chance(0.5)
				? list(1, 366, 20, true)
				: list(364, 366, 3, true);
		}
		if (chance(0.2)) {
			rule.byWeekNo = chance(0.5)
				? list(1, 53, 5, true)
				: list(51, 53, 2, true);
		}
		if (chance(0.45 * often)) {
			const numbered = large && !rule.byWeekNo && chance(0.6);
			const most = frequency === "yearly" && !rule.byMonth ? 53 : 5;
			rule.byDay = list(0, 6, 4).map((n) => ({
				day: WEEKDAYS[n],
				...(numbered && chance(0.8)
					? { nthOfPeriod: list(1, chance(0.5) ? 2 : most, 1, true)[0] }
					: {}),
			}));
		}
		if (chance(0.25)) {
			rule.byHour = list(0, chance(0.5) ? 3 : 23, 4);
		}
		if (chance(0.25)) {
			rule.byMinute = chance(0.5)
				? list(0, 59, 4)
				: [0, 15, 30, 45].slice(int(0, 3));
		}
		if (chance(0.15)) {
			rule.bySecond = list(0, 60, 3);
		}
		if (chance(0.3)) {
			rule.bySetPosition = list(1, chance(0.8) ? 3 : 30, 2, true);
		}
		const ending = random();
		if (ending < 0.25) {
			rule.count = int(1, 40);
		} else if (ending < 0.45) {
			// Sometimes before the start, or after the horizon
			const after = Math.floor((random() * 1.3 - 0.15) * days * 86400);
			const until = local(first + after * 1000);
			rule.until = chance(0.5) ? until : until.day;
		}
		const unsupported =
			wholeDays && ["hourly", "minutely", "secondly"].includes(frequency);
		if (isRecurrenceRule(rule) && !unsupported) {
			return { start, rule, horizon };
		}
	}
};

/**
 * Changes to a series with these dates, up to the horizon: the slow list doesn't have the later
 * ones, so it can't tell whether an id after it exists.
 */
const randomChanges = (
	dates: readonly number[],
	{ start, horizon }: RandomSeries,
	zone: string,
	random: Random,
): SlowChanges => {
	const int = (from: number, to: number) =>
		from + Math.floor(random() * (to - from + 1));
	const wholeDays = isDay(start);
	const step = wholeDays ? DAY : 1000;
	const first = wall(start);
	const clockChanges = CHANGES[zone].filter(
		(t) => t >= first - DAY && t < horizon,
	);
	const date = () => dates[int(0, dates.length - 1)];
	/** On a date, near one, around a clock change, before the start or after the last one. */
	const anywhere = (): number => {
		const r = random();
		if (r < 0.3) {
			return date();
		}
		if (r < 0.5) {
			return date() + int(-2, 2) * (wholeDays ? DAY : HOUR / 2);
		}
		if (r < 0.7 && clockChanges.length && !wholeDays) {
			const midnight = clockChanges[int(0, clockChanges.length - 1)];
			return midnight + int(-4, 100) * 900000;
		}
		const part = random() * 1.4 - 0.2;
		return first + Math.floor((part * (horizon - first)) / step) * step;
	};
	const list = <T>(most: number, one: () => T): T[] =>
		Array.from({ length: int(0, most) }, one);

	const added = list(4, anywhere);
	const id = () =>
		added.length && random() < 0.2
			? added[int(0, added.length - 1)]
			: random() < 0.8
				? date()
				: Math.min(
						anywhere(),
						first + Math.floor((horizon - first) / DAY) * DAY,
					);
	const removed = list(4, id);
	if (random() < 0.3) {
		// Several in a row, such as a holiday
		const from = int(0, dates.length - 1);
		removed.push(...dates.slice(from, from + int(2, 10)));
	}
	const moved = new Map(list(5, () => [id(), anywhere()] as const));
	return { added, removed, moved: [...moved] };
};

/** The same as an app writes them. */
const written = (
	{ added, removed, moved }: SlowChanges,
	wholeDays: boolean,
): RecurrenceChanges => {
	const date = (t: number) => (wholeDays ? dayFromEpochDay(t / DAY) : local(t));
	return {
		added: added.map(date),
		removed: removed.map((t) => idOf(t, wholeDays)),
		moved: Object.fromEntries(
			moved.map(([id, to]) => [idOf(id, wholeDays), date(to)]),
		),
	};
};

/** `2026-12-15T09:00:00`, or `2026-12-15` */
const idOf = (t: number, wholeDays: boolean): string =>
	new Date(t).toISOString().slice(0, wholeDays ? 10 : 19);

const same = (a: unknown, b: unknown, what: () => string): void => {
	const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
	if (x !== y) {
		throw new Error(`${what()}\nlibrary: ${x}\nslow:    ${y}`);
	}
};

const iso = (t: number) => new Date(t).toISOString().slice(0, 23);

const describe = ({ start, rule, ...changes }: RecurrenceSeriesLike): string =>
	`${recurrenceRuleToString(rule)} from ${iso(wall(start))} with ${JSON.stringify(changes)}`;

/** Without a zone, at points on, next to and between the dates. */
const compareDates = (
	{ start, rule, horizon }: RandomSeries,
	walls: number[],
	changes: SlowChanges,
	random: Random,
): void => {
	const wholeDays = isDay(start);
	const first = wall(start);
	const series = { start, rule, ...written(changes, wholeDays) };
	const name =
		(what: string, ...points: number[]) =>
		() =>
			`${what} ${points.map(iso).join(" ")} of ${describe(series)}`;

	const point = (t: number) =>
		wholeDays ? dayFromEpochDay(t / DAY) : local(t);
	const step = wholeDays ? DAY : 1;
	const read = (d: RecurrenceDate | undefined) => d && [d.id, wall(d.start)];
	const write = (d: SlowDate | undefined) => d && [idOf(d.id, wholeDays), d.at];

	const expected = slowChanged(
		walls.map((t) => ({ id: t, at: t })),
		changes,
		(t) => t,
	).filter((d) => d.at <= horizon);
	// Also where the dates that were removed or moved would have been
	const points = walls.concat(expected.map((d) => d.at));

	const somewhere = () => {
		if (random() < 0.6) {
			const near = points[Math.floor(random() * points.length)];
			return near + (Math.floor(random() * 3) - 1) * step;
		}
		const t = first - 40 * DAY + random() * (horizon - first + 40 * DAY);
		return Math.floor(t / step) * step;
	};

	for (let i = 0; i < 5; i++) {
		const t = somewhere();
		const next = recurrenceNext(series, point(t));
		const later = expected.find((d) => d.at > t);
		// The slow list ends at the horizon. The next date can be after that.
		same(
			!later && next && wall(next.start) > horizon ? undefined : read(next),
			write(later),
			name("next after", t),
		);
		same(
			read(recurrencePrevious(series, point(t))),
			write(expected.filter((d) => d.at < t).pop()),
			name("previous before", t),
		);
		const [from, before] = [t, somewhere()];
		same(
			recurrenceBetween(series, {
				from: point(from),
				before: point(before),
			}).map(read),
			expected.filter((d) => d.at >= from && d.at < before).map(write),
			name("between", from, before),
		);
		const count = Math.floor(random() * 12);
		const counted = recurrenceBetween(series, { from: point(from), count });
		same(
			counted.filter((d) => wall(d.start) <= horizon).map(read),
			expected
				.filter((d) => d.at >= from)
				.slice(0, count)
				.map(write),
			name(`the first ${count} from`, from),
		);
	}
};

/** The same in a zone. */
const compareInZone = (
	start: LocalDateTime,
	{ rule, horizon }: RandomSeries,
	walls: number[],
	all: SlowChanges,
	zone: string,
	random: Random,
): void => {
	const toInstant = (t: number) => localDateTimeToInstant(local(t), zone);
	// Every date before this is in the list, even if a clock change moves some that are after the
	// horizon to before it.
	const quarter = 900000;
	let end = Infinity;
	for (let t = horizon; t <= horizon + DAY; t += quarter) {
		end = Math.min(end, toInstant(t) - quarter);
	}

	// So from there on, it can't tell which of two dates at one instant has the id.
	const changes = {
		added: all.added,
		removed: all.removed.filter((id) => toInstant(id) < end),
		moved: all.moved.filter(([id]) => toInstant(id) < end),
	};
	// Of two dates of the rule at one instant, the id is from the one the clocks really show.
	const ids = new Map<number, number>();
	for (const id of walls) {
		const at = toInstant(id);
		if (!ids.has(at) || wall(localDateTimeFromInstant(at, zone)) === id) {
			ids.set(at, id);
		}
	}
	const expected = slowChanged(
		[...ids].map(([at, id]) => ({ id, at })),
		changes,
		toInstant,
	);
	const points = [...ids.keys()].concat(expected.map((d) => d.at));
	const series = {
		start,
		rule,
		zone,
		...(written(changes, false) as RecurrenceChanges<LocalDateTime>),
	};
	const name =
		(what: string, ...points: number[]) =>
		() =>
			`${what} ${points.map(iso).join("Z ")}Z in ${zone} of ${describe(series)}`;
	const read = (d: RecurrenceDateInZone | undefined) => d && [d.id, d.instant];
	const write = (d: SlowDate | undefined) => d && [idOf(d.id, false), d.at];
	const clockChanges = CHANGES[zone].filter(
		(t) => t > wall(start) - DAY && t < end,
	);

	for (let i = 0; i < 8; i++) {
		let near = points[Math.floor(random() * points.length)];
		if (clockChanges.length && random() < 0.6) {
			// A date on the day the clocks change, or any time then
			const change = clockChanges[Math.floor(random() * clockChanges.length)];
			const around = change + random() * 1.5 * DAY;
			near = points.find((t) => t > around) || Math.floor(around);
		}
		const t = near + [-HOUR, -1, 0, 1, 600000, HOUR][Math.floor(random() * 6)];
		if (t >= end) {
			continue;
		}
		const next = recurrenceNextInZone(series, t);
		const later = expected.find((d) => d.at > t);
		if (!later || later.at < end) {
			same(
				!later && next && next.instant >= end ? undefined : read(next),
				write(later),
				name("next after", t),
			);
		}
		if (next) {
			same(
				next.start,
				localDateTimeFromInstant(next.instant, zone),
				name("start of", t),
			);
		}
		same(
			read(recurrencePreviousInZone(series, t)),
			write(expected.filter((d) => d.at < t).pop()),
			name("previous before", t),
		);
		const before = Math.min(end, t + Math.floor(random() * 40 * DAY));
		same(
			recurrenceBetweenInZone(series, { from: t, before }).map(read),
			expected.filter((d) => d.at >= t && d.at < before).map(write),
			name("between", t, before),
		);
		const count = Math.floor(random() * 12);
		const counted = recurrenceBetweenInZone(series, { from: t, count });
		same(
			counted.filter((d) => d.instant < end).map(read),
			expected
				.filter((d) => d.at >= t && d.at < end)
				.slice(0, count)
				.map(write),
			name(`the first ${count} from`, t),
		);
	}
};

/**
 * Compares what the library finds in a series with the slow list, without a zone and then, if it
 * starts at a time, in one: first as it is, and then with some dates added, removed and moved.
 * Throws if anything differs. Gives how many dates there were.
 */
export const compare = (
	series: RandomSeries,
	zone: string,
	random: Random,
): number => {
	const { start, rule, horizon } = series;
	const walls = slowDates(wall(start), isDay(start), rule, horizon);
	for (const changes of [
		{ added: [], removed: [], moved: [] },
		randomChanges(walls, series, zone, random),
	]) {
		compareDates(series, walls, changes, random);
		if (!isDay(start)) {
			compareInZone(start, series, walls, changes, zone, random);
		}
	}
	return walls.length;
};

// The comparisons draw from the same stream as the rules. Visit each series
// here so the conformance generator sees exactly the same sample.
export const compareSample = (
	visit?: (series: RandomSeries, zone: string) => void,
): number => {
	const rng = new RNG("recurrence");
	const random = () => rng.rand();
	let dates = 0;
	for (let i = 0; i < 40; i++) {
		const zone = ZONES[i % ZONES.length];
		const series = randomSeries(zone, random);
		visit?.(series, zone);
		dates += compare(series, zone, random);
	}
	return dates;
};
