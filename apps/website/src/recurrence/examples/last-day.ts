import { day } from '@billie-coop/hereabouts/datetime';
import { recurrenceBetween, recurrenceRule } from '@billie-coop/hereabouts/recurrence';

const start = day(2027, 1, 29);
const nextThree = { from: day(2027, 2, 1), count: 3 };

const lastDay = recurrenceRule({ frequency: 'monthly', byMonthDay: [-1] });
recurrenceBetween({ start, rule: lastDay }, nextThree).map((date) => date.id);
// ['2027-02-28', '2027-03-31', '2027-04-30']

const lastFriday = recurrenceRule({
  frequency: 'monthly',
  byDay: [{ day: 'fr', nthOfPeriod: -1 }],
});
recurrenceBetween({ start, rule: lastFriday }, nextThree).map((date) => date.id);
// ['2027-02-26', '2027-03-26', '2027-04-30']
