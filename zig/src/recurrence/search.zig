//! A search on wall-clock milliseconds. Only a rule with COUNT needs to
//! look back before the requested period.
const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const rules = @import("rule.zig");
const clock = @import("clock.zig");
const calendar = @import("calendar.zig");
const Clock = clock.Clock;
const day_ms = clock.day_ms;
pub const end = (calendar.last_day + 1) * day_ms;
pub const Error = rules.RuleError || dt.Error || error{
    InvalidSeriesDate,
    InvalidRecurrenceId,
    UnsupportedCalendar,
    TimeRequired,
    InvalidRange,
    InvalidRangeCount,
};

pub fn wall(date: anytype) dt.Error!i64 {
    if (@TypeOf(date) == dt.Day) return try date.toEpochDay() * day_ms;
    return try wall(date.day) + try date.time.toMillis();
}

pub fn dateFromWall(comptime T: type, t: i64) T {
    const day = dt.Day.fromEpochDay(@divFloor(t, day_ms)) catch unreachable;
    if (T == dt.Day) return day;
    return .{ .day = day, .time = dt.TimeOfDay.fromMillis(@mod(t, day_ms)) catch unreachable };
}

pub fn checkDate(date: anytype) Error!void {
    const day = if (@TypeOf(date) == dt.Day) date else date.day;
    if (!dt.isDay(day) or day.year < 0 or day.year > 9999) return error.InvalidSeriesDate;
    if (@TypeOf(date) != dt.Day and (!dt.isTimeOfDay(date.time) or date.time.millis != 0)) return error.InvalidSeriesDate;
}

pub fn checkSeries(start: anytype, rule: rules.RecurrenceRule) Error!void {
    _ = try rules.RecurrenceRule.init(rule);
    try checkDate(start);
    if (!rules.isGregorian(rule.rscale)) return error.UnsupportedCalendar;
    if (@TypeOf(start) == dt.Day) switch (rule.frequency) {
        .hourly, .minutely, .secondly => return error.TimeRequired,
        else => {},
    };
}

fn gcd(a: i64, b: i64) i64 {
    return if (b == 0) a else gcd(b, @mod(a, b));
}

// A whole day of regular steps, a single step, or a single selected position.
// Counting a batch only needs its length, even at one date per second.
const Batch = struct {
    base: i64,
    times: ?*const Clock = null,
    repeats: usize = 1,

    fn at(b: Batch, i: usize) i64 {
        const c = b.times orelse return b.base;
        return b.base + @as(i64, @intCast(i / c.len)) * c.step + c.at(i % c.len);
    }

    fn lowerBound(b: Batch, t: i64) usize {
        const len = if (b.times) |c| c.len * b.repeats else 1;
        if (t <= b.base) return 0;
        if (t > b.at(len - 1)) return len;
        var lo: usize = 0;
        var hi = len;
        while (lo < hi) {
            const mid = (lo + hi) / 2;
            if (b.at(mid) < t) lo = mid + 1 else hi = mid;
        }
        return lo;
    }
};

const Count = struct {
    left: i64,
    last: ?i64 = null,
};

const Window = struct {
    from: i64,
    before: i64,
    back: bool,

    fn visit(w: Window, b: Batch, sink: anytype) !bool {
        const lo = b.lowerBound(w.from);
        const hi = b.lowerBound(w.before);
        if (@TypeOf(sink) == *Count) {
            const len: i64 = @intCast(hi - lo);
            if (len >= sink.left) {
                sink.last = b.at(lo + @as(usize, @intCast(sink.left - 1)));
                return true;
            }
            sink.left -= len;
            return false;
        }
        for (lo..hi) |i| {
            if (try sink.push(b.at(if (w.back) hi - 1 - (i - lo) else i))) return true;
        }
        return false;
    }
};

