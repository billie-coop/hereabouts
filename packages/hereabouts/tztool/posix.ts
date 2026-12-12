/**
 * Parses the POSIX TZ string in a TZif file's footer (RFC 8536 section 3.3), which gives the
 * zone's rule for times after its last transition: "EST5EDT,M3.2.0,M11.1.0".
 *
 * Only the month/week/day form of a rule date ("Mm.w.d") is supported: it is the only form tzdb
 * uses. Offsets are returned in seconds east of UTC (POSIX gives them west of UTC).
 */

export interface PosixRuleDate {
  // 1-12
  month: number;
  // 1-5, 5 meaning the last
  week: number;
  // 0-6, 0 is Sunday
  day: number;
  // Local time of the transition, in seconds since midnight; may be negative or past 24 hours.
  secs: number;
}

export interface PosixTZ {
  std: { abbr: string; offset: number };
  dst?: { abbr: string; offset: number; start: PosixRuleDate; end: PosixRuleDate };
}

const fail = (tz: string, msg: string): never => {
  throw new Error(`Unsupported POSIX TZ string "${tz}": ${msg}`);
};

/** Parses [+-]hh[:mm[:ss]] into seconds. */
const parseTime = (tz: string, s: string): number => {
  const m = /^([+-]?)(\d{1,3})(?::(\d{2}))?(?::(\d{2}))?$/.exec(s);
  if (m === null) {
    return fail(tz, `bad time "${s}"`);
  }
  const secs = Number(m[2]) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
  return m[1] === '-' ? -secs : secs;
};

const parseRuleDate = (tz: string, s: string): PosixRuleDate => {
  const m = /^M(\d{1,2})\.(\d)\.(\d)(?:\/(.+))?$/.exec(s);
  if (m === null) {
    return fail(tz, `rule date "${s}" is not in the Mm.w.d form`);
  }
  return {
    month: Number(m[1]),
    week: Number(m[2]),
    day: Number(m[3]),
    secs: m[4] === undefined ? 7200 : parseTime(tz, m[4]),
  };
};

/** Reads an abbreviation ("EST" or "<+03>") and an optional offset from the front of s. */
const ABBR_OFFSET = /^(?:<([^>]+)>|([A-Za-z]{3,}))([+-]?\d{1,3}(?::\d{2}){0,2})?/;

export const parsePosixTZ = (tz: string): PosixTZ => {
  const [spec, start, end, ...rest] = tz.split(',');
  if (rest.length > 0 || (start === undefined) !== (end === undefined)) {
    return fail(tz, 'expected zero or two rule dates');
  }

  const s = ABBR_OFFSET.exec(spec);
  if (s === null || s[3] === undefined) {
    return fail(tz, 'missing standard time abbreviation or offset');
  }
  const std = { abbr: s[1] ?? s[2], offset: -parseTime(tz, s[3]) };

  const tail = spec.slice(s[0].length);
  if (tail === '') {
    if (start !== undefined) {
      return fail(tz, 'rule dates without a daylight time');
    }
    return { std };
  }

  const d = ABBR_OFFSET.exec(tail);
  if (d === null || d[0].length !== tail.length) {
    return fail(tz, 'bad daylight time');
  }
  if (start === undefined) {
    return fail(tz, 'daylight time without rule dates');
  }
  // Daylight time is an hour ahead of standard time unless it has its own offset.
  const offset = d[3] === undefined ? std.offset + 3600 : -parseTime(tz, d[3]);
  return {
    std,
    dst: {
      abbr: d[1] ?? d[2],
      offset,
      start: parseRuleDate(tz, start),
      end: parseRuleDate(tz, end),
    },
  };
};
