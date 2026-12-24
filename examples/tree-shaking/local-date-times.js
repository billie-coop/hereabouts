// 2.x: local date-times, nth weekdays and week numbers, from @billie-coop/hereabouts/datetime.
// No zone is used, so there should be no time zone data in the bundle.
import {
	dayFromWeekOfYear,
	dayNthWeekdayOf,
	dayToString,
	dayWeekOfYear,
	localDateTimeAdd,
	localDateTimeCompare,
	localDateTimeFromString,
	localDateTimeToString,
	weeksInYear,
} from "@billie-coop/hereabouts/datetime";

const start = localDateTimeFromString("2026-12-15T23:30");
const end = localDateTimeAdd(start, { minutes: 45 });
console.log(localDateTimeToString(end), localDateTimeCompare(start, end));
console.log(dayToString(dayNthWeekdayOf(start.day, -1, 6, "month")));

const { year, week } = dayWeekOfYear(start.day);
console.log(year, week, weeksInYear(year));
console.log(dayToString(dayFromWeekOfYear({ year, week })));