pub const Search = struct {
    first: i64,
    before: i64,
    cal: calendar.Calendar,
    times: Clock,
    cycle: i64,
    counted: i64,
    count: Count,

    pub fn init(start: anytype, original: rules.RecurrenceRule) Error!Search {
        try checkSeries(start, original);
        var rule = original;
        const first = try wall(start);
        if (@TypeOf(start) == dt.Day) {
            rule.by_hour = null;
            rule.by_minute = null;
            rule.by_second = null;
        }
        const local = dateFromWall(dt.LocalDateTime, first);
        const cal = calendar.Calendar.init(rule, local.day);
        const times = Clock.init(rule, local.time);
        const before = if (rule.until) |until| switch (until) {
            .day => |d| try wall(d) + day_ms,
            .local => |t| try wall(t) + 1,
        } else end;

        // The calendar repeats after 400 years. A subdaily step must also
        // return to the same offset within the day.
        const step_days = if (times.unit == day_ms) 1 else @divExact(times.step, gcd(times.step, day_ms));
        const cycle = if (cal.in_months)
            @divExact(4800, gcd(4800, cal.every))
        else
            @divExact(146097, gcd(146097, cal.every * step_days)) * step_days;
        return .{
            .first = first,
            .before = if (rule.count == 1) first + 1 else @min(before, end),
            .cal = cal,
            .times = times,
            .cycle = cycle,
            .counted = first + 1,
            .count = .{ .left = (rule.count orelse 1) - 1 },
        };
    }

    // Across all days, a step can only land on these clock offsets.
    // Detect incompatible filters once, e.g. odd seconds on an even step.
    fn possible(s: *const Search) bool {
        const c = &s.times;
        const step = gcd(c.step, day_ms);
        var t = @mod(s.first, step);
        while (t < day_ms) : (t += step) {
            if (c.fits(s.cal.rule, t)) return true;
        }
        return false;
    }

    fn walk(s: *const Search, w: Window, sink: anytype) !void {
        const c = &s.times;
        if (w.from >= w.before or c.len == 0) return;
        const lo = s.cal.periodOf(@divFloor(w.from, day_ms));
        const hi = s.cal.periodOf(@divFloor(w.before - 1, day_ms));
        var n = if (w.back) hi else lo;
        var empty: i64 = 0;
        var checked_clock = false;
        // For short steps the same starting offsets recur often. Remember
        // how many times fit, including zero, so a count can skip whole days.
        var counts: [256]?i64 = @splat(null);
        const spacing = gcd(c.step, day_ms);
        var days: calendar.Period = undefined;
        while (n >= lo and n <= hi and empty <= s.cycle) : (n += if (w.back) @as(i64, -1) else 1) {
            empty += 1;
            if (c.unit < day_ms) {
                const day = s.cal.origin + n;
                const base = day * day_ms;
                const offset = @mod(s.first - base, c.step);
                if (offset >= day_ms or !s.cal.fits(day, false)) continue;
                const start = offset - @mod(offset, c.unit);
                const steps: usize = @intCast(@divFloor(day_ms - 1 - start, c.step) + 1);
                if (!c.filters) {
                    empty = 0;
                    if (try w.visit(.{ .base = base + start, .times = c, .repeats = steps }, sink)) return;
                    continue;
                }
                if (!checked_clock) {
                    if (!s.possible()) return;
                    checked_clock = true;
                }
                const phase: usize = @intCast(@divFloor(offset, spacing));
                const full_day = w.from <= base and w.before >= base + day_ms;
                if (phase < counts.len) {
                    if (counts[phase]) |len| {
                        if (len == 0) continue;
                        empty = 0;
                        if (@TypeOf(sink) == *Count and full_day and len < sink.left) {
                            sink.left -= len;
                            continue;
                        }
                    }
                }
                var len: i64 = 0;
                for (0..steps) |i| {
                    const t = start + @as(i64, @intCast(if (w.back) steps - 1 - i else i)) * c.step;
                    if (!c.fits(s.cal.rule, t)) continue;
                    len += @intCast(c.len);
                    empty = 0;
                    if (try w.visit(.{ .base = base + t, .times = c }, sink)) return;
                }
                if (phase < counts.len) counts[phase] = len;
            } else {
                s.cal.dates(n, c, &days);
                if (days.len > 0) empty = 0;
                var last: ?i64 = null;
                for (0..days.len) |i| {
                    const base = days.items[if (w.back) days.len - 1 - i else i];
                    if (last == base) continue;
                    last = base;
                    const times = if (s.cal.rule.by_set_position == null) c else null;
                    if (try w.visit(.{ .base = base, .times = times }, sink)) return;
                }
            }
        }
    }

    /// Count only as far as this query needs. A later search can resume here.
    fn endBy(s: *Search, limit: i64) !void {
        const bound = @min(limit, s.before);
        if (s.count.left <= 0 or bound <= s.counted) return;
        if (s.count.left > @divFloor(end - s.counted, 1000) + 1) return;
        try s.walk(.{ .from = s.counted, .before = bound, .back = false }, &s.count);
        s.counted = bound;
        if (s.count.last) |t| s.before = t + 1;
    }

    /// Half-open range in either direction. The start is present even if
    /// the filters exclude it or UNTIL precedes it.
    pub fn scan(s: *Search, from: i64, before: i64, back: bool, sink: anytype) !void {
        if (from >= before or before <= s.first) return;
        if (!back and from <= s.first and try sink.push(s.first)) return;
        try s.endBy(if (back or !sink.nearest) before else from);
        const window = Window{ .from = @max(from, s.first + 1), .before = @min(before, s.before), .back = back };
        try s.walk(window, sink);
        if (back and from <= s.first and !sink.found()) _ = try sink.push(s.first);
    }
};
