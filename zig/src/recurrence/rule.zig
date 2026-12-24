//! Recurrence rules and RRULE text. Port of `packages/hereabouts/src/recurrence`.

const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const text = @import("text.zig");
const Allocator = std.mem.Allocator;

pub const RecurrenceFrequency = enum { yearly, monthly, weekly, daily, hourly, minutely, secondly };
pub const RecurrenceWeekday = enum { mo, tu, we, th, fr, sa, su };
pub const RecurrenceSkip = enum { omit, backward, forward };

pub const RecurrenceDay = struct {
    day: RecurrenceWeekday,
    nth_of_period: ?i32 = null,
};

pub const RecurrenceRule = struct {
    frequency: RecurrenceFrequency,
    interval: ?i64 = null,
    rscale: ?[]const u8 = null,
    skip: ?RecurrenceSkip = null,
    first_day_of_week: ?RecurrenceWeekday = null,
    by_day: ?[]const RecurrenceDay = null,
    by_month_day: ?[]const i32 = null,
    by_month: ?[]const []const u8 = null,
    by_year_day: ?[]const i32 = null,
    by_week_no: ?[]const i32 = null,
    by_hour: ?[]const i32 = null,
    by_minute: ?[]const i32 = null,
    by_second: ?[]const i32 = null,
    by_set_position: ?[]const i32 = null,
    count: ?i64 = null,
    until: ?Until = null,

    /// Only parsed rules own their storage. Copies share it.
    arena: ?std.heap.ArenaAllocator.State = null,

    pub const Until = union(enum) { day: dt.Day, local: dt.LocalDateTime };

    pub fn deinit(rule: RecurrenceRule, gpa: Allocator) void {
        if (rule.arena) |state| state.promote(gpa).deinit();
    }

    /// TypeScript `recurrenceRule`. Check the fields and return the same rule.
    pub fn init(rule: RecurrenceRule) RuleError!RecurrenceRule {
        try check(rule);
        return rule;
    }

    /// TypeScript `recurrenceRuleParse`. Null for invalid text. Free a result with deinit(gpa).
    pub fn parse(gpa: Allocator, s: []const u8) Allocator.Error!?RecurrenceRule {
        return fromString(gpa, s) catch |err| switch (err) {
            error.OutOfMemory => return error.OutOfMemory,
            else => return null,
        };
    }

    /// TypeScript `recurrenceRuleFromString`. Free the result with deinit(gpa).
    pub fn fromString(gpa: Allocator, s: []const u8) TextError!RecurrenceRule {
        return text.read(gpa, s, false, "");
    }

    /// TypeScript `recurrenceRuleParseInZone`. An unknown zone is an error even without UNTIL.
    pub fn parseInZone(gpa: Allocator, s: []const u8, zone: []const u8) (Allocator.Error || error{UnknownTimeZone})!?RecurrenceRule {
        return fromStringInZone(gpa, s, zone) catch |err| switch (err) {
            error.OutOfMemory, error.UnknownTimeZone => |e| return e,
            else => return null,
        };
    }

    /// TypeScript `recurrenceRuleFromStringInZone`. Read a UTC UNTIL as local time in zone.
    pub fn fromStringInZone(gpa: Allocator, s: []const u8, zone: []const u8) TextError!RecurrenceRule {
        return text.read(gpa, s, true, dt.timeZoneId(zone) catch return error.UnknownTimeZone);
    }

    /// TypeScript `recurrenceRuleToString`. The caller owns the string.
    pub fn toString(rule: RecurrenceRule, gpa: Allocator) TextError![]u8 {
        return text.write(gpa, rule, false, "");
    }

    /// TypeScript `recurrenceRuleToStringInZone`. Write a timed UNTIL in UTC.
    pub fn toStringInZone(rule: RecurrenceRule, gpa: Allocator, zone: []const u8) TextError![]u8 {
        return text.write(gpa, rule, true, dt.timeZoneId(zone) catch return error.UnknownTimeZone);
    }
};

pub const RuleError = error{
    InvalidInterval,
    InvalidCount,
    InvalidCalendar,
    InvalidByDay,
    InvalidByMonth,
    InvalidByMonthDay,
    InvalidByYearDay,
    InvalidByWeekNo,
    InvalidByHour,
    InvalidByMinute,
    InvalidBySecond,
    InvalidBySetPosition,
    CountWithUntil,
    InvalidUntil,
};

