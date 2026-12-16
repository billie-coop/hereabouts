import type { CalendarType } from "../../../src/core";
import {
	getCalendarFormatter,
	selectCalendar,
} from "../../../src/core/internals/calendars/internal";
import { languageBundle } from "../_helpers";

test("calendar lookup", () => {
	const formatter = getCalendarFormatter(
		languageBundle("en"),
		"x" as CalendarType,
	);
	console.log(formatter);
});

test("select calendar", () => {
	const bundle = languageBundle("und-TH");
	console.log(bundle.languageRegion);
	const cal = selectCalendar(bundle);
	expect(cal).toEqual("buddhist");
});
