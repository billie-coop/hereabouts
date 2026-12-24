// 2.x: recurrence rules and RRULE text, from @billie-coop/hereabouts/recurrence. No zone is used,
// so there should be no time zone data in the bundle.
import {
	recurrenceRule,
	recurrenceRuleFromString,
	recurrenceRuleToString,
} from "@billie-coop/hereabouts/recurrence";

const rule = recurrenceRule({
	frequency: "monthly",
	byDay: [{ day: "tu", nthOfPeriod: 2 }],
});
console.log(recurrenceRuleToString(rule));
console.log(
	JSON.stringify(recurrenceRuleFromString("FREQ=DAILY;UNTIL=20261231")),
);
