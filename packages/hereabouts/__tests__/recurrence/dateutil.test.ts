import {
	localDateTimeFromString,
	localDateTimeToString,
} from "../../src/datetime";
import { recurrenceNext, recurrenceRuleFromString } from "../../src/recurrence";
import { DATEUTIL_CASES } from "./dateutil-cases";

/** `19970902T090000`, as in calendar files. */
const read = (s: string) =>
	localDateTimeFromString(
		s.replace(/^(....)(..)(..T..)(..)(..)$/, "$1-$2-$3:$4:$5"),
	);

const cases = DATEUTIL_CASES.trim()
	.split("\n")
	.map((line) => line.split("|").map((s) => s.trim()));

/**
 * dateutil fills in less from the start than RFC 5545 and RFC 8984 say to, so these have other
 * dates here.
 */
const DIFFERENT: { [name: string]: string } = {
	// No month: it's the start's, September. dateutil uses every month.
	YearlyByMonthDay: "19970902T090000 19970903T090000 19980901T090000",
	YearlyByMonthDayAndWeekDay: "19970902T090000 19980901T090000 19980903T090000",
	// For the same reason there are two dates in a year here, so no third one to pick.
	YearlyBySetPos: "19970902T090000",
	// No weekday: it's the start's, Tuesday. dateutil uses all seven.
	YearlyByWeekNo: "19970902T090000 19980512T090000 19990518T090000",
};

test("all the cases are there", () => {
	expect(cases).toHaveLength(160);
});

test.each(cases)("%s: %s %s", (name, start, text, theirs = "") => {
	const rule = recurrenceRuleFromString(text);
	let expected = (DIFFERENT[name] || theirs).split(" ").filter((s) => s);
	let { count } = rule;
	// The start is always the first date here, and a count includes it. dateutil leaves it out
	// when it doesn't fit the rule, or is after the until.
	if (expected[0] !== start) {
		expected = [start, ...expected];
		count = count && count + 1;
	}

	const series = { start: read(start), rule: { ...rule, count } };
	const dates: string[] = [];
	let next = recurrenceNext(series, read("00000101T000000"));
	while (next) {
		dates.push(localDateTimeToString(next.start).replace(/[-:]/g, ""));
		next = recurrenceNext(series, next.start);
	}
	expect(dates).toEqual(expected);
});
