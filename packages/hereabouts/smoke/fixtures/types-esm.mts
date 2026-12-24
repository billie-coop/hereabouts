import {
	createFramework,
	type Decimal,
	formatDecimal,
	type LocaleData,
	loadLocale,
} from "@billie-coop/hereabouts";
import de from "@billie-coop/hereabouts/data/de";
import {
	type Day,
	dayAdd,
	dayFromString,
} from "@billie-coop/hereabouts/datetime";
import { decimal, decimalAdd } from "@billie-coop/hereabouts/decimal";
import { parseLanguageTag } from "@billie-coop/hereabouts/language-tag";
import { localeFlag } from "@billie-coop/hereabouts/locale";
import { createLocaleMatcher } from "@billie-coop/hereabouts/locale-matcher";
import {
	createTranslator,
	translate,
} from "@billie-coop/hereabouts/messageformat";
import { getPluralRules } from "@billie-coop/hereabouts/plurals";
import {
	recurrenceNext,
	type RecurrenceRule,
	recurrenceRuleToString,
} from "@billie-coop/hereabouts/recurrence";
import { setTimeZoneData, tzZoneIds } from "@billie-coop/hereabouts/timezone";
import { convertUnits } from "@billie-coop/hereabouts/unit-converter";

const sum: Decimal = decimalAdd(decimal("0.1"), "0.2");
const due: Day | undefined = dayFromString("2026-01-31");
const weekly: RecurrenceRule = { frequency: "weekly", until: due };
const next: Day | undefined =
	due && recurrenceNext({ start: due, rule: weekly }, due)?.start;
const nextId: string | undefined =
	due &&
	recurrenceNext(
		{ start: due, rule: weekly, added: [due], removed: ["2026-02-07"] },
		due,
	)?.id;
const en = {
	"{n} items": "{n, plural, one {# item} other {# items}}",
	Save: "Save",
};
const t = createTranslator({ source: en, catalogs: {} });
const s: string = translate(t, "en", "{n} items", { n: 2 });
// @ts-expect-error: placeholders are type-checked
translate(t, "en", "{n} items");
const fw = createFramework({ data: [de] });
const fmt = (l: LocaleData) => formatDecimal(l, sum);
export const all = [
	due && dayAdd(due, { days: 1 }),
	recurrenceRuleToString(weekly),
	next,
	nextId,
	s,
	fw,
	fmt,
	loadLocale,
	setTimeZoneData,
	tzZoneIds,
	convertUnits,
	getPluralRules,
	parseLanguageTag,
	localeFlag,
	createLocaleMatcher,
];
