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
	recurrenceNext,
	recurrenceNextInZone,
	recurrencePrevious,
	recurrencePreviousInZone,
	type RecurrenceRule,
	recurrenceRuleToString,
} from "../../src/recurrence";
import { slowDates } from "./slow";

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

const same = (a: unknown, b: unknown, what: () => string): void => {
	const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
	if (x !== y) {
		throw new Error(`${what()}\nlibrary: ${x}\nslow:    ${y}`);
	}
};

const iso = (t: number | undefined) =>
	t === undefined ? t : new Date(t).toISOString().slice(0, 23);

/** Without a zone, at points on, next to and between the dates. */
const compareDates = (
	{ start, rule, horizon }: RandomSeries,
	expected: number[],
	random: Random,
): void => {
	const wholeDays = isDay(start);
	const first = wall(start);
	const name =
		(what: string, ...points: number[]) =>
		() =>
			`${what} ${points.map(iso).join(" ")} of ${recurrenceRuleToString(rule)} from ${iso(first)}`;

	const point = (t: number) =>
		wholeDays ? dayFromEpochDay(t / DAY) : local(t);
	const step = wholeDays ? DAY : 1;
	const series = { start, rule };
	const at = (d: { start: Day | LocalDateTime } | undefined) =>
		d && wall(d.start);

	const somewhere = () => {
		if (random() < 0.6) {
			const near = expected[Math.floor(random() * expected.length)];
			return near + (Math.floor(random() * 3) - 1) * step;
		}
		const t = first - 40 * DAY + random() * (horizon - first + 40 * DAY);
		return Math.floor(t / step) * step;
	};

	for (let i = 0; i < 5; i++) {
		const t = somewhere();
		const next = at(recurrenceNext(series, point(t)));
		const later = expected.find((d) => d > t);
		// The slow list ends at the horizon. The next date can be after that.
		same(
			later === undefined && next! > horizon ? undefined : next,
			later,
			name("next after", t),
		);
		same(
			at(recurrencePrevious(series, point(t))),
			expected.filter((d) => d < t).pop(),
			name("previous before", t),
		);
		const [from, before] = [t, somewhere()];
		same(
			recurrenceBetween(series, {
				from: point(from),
				before: point(before),
			}).map(at),
			expected.filter((d) => d >= from && d < before),
			name("between", from, before),
		);
	}
};

/** The same in a zone. */
const compareInZone = (
	start: LocalDateTime,
	{ rule, horizon }: RandomSeries,
	walls: number[],
	zone: string,
	random: Random,
): void => {
	const expected = [
		...new Set(walls.map((t) => localDateTimeToInstant(local(t), zone))),
	].sort((a, b) => a - b);
	const name =
		(what: string, ...points: number[]) =>
		() =>
			`${what} ${points.map(iso).join("Z ")}Z in ${zone} of ${recurrenceRuleToString(rule)} from ${iso(wall(start))}`;
	const series = { start, rule, zone };
	// Every date before this is in the list, even if a clock change moves some that are after the
	// horizon to before it.
	const quarter = 900000;
	let end = Infinity;
	for (let t = horizon; t <= horizon + DAY; t += quarter) {
		end = Math.min(end, localDateTimeToInstant(local(t), zone) - quarter);
	}

	const changes = CHANGES[zone].filter((t) => t > expected[0] - DAY && t < end);

	for (let i = 0; i < 8; i++) {
		let near = expected[Math.floor(random() * expected.length)];
		if (changes.length && random() < 0.6) {
			// A date on the day the clocks change, or any time then
			const change = changes[Math.floor(random() * changes.length)];
			const around = change + random() * 1.5 * DAY;
			near = expected.find((d) => d > around) || Math.floor(around);
		}
		const t = near + [-HOUR, -1, 0, 1, 600000, HOUR][Math.floor(random() * 6)];
		if (t >= end) {
			continue;
		}
		const next = recurrenceNextInZone(series, t);
		const later = expected.find((d) => d > t);
		if (later === undefined || later < end) {
			same(
				later === undefined && next && next.instant >= end
					? undefined
					: next && next.instant,
				later,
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
		const previous = recurrencePreviousInZone(series, t);
		same(
			previous && previous.instant,
			expected.filter((d) => d < t).pop(),
			name("previous before", t),
		);
		const before = Math.min(end, t + Math.floor(random() * 40 * DAY));
		same(
			recurrenceBetweenInZone(series, { from: t, before }).map(
				(d) => d.instant,
			),
			expected.filter((d) => d >= t && d < before),
			name("between", t, before),
		);
	}
};

/**
 * Compares what the library finds in a series with the slow list, without a zone and then, if it
 * starts at a time, in one. Throws if anything differs. Gives how many dates there were.
 */
export const compare = (
	series: RandomSeries,
	zone: string,
	random: Random,
): number => {
	const { start, rule, horizon } = series;
	const walls = slowDates(wall(start), isDay(start), rule, horizon);
	compareDates(series, walls, random);
	if (!isDay(start)) {
		compareInZone(start, series, walls, zone, random);
	}
	return walls.length;
};