pub const TextError = RuleError || Allocator.Error || error{
    UnknownTimeZone,
    InvalidRuleText,
    UnknownPart,
    DuplicatePart,
    MissingFrequency,
    InvalidFrequency,
    InvalidSkip,
    InvalidFirstDay,
    UntilNeedsZone,
    UntilOutOfRange,
};

pub fn isRecurrenceRule(rule: RecurrenceRule) bool {
    check(rule) catch return false;
    return true;
}

pub fn isGregorian(scale: ?[]const u8) bool {
    const s = scale orelse return true;
    return std.mem.eql(u8, s, "gregorian") or std.mem.eql(u8, s, "gregory");
}

fn validMonth(s: []const u8, gregorian: bool) bool {
    if (s.len == 0 or s[0] == '0') return false;
    const digits = if (!gregorian and s[s.len - 1] == 'L') s[0 .. s.len - 1] else s;
    if (digits.len < 1 or digits.len > 2) return false;
    for (digits) |c| if (!std.ascii.isDigit(c)) return false;
    return !gregorian or digits.len == 1 or (digits[0] == '1' and digits[1] <= '2');
}

// Day and position lists can count from the end. Clock fields start at zero.
fn validList(list: ?[]const i32, max: i32, from_end: bool) bool {
    const values = list orelse return true;
    if (values.len == 0) return false;
    const min = if (from_end) -max else 0;
    for (values) |n| {
        if (n < min or n > max or (from_end and n == 0)) return false;
    }
    return true;
}

fn check(rule: RecurrenceRule) RuleError!void {
    const max_int = 9_007_199_254_740_991;
    if (rule.interval) |n| if (n < 1 or n > max_int) return error.InvalidInterval;
    if (rule.count) |n| if (n < 1 or n > max_int) return error.InvalidCount;
    if (rule.rscale) |s| {
        if (s.len == 0) return error.InvalidCalendar;
        for (s) |c| if (!std.ascii.isLower(c) and !std.ascii.isDigit(c) and c != '-') return error.InvalidCalendar;
    }

    // For other calendars we can only enforce the limits of the text format.
    const gregorian = isGregorian(rule.rscale);
    const nth_max: i32 = if (gregorian) 53 else 99;
    var numbered = false;
    if (rule.by_day) |days| {
        if (days.len == 0) return error.InvalidByDay;
        for (days) |d| {
            if (d.nth_of_period) |n| {
                if (n == 0 or n < -nth_max or n > nth_max) return error.InvalidByDay;
                numbered = true;
            }
        }
    }
    if (rule.by_month) |months| {
        if (months.len == 0) return error.InvalidByMonth;
        for (months) |m| if (!validMonth(m, gregorian)) return error.InvalidByMonth;
    }
    if (!validList(rule.by_month_day, if (gregorian) 31 else 99, true)) return error.InvalidByMonthDay;
    if (!validList(rule.by_year_day, if (gregorian) 366 else 999, true)) return error.InvalidByYearDay;
    if (!validList(rule.by_week_no, nth_max, true)) return error.InvalidByWeekNo;
    if (!validList(rule.by_hour, 23, false)) return error.InvalidByHour;
    if (!validList(rule.by_minute, 59, false)) return error.InvalidByMinute;
    if (!validList(rule.by_second, 60, false)) return error.InvalidBySecond;
    if (!validList(rule.by_set_position, if (gregorian) 366 else 999, true)) return error.InvalidBySetPosition;

    const freq = rule.frequency;
    if (rule.count != null and rule.until != null) return error.CountWithUntil;
    if (rule.by_week_no != null and freq != .yearly) return error.InvalidByWeekNo;
    if (rule.by_year_day != null and (freq == .daily or freq == .weekly or freq == .monthly)) return error.InvalidByYearDay;
    if (rule.by_month_day != null and freq == .weekly) return error.InvalidByMonthDay;
    if (numbered and ((freq != .monthly and freq != .yearly) or rule.by_week_no != null)) return error.InvalidByDay;
    if (rule.by_set_position != null and rule.by_day == null and rule.by_month == null and
        rule.by_month_day == null and rule.by_year_day == null and rule.by_week_no == null and
        rule.by_hour == null and rule.by_minute == null and rule.by_second == null) return error.InvalidBySetPosition;
    if (rule.until) |until| switch (until) {
        .day => |d| if (!dt.isDay(d)) return error.InvalidUntil,
        .local => |t| if (!dt.isLocalDateTime(t) or t.time.millis != 0) return error.InvalidUntil,
    };
}
