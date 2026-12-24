import { day } from '@billie-coop/hereabouts/datetime';
import {
  isRecurrenceSeries,
  recurrenceNext,
  recurrenceSeries,
} from '@billie-coop/hereabouts/recurrence';

const rent = recurrenceSeries({
  start: day(2027, 1, 1),
  rule: { frequency: 'monthly' },
  removed: ['2027-02-01'],
});

const text = JSON.stringify(rent);
// '{"start":{"year":2027,"month":1,"day":1},"rule":{"frequency":"monthly"},"removed":["2027-02-01"]}'

const saved = JSON.parse(text);
isRecurrenceSeries(saved);
// true
recurrenceNext(saved, day(2027, 1, 1));
// { id: '2027-03-01', start: { year: 2027, month: 3, day: 1 } }
