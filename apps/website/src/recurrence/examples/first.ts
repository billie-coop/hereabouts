import { day } from '@billie-coop/hereabouts/datetime';
import { recurrenceBetween, recurrenceSeries } from '@billie-coop/hereabouts/recurrence';

const rent = recurrenceSeries({
  start: day(2027, 1, 1),
  rule: { frequency: 'monthly' },
});

recurrenceBetween(rent, { from: day(2027, 2, 1), count: 3 });
// [
//   { id: '2027-02-01', start: { year: 2027, month: 2, day: 1 } },
//   { id: '2027-03-01', start: { year: 2027, month: 3, day: 1 } },
//   { id: '2027-04-01', start: { year: 2027, month: 4, day: 1 } },
// ]
