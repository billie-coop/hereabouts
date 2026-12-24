import {
	type Day,
	dayAdd,
	dayCompare,
	dayDaysInMonth,
	dayOfWeek,
	dayParse,
	dayStartInstant,
	dayToString,
	type Instant,
	isDay,
	isLocalDateTime,
	type LocalDateTime,
	localDateTime,
	localDateTimeCompare,
	localDateTimeParse,
	localDateTimeToString,
	type TimeOfDay,
	timeOfDay,
} from "@billie-coop/hereabouts/datetime";
import {
	type RecurrenceChanges,
	type RecurrenceRule,
	type RecurrenceSeries,
	type RecurrenceSeriesInZone,
	type RecurrenceWeekday,
	recurrenceBetween,
	recurrenceBetweenInZone,
	recurrenceRuleToString,
	recurrenceRuleToStringInZone,
} from "@billie-coop/hereabouts/recurrence";
import { q } from "../ui";

/**
 * What's chosen in the live example of repeating dates, the dates it gives, and the code that
 * gives them. `choices.test.ts` runs that code and compares.
 */

type When = Day | LocalDateTime;

export interface Choices extends RecurrenceChanges {
	repeats: "daily" | "weekly" | "monthly" | "yearly";
	interval: number;
	/** For a weekly rule. */
	weekdays: RecurrenceWeekday[];
	/** For a monthly rule: the start's day, the last day, or the start's weekday. */
	monthlyOn: "day" | "last-day" | "nth-weekday" | "last-weekday";
	start: Day;
	/** Left out for whole days. */
	time?: TimeOfDay;
	/** Only with a time. */
	zone?: string;
	ends?: { until: Day } | { count: number };
}

/** One line of the list: a date of the series, or a cancelled one. */
export interface ChosenDate {
	id: string;
	start: When;
	instant?: Instant;
	change?: "removed" | "moved" | "added";
}

/** How many of the rule's dates to show. */
const SHOWN = 8;

/** In the order of `dayOfWeek`, where 1 is Sunday. */
export const WEEKDAYS: RecurrenceWeekday[] = [
	"su",
	"mo",
	"tu",
	"we",
	"th",
	"fr",
	"sa",
];

export const weekdayOf = (d: Day): RecurrenceWeekday =>
	WEEKDAYS[dayOfWeek(d) - 1] as RecurrenceWeekday;

/** 2 for the second Tuesday of the month. */
export const nthOfMonth = (d: Day): number => Math.ceil(d.day / 7);

/** Whether it's the last Tuesday of the month, or the last of another weekday. */
export const isLastOfMonth = (d: Day): boolean => d.day + 7 > dayDaysInMonth(d);

const at = (d: Day, time: TimeOfDay | undefined): When =>
	time ? localDateTime(d, time) : d;

export const dayOf = (when: When): Day => (isDay(when) ? when : when.day);

/** The id of a date that hasn't moved: the date as text. */
const idOf = (when: When): string =>
	isDay(when) ? dayToString(when) : localDateTimeToString(when);

const dateOfId = (id: string): When =>
	(dayParse(id) ?? localDateTimeParse(id)) as When;

const compare = (a: When, b: When): number =>
	isDay(a) || isDay(b)
		? dayCompare(dayOf(a), dayOf(b))
		: localDateTimeCompare(a, b);

const byDayOf = (c: Choices): RecurrenceRule["byDay"] => {
	const own = weekdayOf(c.start);
	if (c.repeats === "weekly") {
		// The start's own weekday needs no byDay.
		return !c.weekdays.length || c.weekdays.join() === own
			? undefined
			: c.weekdays.map((d) => ({ day: d }));
	}
	if (c.repeats === "monthly" && c.monthlyOn.endsWith("weekday")) {
		const nthOfPeriod =
			c.monthlyOn === "last-weekday" ? -1 : nthOfMonth(c.start);
		return [{ day: own, nthOfPeriod }];
	}
	return undefined;
};

/** The rule, with only the fields it needs. */
export const ruleOf = (c: Choices): RecurrenceRule => {
	const byDay = byDayOf(c);
	const lastDay = c.repeats === "monthly" && c.monthlyOn === "last-day";
	return {
		frequency: c.repeats,
		...(c.interval !== 1 && { interval: c.interval }),
		...(byDay && { byDay }),
		...(lastDay && { byMonthDay: [-1] }),
		...c.ends,
	};
};

