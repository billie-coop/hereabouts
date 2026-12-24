import {
  day,
  dayStartInstant,
  instantToString,
  localDateTime,
  localDateTimeToString,
  timeOfDay,
} from '@billie-coop/hereabouts/datetime';
import {
  recurrenceBetweenInZone,
  recurrenceNextInZone,
  recurrenceRule,
} from '@billie-coop/hereabouts/recurrence';

const teamMeeting = {
  start: localDateTime(day(2027, 3, 2), timeOfDay(9)),
  rule: recurrenceRule({ frequency: 'weekly' }),
  zone: 'America/New_York',
};

const dates = recurrenceBetweenInZone(teamMeeting, {
  from: dayStartInstant(day(2027, 3, 1), teamMeeting.zone),
  before: dayStartInstant(day(2027, 3, 22), teamMeeting.zone),
});
dates.map((date) => localDateTimeToString(date.start));
// ['2027-03-02T09:00:00', '2027-03-09T09:00:00', '2027-03-16T09:00:00']
dates.map((date) => instantToString(date.instant));
// ['2027-03-02T14:00:00.000Z', '2027-03-09T14:00:00.000Z', '2027-03-16T13:00:00.000Z']

const now = Date.UTC(2027, 2, 10); // in an app, Date.now()
recurrenceNextInZone(teamMeeting, now);
// {
//   id: '2027-03-16T09:00:00',
//   start: {
//     day: { year: 2027, month: 3, day: 16 },
//     time: { hour: 9, minute: 0, second: 0, millis: 0 },
//   },
//   instant: 1805202000000,
// }
