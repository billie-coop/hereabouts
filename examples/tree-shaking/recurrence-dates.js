// 2.x: the dates of a recurrence rule, from @billie-coop/hereabouts/recurrence. No zone is used, so
// there should be no time zone data in the bundle.
import { day, dayToString } from "@billie-coop/hereabouts/datetime";
import {
	recurrenceBetween,
	recurrenceNext,
	recurrencePrevious,
} from "@billie-coop/hereabouts/recurrence";

const rent = {
	start: day(2026, 1, 31),
	rule: { frequency: "monthly", byMonthDay: [-1] },
};
const today = day(2026, 12, 24);
console.log(dayToString(recurrenceNext(rent, today).start));
console.log(dayToString(recurrencePrevious(rent, today).start));
console.log(
	recurrenceBetween(rent, { from: rent.start, before: today }).length,
);
