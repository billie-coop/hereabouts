import { day } from '@billie-coop/hereabouts/datetime';
import {
  recurrenceNext,
  recurrencePrevious,
  recurrenceSeries,
} from '@billie-coop/hereabouts/recurrence';

const rent = recurrenceSeries({
  start: day(2027, 1, 1),
  rule: { frequency: 'monthly' },
});

const today = day(2027, 3, 10);

recurrenceNext(rent, today);
// { id: '2027-04-01', start: { year: 2027, month: 4, day: 1 } }

recurrencePrevious(rent, today);
// { id: '2027-03-01', start: { year: 2027, month: 3, day: 1 } }
