import { localDateTimeToString } from "../../src/datetime";
import { recurrenceNext } from "../../src/recurrence";
import { cases, dateutilSeries, read } from "./dateutil-series";

test("all the cases are there", () => {
	expect(cases).toHaveLength(160);
});

test.each(cases)("%s: %s %s", (name, start, text, theirs = "") => {
	const { series, expected } = dateutilSeries(name, start, text, theirs);
	const dates: string[] = [];
	let next = recurrenceNext(series, read("00000101T000000"));
	while (next) {
		dates.push(localDateTimeToString(next.start).replace(/[-:]/g, ""));
		next = recurrenceNext(series, next.start);
	}
	expect(dates).toEqual(expected);
});
