//! Days selected in one calendar period. Month and year rules can move
//! missing dates across an edge of the period before BYSETPOS is applied.
const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const rules = @import("rule.zig");
const clock = @import("clock.zig");
const Rule = rules.RecurrenceRule;
const Day = dt.Day;
const day_ms = clock.day_ms;
pub const last_day = 2_932_896; // 9999-12-31

fn hasNth(list: []const i32, n: i32, count: i32) bool {
    for (list) |i| if (i == n or i == n - count - 1) return true;
    return false;
}

fn weekday(d: Day) rules.RecurrenceWeekday {
    return @fromBackingInt(@intCast(((d.ofWeek() catch unreachable) + 5) % 7));
}

fn monthOf(d: Day) i64 {
    return d.year * 12 + d.month - 1;
}

fn monthStart(n: i64) i64 {
    const d = Day.init(@divFloor(n, 12), @mod(n, 12) + 1, 1) catch unreachable;
    return d.toEpochDay() catch unreachable;
}

pub const Calendar = struct {
    rule: Rule,
    origin: i64,
    size: i64,
    every: i64,
    in_months: bool,
    months: [13]bool,
    nth_in_year: bool,
    default_day: ?i32 = null,
    default_weekday: ?rules.RecurrenceWeekday = null,
    skip: rules.RecurrenceSkip = .omit,

    pub fn init(rule: Rule, start: Day) Calendar {
        const n = start.toEpochDay() catch unreachable;
        const freq = rule.frequency;
        const yearly = freq == .yearly;
        const monthly = freq == .monthly;
        const size: i64 = if (yearly) 12 else if (freq == .weekly) 7 else 1;
        const first: i64 = @backingInt(rule.first_day_of_week orelse .mo);
        const origin = switch (freq) {
            .yearly => start.year * 12,
            .monthly => monthOf(start),
            .weekly => n - @mod(@as(i64, @backingInt(weekday(start))) - first, 7),
            else => n,
        };
        var cal = Calendar{
            .rule = rule,
            .origin = origin,
            .size = size,
            .every = switch (freq) {
                .hourly, .minutely, .secondly => 1,
                else => size * (rule.interval orelse 1),
            },
            .in_months = yearly or monthly,
            .nth_in_year = yearly and rule.by_month == null,
            .months = @splat(rule.by_month == null),
        };
        if (rule.by_month) |list| {
            for (list) |m| cal.months[std.fmt.parseInt(usize, m, 10) catch unreachable] = true;
        }
        // Fill in the parts of the rule that come from the start.
        if (freq == .weekly and rule.by_day == null) cal.default_weekday = weekday(start);
        const implicit_day = rule.by_day == null and rule.by_month_day == null;
        if (monthly and implicit_day) cal.default_day = start.day;
        if (yearly and rule.by_year_day == null) {
            if (rule.by_month == null and rule.by_week_no == null and (rule.by_month_day != null or rule.by_day == null)) {
                cal.nth_in_year = false;
                cal.months = @splat(false);
                cal.months[@intCast(start.month)] = true;
            }
            if (implicit_day) {
                if (rule.by_week_no != null) cal.default_weekday = weekday(start) else cal.default_day = start.day;
            }
        }
        if (cal.in_months and (rule.by_month_day != null or cal.default_day != null)) cal.skip = rule.skip orelse .omit;
        return cal;
    }

    pub fn periodOf(c: *const Calendar, n: i64) i64 {
        const value = if (c.in_months) monthOf(Day.fromEpochDay(n) catch unreachable) else n;
        return @divFloor(value - c.origin, c.every);
    }

    fn dayAt(c: *const Calendar, period: i64) i64 {
        const n = c.origin + period * c.every;
        return if (c.in_months) monthStart(@min(n, 120_000)) else @min(n, last_day + 1);
    }

    pub fn fits(c: *const Calendar, n: i64, moved: bool) bool {
        const r = &c.rule;
        const d = Day.fromEpochDay(n) catch unreachable;
        if (moved) {
            if (r.by_week_no != null or r.by_year_day != null) return false;
        } else {
            if (!c.months[@intCast(d.month)]) return false;
            if (c.default_day) |dd| if (dd != d.day) return false;
            if (r.by_month_day) |days| if (!hasNth(days, d.day, dt.daysInMonth(d.year, d.month))) return false;
        }
        const year_days: i32 = if (dt.isLeapYear(d.year)) 366 else 365;
        if (r.by_year_day) |days| if (!hasNth(days, d.ofYear() catch unreachable, year_days)) return false;
        if (r.by_week_no) |weeks| {
            const first: i64 = @backingInt(r.first_day_of_week orelse .mo);
            const options = dt.WeekOptions{ .first_day = @mod(first + 1, 7) + 1 };
            const w = d.weekOfYear(options) catch unreachable;
            if (!hasNth(weeks, w.week, dt.weeksInYear(w.year, options) catch unreachable)) return false;
        }
        if (c.default_weekday) |wd| return wd == weekday(d);
        const list = r.by_day orelse return true;
        const wd = weekday(d);
        for (list) |entry| {
            if (entry.day != wd) continue;
            const nth = entry.nth_of_period orelse return true;
            const i: i32 = if (c.nth_in_year) d.ofYear() catch unreachable else d.day;
            const days: i32 = if (c.nth_in_year) year_days else dt.daysInMonth(d.year, d.month);
            if (nth == 1 + @divFloor(i - 1, 7) or nth == -1 - @divFloor(days - i, 7)) return true;
        }
        return false;
    }

    fn markMoved(c: *const Calendar, period: i64, start: i64, marked: *[368]bool) void {
        const days = c.rule.by_month_day orelse &.{c.default_day.?};
        const first = c.origin + period * c.every;
        var m = first;
        while (m < first + c.size) : (m += 1) {
            if (!c.months[@intCast(@mod(m, 12) + 1)]) continue;
            const a = monthStart(m);
            const b = monthStart(m + 1);
            for (days) |i| {
                if (@abs(i) <= b - a) continue;
                const edge = if (i < 0) a else b;
                const moved = if (c.skip == .backward) edge - 1 else edge;
                if (c.fits(moved, true)) marked[@intCast(moved - start + 1)] = true;
            }
        }
    }

    fn addPeriod(c: *const Calendar, period: i64, times: *const clock.Clock, result: *Period) void {
        const start = c.dayAt(period);
        const end = if (c.in_months) monthStart(c.origin + period * c.every + c.size) else @min(start + c.size, last_day + 1);
        var marked: [368]bool = @splat(false);
        if (c.skip != .omit) c.markMoved(period, start, &marked);
        var days: [368]i64 = undefined;
        var len: usize = 0;
        var n = start - 1;
        while (n <= end) : (n += 1) {
            if (marked[@intCast(n - start + 1)] or (n >= start and n < end and c.fits(n, false))) {
                days[len] = n;
                len += 1;
            }
        }
        if (c.rule.by_set_position) |list| {
            var pos: clock.Positions = .{};
            pos.select(list, len * times.len);
            for (pos.indexes[0..pos.len]) |i| {
                result.append(days[i / times.len], times.at(i % times.len));
            }
        } else {
            for (days[0..len]) |d| result.append(d, 0);
        }
    }

    pub fn dates(c: *const Calendar, period: i64, times: *const clock.Clock, result: *Period) void {
        result.from = c.dayAt(period);
        result.before = c.dayAt(period + 1);
        result.len = 0;
        // Only one neighbour can move a date into this interval.
        if (c.skip == .forward and period > 0) c.addPeriod(period - 1, times, result);
        c.addPeriod(period, times, result);
        if (c.skip == .backward and period < c.periodOf(last_day)) c.addPeriod(period + 1, times, result);
        if (c.skip != .omit) std.mem.sort(i64, result.items[0..result.len], {}, std.sort.asc(i64));
    }
};

/// Midnight of each matching day, or individual wall times for BYSETPOS.
/// Each of two adjacent periods contributes at most 366 positions from each end.
pub const Period = struct {
    items: [2 * 732]i64 = undefined,
    len: usize = 0,
    from: i64 = 0,
    before: i64 = 0,

    fn append(p: *Period, day: i64, time: i64) void {
        if (day < p.from or day >= p.before) return;
        p.items[p.len] = day * day_ms + time;
        p.len += 1;
    }
};
