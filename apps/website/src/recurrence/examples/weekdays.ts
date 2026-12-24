import { day } from '@billie-coop/hereabouts/datetime';
import { recurrenceBetween, recurrenceRule } from '@billie-coop/hereabouts/recurrence';

const yogaClass = {
  start: day(2027, 1, 5),
  rule: recurrenceRule({
    frequency: 'weekly',
    interval: 2,
    byDay: [{ day: 'tu' }, { day: 'th' }],
  }),
};

recurrenceBetween(yogaClass, { from: yogaClass.start, count: 4 }).map((date) => date.id);
// ['2027-01-05', '2027-01-07', '2027-01-19', '2027-01-21']
