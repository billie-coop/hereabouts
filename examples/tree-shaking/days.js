// 2.x: day math only, from @billie-coop/hereabouts/datetime. No time zone data.
import {
	dayAdd,
	dayFromString,
	dayToString,
	dayUntil,
} from "@billie-coop/hereabouts/datetime";

const due = dayAdd(dayFromString("2026-01-31"), { months: 1 });
console.log(dayToString(due));
console.log(dayUntil(dayFromString("2026-01-31"), due));
