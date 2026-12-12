import { tzFromUTC, tzFromWall, tzZoneIds } from '../../src/timezone';

// The data has each zone's transitions up to 2037; later years come from the zone's rule.

const HOUR = 3600000;
const DAY = 24 * HOUR;

const offset = (zone: string, utc: number) => tzFromUTC(zone, utc)!.offset / HOUR;

test('New York keeps daylight time after 2037', () => {
  expect(offset('America/New_York', Date.UTC(2037, 6, 1, 16))).toEqual(-4);
  expect(offset('America/New_York', Date.UTC(2038, 6, 1, 16))).toEqual(-4);
  expect(offset('America/New_York', Date.UTC(2040, 6, 1, 16))).toEqual(-4);
  expect(offset('America/New_York', Date.UTC(2040, 0, 1, 16))).toEqual(-5);
  expect(tzFromUTC('America/New_York', Date.UTC(2040, 6, 1, 16))!.abbr).toEqual('EDT');
  expect(offset('America/New_York', Date.UTC(2999, 6, 1, 16))).toEqual(-4);
});

test('transitions after 2037 happen at the rule times', () => {
  // New York, 2040: second Sunday of March at 2:00 EST, first Sunday of November at 2:00 EDT.
  const start = Date.UTC(2040, 2, 11, 7);
  expect(offset('America/New_York', start - 1)).toEqual(-5);
  expect(offset('America/New_York', start)).toEqual(-4);
  const end = Date.UTC(2040, 10, 4, 6);
  expect(offset('America/New_York', end - 1)).toEqual(-4);
  expect(offset('America/New_York', end)).toEqual(-5);

  // Sydney (southern hemisphere): daylight time ends first Sunday of April at 3:00 AEDT.
  const sydney = Date.UTC(2041, 3, 7, 3 - 11);
  expect(offset('Australia/Sydney', sydney - 1)).toEqual(11);
  expect(offset('Australia/Sydney', sydney)).toEqual(10);

  // Dublin's winter time is its daylight time (negative DST).
  expect(offset('Europe/Dublin', Date.UTC(2050, 0, 15))).toEqual(0);
  expect(offset('Europe/Dublin', Date.UTC(2050, 6, 15))).toEqual(1);

  // Lord Howe's daylight time is half an hour.
  expect(offset('Australia/Lord_Howe', Date.UTC(2050, 0, 15))).toEqual(11);
  expect(offset('Australia/Lord_Howe', Date.UTC(2050, 6, 15))).toEqual(10.5);
});

test('wall times after 2037 resolve across the gap and the overlap', () => {
  const ny = 'America/New_York';
  // Before and after the gap on March 11, 2040.
  let [utc, info] = tzFromWall(ny, Date.UTC(2040, 2, 11, 1, 30))!;
  expect([utc, info.offset / HOUR]).toEqual([Date.UTC(2040, 2, 11, 6, 30), -5]);
  [utc, info] = tzFromWall(ny, Date.UTC(2040, 2, 11, 3, 30))!;
  expect([utc, info.offset / HOUR]).toEqual([Date.UTC(2040, 2, 11, 7, 30), -4]);
  // In the gap, 2:30 becomes 3:30 daylight time.
  [utc, info] = tzFromWall(ny, Date.UTC(2040, 2, 11, 2, 30))!;
  expect([utc, info.offset / HOUR]).toEqual([Date.UTC(2040, 2, 11, 7, 30), -4]);
  // In the overlap on November 4, 2040, 1:30 is the earlier, daylight time one.
  [utc, info] = tzFromWall(ny, Date.UTC(2040, 10, 4, 1, 30))!;
  expect([utc, info.offset / HOUR]).toEqual([Date.UTC(2040, 10, 4, 5, 30), -4]);
  // Summer, well away from any transition.
  [utc, info] = tzFromWall(ny, Date.UTC(2050, 6, 1, 12))!;
  expect([utc, info.offset / HOUR]).toEqual([Date.UTC(2050, 6, 1, 16), -4]);
});

const intlOffsets = (zone: string) => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' });
  return (utc: number): number => {
    const name = f.formatToParts(utc).find((p) => p.type === 'timeZoneName')!.value;
    const m = /GMT(?:([+-])(\d\d):(\d\d))?/.exec(name)!;
    return m[1] === undefined ? 0 : (m[1] === '-' ? -1 : 1) * (Number(m[2]) + Number(m[3]) / 60);
  };
};

// Every tenth day of a year, at noon UTC.
const samples = (year: number): number[] => {
  const r: number[] = [];
  for (let t = Date.UTC(year, 0, 1, 12); t < Date.UTC(year + 1, 0, 1); t += 10 * DAY) {
    r.push(t);
  }
  return r;
};

test('offsets after 2037 match Intl for every zone', () => {
  let compared = 0;
  for (const zone of tzZoneIds()) {
    let intl: (utc: number) => number;
    try {
      intl = intlOffsets(zone);
    } catch {
      continue; // zone unknown to this runtime's ICU
    }
    // Compare only zones whose 2037 offsets agree, so a runtime with older tz data than ours
    // doesn't fail the test for a zone whose rules have since changed.
    if (samples(2037).some((t) => offset(zone, t) !== intl(t))) {
      continue;
    }
    for (const year of [2038, 2039, 2045, 2060, 2099]) {
      for (const t of samples(year)) {
        expect([zone, t, offset(zone, t)]).toEqual([zone, t, intl(t)]);
      }
    }
    compared++;
  }
  expect(compared).toBeGreaterThan(300);
});
