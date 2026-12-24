import type { LocaleData } from "@billie-coop/hereabouts";
import type { T } from "./i18n";
import { zoneDetail } from "./pickers";
import { type SearchItem, SearchSelect } from "./SearchSelect";

/** The page's time zone, with search. */
export const ZonePicker = (props: {
	cldr: LocaleData;
	items: SearchItem[];
	value: string;
	onChange: (zone: string) => void;
	t: T;
}) => (
	<SearchSelect
		label={props.t("Time zone")}
		placeholder={props.t("Search time zones")}
		empty={(query) => props.t("No matches for “{query}”", { query })}
		value={props.value}
		onChange={props.onChange}
		items={props.items}
		detail={(item) => (
			<div dir="auto">{zoneDetail(props.cldr, item.value)}</div>
		)}
		className="min-w-0"
	/>
);