/** The changes that aren't empty. */
const changesOf = ({
	removed = [],
	moved = {},
	added = [],
}: Choices): RecurrenceChanges => ({
	...(removed.length && { removed }),
	...(Object.keys(moved).length && { moved }),
	...(added.length && { added }),
});

/** Without the zone and the changes: what the rule alone gives, by the clock. */
const ruleSeriesOf = (c: Choices): RecurrenceSeries => ({
	start: at(c.start, c.time),
	rule: ruleOf(c),
});

/** Without the zone. */
const seriesOf = (c: Choices): RecurrenceSeries => ({
	...ruleSeriesOf(c),
	...changesOf(c),
});

/** The start of a day, as something to look from. */
const startOf = (c: Choices, d: Day): When => at(d, c.time && timeOfDay(0));

const isInZone = (c: Choices): c is Choices & { zone: string } =>
	Boolean(c.time && c.zone);

/** Where to look: from the first date, for enough dates to have every changed one. */
const rangeOf = (c: Choices): { from: Day; count: number } => {
	const { removed = [], moved = {}, added = [] } = c;
	const days = [
		c.start,
		...[...removed.map(dateOfId), ...Object.values(moved), ...added].map(dayOf),
	].sort(dayCompare);
	const from = days[0] as Day;
	const last = days[days.length - 1] as Day;
	const upToLast = recurrenceBetween(seriesOf(c), {
		from: startOf(c, from),
		before: startOf(c, dayAdd(last, { days: 1 })),
	});
	return { from, count: Math.max(SHOWN, upToLast.length) };
};

/** The dates to show, in order, with the cancelled ones where they were. */
export const datesOf = (c: Choices): ChosenDate[] => {
	const { from, count } = rangeOf(c);
	const series = seriesOf(c);
	const dates: ChosenDate[] = isInZone(c)
		? recurrenceBetweenInZone(
				{ ...series, zone: c.zone } as RecurrenceSeriesInZone,
				{ from: dayStartInstant(from, c.zone), count },
			)
		: recurrenceBetween(series, { from: startOf(c, from), count });
	const added = new Set(c.added?.map(idOf));
	const changeOf = (id: string): ChosenDate["change"] =>
		added.has(id) ? "added" : c.moved?.[id] ? "moved" : undefined;
	return [
		...dates.map((d) => ({ ...d, change: changeOf(d.id) })),
		...(c.removed ?? []).map((id) => ({
			id,
			start: dateOfId(id),
			change: "removed" as const,
		})),
	].sort((a, b) => compare(a.start, b.start) || (a.id < b.id ? -1 : 1));
};

// Changing single dates

const isAdded = (c: Choices, id: string): boolean =>
	(c.added ?? []).some((d) => idOf(d) === id);

const withoutKey = <T>(o: { readonly [k: string]: T }, key: string) =>
	Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

/** Back to how the rule has it. An added date goes away. */
export const restoreDate = (c: Choices, id: string): Choices => ({
	...c,
	removed: c.removed?.filter((r) => r !== id),
	moved: withoutKey(c.moved ?? {}, id),
	added: c.added?.filter((d) => idOf(d) !== id),
});

export const cancelDate = (c: Choices, id: string): Choices => {
	const rest = restoreDate(c, id);
	return isAdded(c, id)
		? rest
		: { ...rest, removed: [...(rest.removed ?? []), id].sort() };
};

export const addDate = (c: Choices, d: Day, time?: TimeOfDay): Choices => {
	const when = at(d, c.time && (time ?? c.time));
	const id = idOf(when);
	// The rule may have it already, cancelled or moved: then that's the date to put back.
	const rest = restoreDate(c, id);
	return ruleHas(c, id)
		? rest
		: { ...rest, added: [...(rest.added ?? []), when].sort(compare) };
};

export const moveDate = (
	c: Choices,
	id: string,
	d: Day,
	time?: TimeOfDay,
): Choices => {
	const rest = restoreDate(c, id);
	if (isAdded(c, id)) return addDate(rest, d, time);
	const to = at(d, c.time && (time ?? c.time));
	return idOf(to) === id
		? rest
		: { ...rest, moved: { ...rest.moved, [id]: to } };
};

const ruleHas = (c: Choices, id: string): boolean => {
	const from = dateOfId(id);
	if (isDay(from) === Boolean(c.time)) return false;
	const [first] = recurrenceBetween(ruleSeriesOf(c), { from, count: 1 });
	return first?.id === id;
};

