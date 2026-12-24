import { day, dayToString } from '@billie-coop/hereabouts/datetime';
import { recurrenceBetween, recurrenceSeries } from '@billie-coop/hereabouts/recurrence';

const swimmingClass = recurrenceSeries({
  start: day(2027, 1, 5),
  rule: { frequency: 'weekly' },
  removed: ['2027-01-12'], // cancelled
  moved: { '2027-01-19': day(2027, 1, 20) }, // on Wednesday instead
  added: [day(2027, 1, 23)], // an extra one on Saturday
});

// Your own data, kept under the date's id
const notes: { [id: string]: string } = { '2027-01-19': 'Bring a towel' };

const january = { from: day(2027, 1, 1), before: day(2027, 2, 1) };
recurrenceBetween(swimmingClass, january).map((date) => ({
  id: date.id,
  on: dayToString(date.start),
  note: notes[date.id],
}));
// [
//   { id: '2027-01-05', on: '2027-01-05', note: undefined },
//   { id: '2027-01-19', on: '2027-01-20', note: 'Bring a towel' },
//   { id: '2027-01-23', on: '2027-01-23', note: undefined },
//   { id: '2027-01-26', on: '2027-01-26', note: undefined },
// ]
