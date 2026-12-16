import { getSupplemental } from '../../../cldr';

// CLDR 49 added seconds to some dates ("1972-01-07 00:44:30").
const DATE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/;

const int = (s: string) => parseInt(s, 10);

// A metazone range's standard or daylight offset ("-08", "+05:30").
const OFFSET = /^([+-])(\d{2})(?::(\d{2}))?$/;

/** Parse an offset to minutes east of UTC. */
const parseOffset = (raw: string): number => {
  const m = raw.match(OFFSET);
  if (m === null) {
    throw new Error(`Parse failed, invalid offset: ${raw}`);
  }
  const minutes = int(m[2]) * 60 + (m[3] ? int(m[3]) : 0);
  return m[1] === '-' ? -minutes : minutes;
};

const parseDate = (raw: string): number => {
  const m = raw.match(DATE);
  if (m === null) {
    throw new Error(`Parse failed, invalid date: ${raw}`);
  }
  return Date.UTC(
    int(m[1]),
    int(m[2]) - 1,
    int(m[3]),
    int(m[4]),
    int(m[5]),
    m[6] ? int(m[6]) : 0,
    0,
  );
};

/**
 * Parse metazone ranges: [metazone, from, to], plus [stdOffset, dstOffset] in minutes when CLDR
 * gives them. Those say which of the zone's offsets is standard time and which daylight, and
 * take the place of tzdb's isdst for its names (TR35 Dates, Metazone Information): CLDR 49
 * gives them for zones on permanent daylight time, such as America/Vancouver from 2026-11-01.
 */
const parseMetazoneRanges = (metazones: any): any => {
  const res: any = {};
  Object.keys(metazones).forEach((k) => {
    const ranges: any[][] = [];
    metazones[k].forEach((range: any) => {
      const { _mzone, _from, _to, _stdOffset, _dstOffset } = range.usesMetazone;
      const from = _from === undefined ? -1 : parseDate(_from);
      const to = _to === undefined ? -1 : parseDate(_to);
      if ((_stdOffset === undefined) !== (_dstOffset === undefined)) {
        throw new Error(`${k}: ${_mzone} has only one of _stdOffset and _dstOffset`);
      }
      ranges.unshift(
        _stdOffset === undefined
          ? [_mzone, from, to]
          : [_mzone, from, to, parseOffset(_stdOffset), parseOffset(_dstOffset)],
      );
    });
    res[k] = ranges;
  });
  return res;
};

export const getMetazones = (): any => {
  const { MetaZones } = getSupplemental();
  const metaZoneRanges = parseMetazoneRanges(MetaZones.ranges);

  return {
    metaZoneRanges,
  };
};
