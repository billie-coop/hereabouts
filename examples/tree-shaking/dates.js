// 2.x: date formatting only, using the functions directly.
import {
	createFramework,
	formatDate,
	loadLocale,
} from "@billie-coop/hereabouts";

// The long time format shows the zone's name ('EST'), from the time-zone-names section.
const framework = createFramework({
	data: [
		globalThis.localeData("en"),
		globalThis.localeData("en/time-zone-names"),
	],
});
const en = loadLocale(framework, "en");

const date = {
	date: Date.UTC(2026, 10, 1, 15, 30),
	zoneId: "America/New_York",
};
console.log(formatDate(en, date, { datetime: "long" }));
console.log(formatDate(en, date, { skeleton: "yMMMEd" }));
