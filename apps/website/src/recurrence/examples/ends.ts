import { day } from '@billie-coop/hereabouts/datetime';
import {
  recurrenceBetween,
  recurrenceNext,
  recurrenceSeries,
} from '@billie-coop/hereabouts/recurrence';

const start = day(2027, 1, 5);
const nextTen = { from: start, count: 10 };

const untilADay = recurrenceSeries({
  start,
  rule: { frequency: 'weekly', until: day(2027, 1, 26) },
});
recurrenceBetween(untilADay, nextTen).map((date) => date.id);
// ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26']

const threeTimes = recurrenceSeries({
  start,
  rule: { frequency: 'weekly', count: 3 },
});
recurrenceBetween(threeTimes, nextTen).map((date) => date.id);
// ['2027-01-05', '2027-01-12', '2027-01-19']

recurrenceNext(threeTimes, day(2027, 1, 19));
// undefined