/**
 * After the rule or the start changed: only the changes that still do something. Added dates stay,
 * unless the series went from whole days to times or back.
 */
export const keepChanges = (c: Choices): Choices => {
	try {
		return {
			...c,
			removed: c.removed?.filter((id) => ruleHas(c, id)),
			moved: Object.fromEntries(
				Object.entries(c.moved ?? {}).filter(([id]) => ruleHas(c, id)),
			),
			added: c.added?.filter(
				(d) => isDay(d) !== Boolean(c.time) && !ruleHas(c, idOf(d)),
			),
		};
	} catch {
		// The rule isn't valid. The example says so, and nothing is lost.
		return c;
	}
};

// The code

const WIDTH = 62;

/** A value as code, on one line when it fits. */
const print = (v: unknown, indent = ""): string => {
	if (typeof v === "string") return q(v);
	if (isDay(v)) return `day(${v.year}, ${v.month}, ${v.day})`;
	if (isLocalDateTime(v)) {
		const { hour, minute } = v.time;
		const time = minute ? `${hour}, ${minute}` : `${hour}`;
		return `localDateTime(${print(v.day)}, timeOfDay(${time}))`;
	}
	if (typeof v !== "object" || v === null) return String(v);
	const inner = `${indent}  `;
	const [open, close] = Array.isArray(v) ? "[]" : "{}";
	const parts = Array.isArray(v)
		? v.map((x) => print(x, inner))
		: Object.entries(v).map(
				([k, x]) => `${/^\w+$/.test(k) ? k : q(k)}: ${print(x, inner)}`,
			);
	const pad = Array.isArray(v) ? "" : " ";
	const line = `${open}${pad}${parts.join(", ")}${pad}${close}`;
	return indent.length + line.length <= WIDTH && !line.includes("\n")
		? line
		: `${open}\n${parts.map((p) => `${inner}${p},\n`).join("")}${indent}${close}`;
};

const importLine = (body: string, names: string[], path: string): string => {
	const used = names.filter((name) => body.includes(`${name}(`));
	return `import { ${used.join(", ")} } from '@billie-coop/hereabouts/${path}';`;
};

/** The code that gives the dates in the list. */
export const codeOf = (c: Choices): string => {
	const { from, count } = rangeOf(c);
	const { start } = ruleSeriesOf(c);
	const fields = [
		`start: ${print(start, "  ")}`,
		`rule: recurrenceRule(${print(ruleOf(c), "  ")})`,
		...(isInZone(c) ? [`zone: ${q(c.zone)}`] : []),
		...Object.entries(changesOf(c)).map(([k, v]) => `${k}: ${print(v, "  ")}`),
	];
	const point = isInZone(c)
		? `dayStartInstant(${print(from)}, series.zone)`
		: print(startOf(c, from));
	const find = isInZone(c) ? "recurrenceBetweenInZone" : "recurrenceBetween";
	const body = `const series = {
${fields.map((f) => `  ${f},\n`).join("")}};

const dates = ${find}(series, {
  from: ${point},
  count: ${count},
});`;
	return [
		importLine(
			body,
			["day", "dayStartInstant", "localDateTime", "timeOfDay"],
			"datetime",
		),
		importLine(body, [find, "recurrenceRule"], "recurrence"),
		"",
		body,
	].join("\n");
};

/** The rule as RRULE text, and the call that writes it. */
export const rruleOf = (c: Choices): { code: string; text: string } =>
	isInZone(c)
		? {
				code: "recurrenceRuleToStringInZone(series.rule, series.zone)",
				text: recurrenceRuleToStringInZone(ruleOf(c), c.zone),
			}
		: {
				code: "recurrenceRuleToString(series.rule)",
				text: recurrenceRuleToString(ruleOf(c)),
			};

/** Whether the series goes on after the dates in the list. */
export const goesOn = (c: Choices): boolean => {
	const { from, count } = rangeOf(c);
	const range = { from: startOf(c, from), count: count + 1 };
	return recurrenceBetween(seriesOf(c), range).length > count;
};

/** What the example starts with: every Tuesday and Thursday at 9:00, from the next Tuesday. */
export const firstChoices = (today: Day, zone: string): Choices => ({
	repeats: "weekly",
	interval: 1,
	weekdays: ["tu", "th"],
	monthlyOn: "day",
	start: dayAdd(today, { days: (3 - dayOfWeek(today) + 7) % 7 }),
	time: timeOfDay(9),
	zone,
});
