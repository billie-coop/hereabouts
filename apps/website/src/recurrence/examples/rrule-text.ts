import { day, localDateTime, timeOfDay } from '@billie-coop/hereabouts/datetime';
import {
  recurrenceRuleFromString,
  recurrenceRuleParse,
  recurrenceRuleToString,
  recurrenceRuleToStringInZone,
} from '@billie-coop/hereabouts/recurrence';

recurrenceRuleToString({ frequency: 'monthly', byMonthDay: [-1] });
// 'FREQ=MONTHLY;BYMONTHDAY=-1'

recurrenceRuleFromString('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH');
// { frequency: 'weekly', interval: 2, byDay: [{ day: 'tu' }, { day: 'th' }] }

recurrenceRuleParse('every other Tuesday');
// undefined

// With a time zone, the text has the end in UTC
const until = localDateTime(day(2027, 3, 30), timeOfDay(9));
recurrenceRuleToStringInZone({ frequency: 'weekly', until }, 'America/New_York');
// 'FREQ=WEEKLY;UNTIL=20270330T130000Z'
