import { day } from '@billie-coop/hereabouts/datetime';
import { isRecurrenceRule, recurrenceNext, recurrenceRule } from '@billie-coop/hereabouts/recurrence';

const rent = {
  start: day(2027, 1, 1),
  rule: recurrenceRule({ frequency: 'monthly' }),
  removed: ['2027-02-01'],
};

const text = JSON.stringify(rent);
// '{"start":{"year":2027,"month":1,"day":1},"rule":{"frequency":"monthly"},"removed":["2027-02-01"]}'

const saved = JSON.parse(text);
isRecurrenceRule(saved.rule);
// true
recurrenceNext(saved, day(2027, 1, 1));
// { id: '2027-03-01', start: { year: 2027, month: 3, day: 1 } }
