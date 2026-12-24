//! Port of `packages/hereabouts/src/datetime/local-date-time.ts`.

const std = @import("std");
const Allocator = std.mem.Allocator;
const types = @import("types.zig");
const day_ = @import("day.zig");
const tod = @import("time_of_day.zig");
const ZoneContext = @import("zone_context.zig").ZoneContext;
const DayAtTimeOptions = @import("zone.zig").DayAtTimeOptions;
const Error = types.Error;
const MS_PER_DAY = 86400000;

pub const LocalDateTimeDuration = struct {
    years: i64 = 0,
    months: i64 = 0,
    weeks: i64 = 0,
    days: i64 = 0,
    hours: i64 = 0,
    minutes: i64 = 0,
    seconds: i64 = 0,
    millis: i64 = 0,
};

pub fn isLocalDateTime(dt: LocalDateTime) bool {
    return day_.isDay(dt.day) and tod.isTimeOfDay(dt.time);
}

pub const LocalDateTime = struct {
    day: types.Day,
    time: types.TimeOfDay,

    /// TypeScript `localDateTime`.
    pub fn init(day: types.Day, time: types.TimeOfDay) Error!LocalDateTime {
        const dt: LocalDateTime = .{ .day = day, .time = time };
        if (!isLocalDateTime(dt)) return error.InvalidLocalDateTime;
        return dt;
    }

    /// TypeScript `localDateTimeParse`. Accept T, t or a space, with no offset.
    pub fn parse(s: []const u8) ?LocalDateTime {
        const i = std.mem.indexOfAny(u8, s, "Tt ") orelse return null;
        return .{
            .day = types.Day.parse(s[0..i]) orelse return null,
            .time = types.TimeOfDay.parse(s[i + 1 ..]) orelse return null,
        };
    }

    /// TypeScript `localDateTimeFromString`.
    pub fn fromString(s: []const u8) Error!LocalDateTime {
        return parse(s) orelse error.InvalidLocalDateTime;
    }

    /// TypeScript `localDateTimeToString`. The caller owns the result.
    pub fn toString(dt: LocalDateTime, gpa: Allocator) (Error || Allocator.Error)![]u8 {
        var buf: [26]u8 = undefined;
        return gpa.dupe(u8, try dt.toStringBuffer(&buf));
    }

    /// TypeScript `localDateTimeToString` into a 26-byte buffer. Always includes seconds.
    pub fn toStringBuffer(dt: LocalDateTime, buf: []u8) Error![]u8 {
        if (!isLocalDateTime(dt)) return error.InvalidLocalDateTime;
        const date = try dt.day.toStringBuffer(buf);
        buf[date.len] = 'T';
        const clock = try dt.time.toStringBuffer(buf[date.len + 1 ..]);
        const end = date.len + 1 + clock.len;
        if (clock.len != 5) return buf[0..end];
        @memcpy(buf[end..][0..3], ":00");
        return buf[0 .. end + 3];
    }

    /// TypeScript `localDateTimeCompare`.
    pub fn compare(a: LocalDateTime, b: LocalDateTime) Error!i32 {
        if (!isLocalDateTime(a) or !isLocalDateTime(b)) return error.InvalidLocalDateTime;
        const order = try a.day.compare(b.day);
        return if (order == 0) a.time.compare(b.time) else order;
    }

    /// TypeScript `localDateTimeAdd`. Clamp the month first, then carry time across midnight.
    pub fn add(dt: LocalDateTime, x: LocalDateTimeDuration) Error!LocalDateTime {
        if (!isLocalDateTime(dt)) return error.InvalidLocalDateTime;
        const ms = (((@as(i128, x.hours) * 60 + x.minutes) * 60 + x.seconds) * 1000 + x.millis) + try dt.time.toMillis();
        const months = @as(i128, x.years) * 12 + x.months;
        const days = @as(i128, x.weeks) * 7 + x.days + @divFloor(ms, MS_PER_DAY);
        return .{
            .day = try day_.addParts(dt.day, months, days),
            .time = try types.TimeOfDay.fromMillis(@intCast(@mod(ms, MS_PER_DAY))),
        };
    }

    /// TypeScript `localDateTimeFromInstant`.
    pub fn fromInstant(instant: types.Instant, zone: []const u8) Error!LocalDateTime {
        return (ZoneContext{}).localDateTimeFromInstant(instant, zone);
    }

    /// TypeScript `localDateTimeToInstant`.
    pub fn toInstant(dt: LocalDateTime, zone: []const u8, options: DayAtTimeOptions) Error!types.Instant {
        return (ZoneContext{}).localDateTimeToInstant(dt, zone, options);
    }
};
