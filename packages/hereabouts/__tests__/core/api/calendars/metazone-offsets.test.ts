import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { dateMetaZoneId, formatDateRaw, gregorianDateFromUnixEpoch } from '../../../../src/core';
import { vectorGet } from '../../../../src/core/schema/schema/arrows';
import { calendarsApi } from '../../_helpers';

const CLDR_VERSION: string = JSON.parse(
  readFileSync(
    path.join(__dirname, '..', '..', '..', '..', '..', 'cldr-compiler', 'package.json'),
    'utf8',
  ),
).cldrversion;

const METAZONES_JSON = path.join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  '..',
  'cldr-compiler',
  '.cldr',
  CLDR_VERSION,
  'supplemental',
  'metaZones.json',
);

interface Range {
  zoneId: string;
  mzone: string;
  from: number;
  to: number;
  std: number;
  dst: number;
}

const date = (raw: string | undefined, dflt: number): number =>
  raw === undefined ? dflt : Date.parse(`${raw.replace(' ', 'T')}Z`);

/** Offset in minutes: "-08", "+05:30". */
const offset = (raw: string): number => {
  const [h, m = '0'] = raw.slice(1).split(':');
  const minutes = Number(h) * 60 + Number(m);
  return raw[0] === '-' ? -minutes : minutes;
};

/** Every usesMetazone range of every zone that gives _stdOffset and _dstOffset. */
const rangesWithOffsets = (json: any): Range[] => {
  const res: Range[] = [];
  const walk = (node: any, id: string[]) => {
    if (!Array.isArray(node)) {
      for (const k of Object.keys(node)) {
        walk(node[k], [...id, k]);
      }
      return;
    }
    for (const { usesMetazone: u } of node) {
      if (u._stdOffset !== undefined || u._dstOffset !== undefined) {
        res.push({
          zoneId: id.join('/'),
          mzone: u._mzone,
          from: date(u._from, Date.UTC(1970, 0, 1)),
          to: date(u._to, Date.UTC(2031, 0, 1)),
          std: offset(u._stdOffset),
          dst: offset(u._dstOffset),
        });
      }
    }
  };
  walk(json.supplemental.metaZones.metazoneInfo.timezone, []);
  return res;
};

// The CLDR data is downloaded by the cldr-compiler build; skip when it is
// not present locally (CI runs the build first).
describe.skipIf(!existsSync(METAZONES_JSON))(
  `metazone std/dst offsets (CLDR ${CLDR_VERSION})`,
  () => {
    const ranges = rangesWithOffsets(JSON.parse(readFileSync(METAZONES_JSON, 'utf8')));
    const EN = calendarsApi('en-US');

    test('include the zones on permanent daylight time', () => {
      const zones = new Set(ranges.map((r) => r.zoneId));
      for (const id of [
        'America/Vancouver',
        'America/Edmonton',
        'America/Inuvik',
        'America/Winnipeg',
        'America/Coyhaique',
        'America/Punta_Arenas',
      ]) {
        expect(zones).toContain(id);
      }
    });

    test('names follow the offsets, not tzdb isdst', () => {
      // Mid-January and mid-July of each year the range covers, from 1970 to 2030.
      const fmt = (zoneId: string, epoch: number, pattern: string) =>
        formatDateRaw(EN, { date: epoch, zoneId }, { pattern });
      const { long, short } = EN.schema.TimeZones.metaZones;
      let daylight = 0;
      let standard = 0;
      for (const r of ranges) {
        for (let year = 1970; year <= 2030; year++) {
          for (const month of [0, 6]) {
            const epoch = Date.UTC(year, month, 15, 12);
            if (epoch < r.from || epoch >= r.to) {
              continue;
            }
            const d = gregorianDateFromUnixEpoch(epoch, r.zoneId, 1, 1);
            const minutes = d.zoneInfo.offset / 60000;
            if (minutes !== r.std && minutes !== r.dst) {
              continue;
            }
            const type = minutes === r.dst ? 'daylight' : 'standard';
            if (type === 'daylight') {
              daylight++;
            } else {
              standard++;
            }
            const expectedLong = vectorGet(long, EN, type, r.mzone) || fmt(r.zoneId, epoch, 'OOOO');
            const expectedShort = vectorGet(short, EN, type, r.mzone) || fmt(r.zoneId, epoch, 'O');
            expect([
              r.zoneId,
              epoch,
              dateMetaZoneId(d),
              fmt(r.zoneId, epoch, 'zzzz'),
              fmt(r.zoneId, epoch, 'z'),
            ]).toEqual([r.zoneId, epoch, r.mzone, expectedLong, expectedShort]);
          }
        }
      }
      // Both kinds are sampled.
      expect(daylight).toBeGreaterThan(0);
      expect(standard).toBeGreaterThan(0);
    });
  },
);
