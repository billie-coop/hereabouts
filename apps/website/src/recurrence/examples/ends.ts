import { day } from '@billie-coop/hereabouts/datetime';
import {
  recurrenceBetween,
  recurrenceNext,
  recurrenceRule,
} from '@billie-coop/hereabouts/recurrence';

const start = day(2027, 1, 5);
const thisYear = { from: day(2027, 1, 1), before: day(2028, 1, 1) };

const untilADay = {
  start,
  rule: recurrenceRule({ frequency: 'weekly', until: day(2027, 1, 26) }),
};
recurrenceBetween(untilADay, thisYear).map((date) => date.id);
// ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26']

const threeTimes = {
  start,
  rule: recurrenceRule({ frequency: 'weekly', count: 3 }),
};
recurrenceBetween(threeTimes, thisYear).map((date) => date.id);
// ['2027-01-05', '2027-01-12', '2027-01-19']

recurrenceNext(threeTimes, day(2027, 1, 19));
// undefined
