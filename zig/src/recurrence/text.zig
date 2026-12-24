//! RRULE text (RFC 5545 and RFC 7529). Only UNTIL depends on a zone.
//! The comptime flag keeps the zone database out of the other readers and writers.

const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const Scanner = @import("../datetime/scan.zig").Scanner;
const rules = @import("rule.zig");
const Rule = rules.RecurrenceRule;
const Weekday = rules.RecurrenceWeekday;
const ByDay = rules.RecurrenceDay;
const Error = rules.TextError;
const Allocator = std.mem.Allocator;
const String = []const u8;
const Buffer = std.ArrayList(u8);

const Part = enum {
    freq,
    rscale,
    skip,
    interval,
    count,
    until,
    wkst,
    bymonth,
    byweekno,
    byyearday,
    bymonthday,
    byday,
    byhour,
    byminute,
    bysecond,
    bysetpos,
};

fn trim(s: String) String {
    return std.mem.trim(u8, s, " \t\r\n");
}

// Calendar files fold a line with a newline and one space or tab.
fn unfold(buf: []u8, s: String) Error!String {
    var i: usize = 0;
    var n: usize = 0;
    while (i < s.len) {
        const c = s[i];
        if (c != '\t' and c != '\r' and c != '\n' and (c < ' ' or c > '~')) return error.InvalidRuleText;
        const end = if (std.mem.startsWith(u8, s[i..], "\r\n")) i + 2 else if (c == '\n') i + 1 else i;
        if (end > i and end < s.len and (s[end] == ' ' or s[end] == '\t')) {
            i = end + 1;
            continue;
        }
        buf[n] = std.ascii.toLower(c);
        n += 1;
        i += 1;
    }
    const line = trim(buf[0..n]);
    return if (std.mem.startsWith(u8, line, "rrule:")) line[6..] else line;
}

fn number(comptime T: type, s: String, signed: bool) ?T {
    const start: usize = if (signed and s.len > 0 and (s[0] == '+' or s[0] == '-')) 1 else 0;
    if (s.len == start) return null;
    for (s[start..]) |c| if (!std.ascii.isDigit(c)) return null;
    return std.fmt.parseInt(T, s, 10) catch null;
}

fn readDay(s: String) Error!ByDay {
    if (s.len < 2) return error.InvalidByDay;
    const i = s.len - 2;
    return .{
        .day = std.meta.stringToEnum(Weekday, s[i..]) orelse return error.InvalidByDay,
        .nth_of_period = if (i == 0) null else number(i32, s[0..i], true) orelse return error.InvalidByDay,
    };
}

fn readMonth(a: Allocator, s: String) Error!String {
    const leap = std.mem.endsWith(u8, s, "l");
    const digits = if (leap) s[0 .. s.len - 1] else s;
    const n = number(u8, digits, false) orelse return error.InvalidByMonth;
    return std.fmt.allocPrint(a, "{d}{s}", .{ n, if (leap) "L" else "" });
}

const ListKind = enum {
    day,
    month,
    position,
    clock,

    fn Item(comptime kind: ListKind) type {
        return switch (kind) {
            .day => ByDay,
            .month => String,
            .position, .clock => i32,
        };
    }
};

fn list(a: Allocator, s: String, comptime kind: ListKind, comptime invalid: Error) Error![]const kind.Item() {
    const items = try a.alloc(kind.Item(), 1 + std.mem.countScalar(u8, s, ','));
    var parts = std.mem.splitScalar(u8, s, ',');
    for (items) |*item| {
        const v = trim(parts.next().?);
        item.* = switch (kind) {
            .day => try readDay(v),
            .month => try readMonth(a, v),
            .position, .clock => number(i32, v, kind == .position) orelse return invalid,
        };
    }
    return items;
}

fn convert(local: dt.LocalDateTime, from: String, to: String) Error!dt.LocalDateTime {
    const instant = local.toInstant(from, .{}) catch return error.UntilOutOfRange;
    return dt.LocalDateTime.fromInstant(instant, to) catch error.UntilOutOfRange;
}

fn readUntil(s: String, comptime zoned: bool, zone: String) Error!Rule.Until {
    var p = Scanner{ .s = s };
    const year = p.digits(4) orelse return error.InvalidUntil;
    const month = p.digits(2) orelse return error.InvalidUntil;
    const date = p.digits(2) orelse return error.InvalidUntil;
    const day = dt.Day.init(year, month, date) catch return error.InvalidUntil;
    if (p.done()) return .{ .day = day };
    if (!p.eat('t')) return error.InvalidUntil;
    const hour = p.digits(2) orelse return error.InvalidUntil;
    const minute = p.digits(2) orelse return error.InvalidUntil;
    const second = p.digits(2) orelse return error.InvalidUntil;
    // RFC 5545 reads a leap second as the second before it.
    const time = dt.TimeOfDay.init(hour, minute, if (second == 60) 59 else second, 0) catch return error.InvalidUntil;
    const local = dt.LocalDateTime{ .day = day, .time = time };
    if (p.done()) return .{ .local = local };
    if (!p.eat('z') or !p.done()) return error.InvalidUntil;
    if (!zoned) return error.UntilNeedsZone;
    return .{ .local = try convert(local, "UTC", zone) };
}

pub fn read(gpa: Allocator, s: String, comptime zoned: bool, zone: String) Error!Rule {
    const buf = try gpa.alloc(u8, s.len);
    defer gpa.free(buf);
    var parts = std.mem.splitScalar(u8, try unfold(buf, s), ';');
    var arena = std.heap.ArenaAllocator.init(gpa);
    errdefer arena.deinit();
    const a = arena.allocator();
    var seen: std.EnumSet(Part) = .empty;
    var rule = Rule{ .frequency = .daily };
    while (parts.next()) |raw| {
        const part = trim(raw);
        if (part.len == 0) continue;
        const eq = std.mem.indexOfScalar(u8, part, '=') orelse return error.InvalidRuleText;
        const key = std.meta.stringToEnum(Part, trim(part[0..eq])) orelse return error.UnknownPart;
        if (seen.contains(key)) return error.DuplicatePart;
        seen.insert(key);
        const value = trim(part[eq + 1 ..]);
        switch (key) {
            .freq => rule.frequency = std.meta.stringToEnum(rules.RecurrenceFrequency, value) orelse return error.InvalidFrequency,
            .rscale => if (!rules.isGregorian(value)) {
                rule.rscale = try a.dupe(u8, value);
            },
            .skip => rule.skip = std.meta.stringToEnum(rules.RecurrenceSkip, value) orelse return error.InvalidSkip,
            .interval => rule.interval = number(i64, value, false) orelse return error.InvalidInterval,
            .count => rule.count = number(i64, value, false) orelse return error.InvalidCount,
            .until => rule.until = try readUntil(value, zoned, zone),
            .wkst => rule.first_day_of_week = std.meta.stringToEnum(Weekday, value) orelse return error.InvalidFirstDay,
            .bymonth => rule.by_month = try list(a, value, .month, error.InvalidByMonth),
            .byweekno => rule.by_week_no = try list(a, value, .position, error.InvalidByWeekNo),
            .byyearday => rule.by_year_day = try list(a, value, .position, error.InvalidByYearDay),
            .bymonthday => rule.by_month_day = try list(a, value, .position, error.InvalidByMonthDay),
            .byday => rule.by_day = try list(a, value, .day, error.InvalidByDay),
            .byhour => rule.by_hour = try list(a, value, .clock, error.InvalidByHour),
            .byminute => rule.by_minute = try list(a, value, .clock, error.InvalidByMinute),
            .bysecond => rule.by_second = try list(a, value, .clock, error.InvalidBySecond),
            .bysetpos => rule.by_set_position = try list(a, value, .position, error.InvalidBySetPosition),
        }
    }
    if (!seen.contains(.freq)) return error.MissingFrequency;
    if (rule.interval == 1) rule.interval = null;
    if (rule.skip == .omit) rule.skip = null;
    if (rule.first_day_of_week == .mo) rule.first_day_of_week = null;
    rule.arena = arena.state;
    return Rule.init(rule);
}

// Positive positions first, then negative positions in increasing order.
// The largest absolute position in any calendar is 999.
fn order(n: i32) i32 {
    return if (n < 0) n + 2000 else n;
}

fn keyOf(item: anytype) i32 {
    return switch (@TypeOf(item)) {
        i32 => order(item),
        ByDay => order(item.nth_of_period orelse 0) * 7 + @as(i32, @backingInt(item.day)),
        String => blk: {
            const leap = std.mem.endsWith(u8, item, "L");
            const digits = if (leap) item[0 .. item.len - 1] else item;
            const n = std.fmt.parseInt(i32, digits, 10) catch unreachable;
            break :blk n * 2 + @as(i32, @intFromBool(leap));
        },
        else => unreachable,
    };
}

fn writeList(out: *Buffer, a: Allocator, name: String, values: anytype) !void {
    const list_values = values orelse return;
    const T = @TypeOf(list_values[0]);
    const items = try a.dupe(T, list_values);
    defer a.free(items);
    std.mem.sort(T, items, {}, struct {
        fn less(_: void, x: T, y: T) bool {
            return keyOf(x) < keyOf(y);
        }
    }.less);

    try out.print(a, ";{s}=", .{name});
    for (items, 0..) |item, i| {
        if (i != 0) {
            if (keyOf(item) == keyOf(items[i - 1])) continue;
            try out.append(a, ',');
        }
        switch (T) {
            i32 => try out.print(a, "{d}", .{item}),
            String => try out.appendSlice(a, item),
            ByDay => {
                if (item.nth_of_period) |n| try out.print(a, "{d}", .{n});
                try out.appendSlice(a, @tagName(item.day));
            },
            else => unreachable,
        }
    }
}

fn writeUntil(out: *Buffer, a: Allocator, until: Rule.Until, comptime zoned: bool, zone: String) Error!void {
    var buf: [26]u8 = undefined;
    const s = switch (until) {
        .day => |d| d.toStringBuffer(&buf) catch unreachable,
        .local => |t| blk: {
            const local = if (zoned) try convert(t, zone, "UTC") else t;
            break :blk local.toStringBuffer(&buf) catch unreachable;
        },
    };
    if (s[0] == '+' or s[0] == '-') return error.UntilOutOfRange;
    try out.appendSlice(a, ";UNTIL=");
    for (s) |c| if (c != '-' and c != ':') {
        try out.append(a, c);
    };
    if (zoned and until == .local) try out.append(a, 'Z');
}

pub fn write(a: Allocator, rule: Rule, comptime zoned: bool, zone: String) Error![]u8 {
    _ = try Rule.init(rule);
    var out: Buffer = .empty;
    errdefer out.deinit(a);
    try out.print(a, "FREQ={s}", .{@tagName(rule.frequency)});
    const skip = rule.skip orelse .omit;
    // RFC 7529 requires RSCALE when SKIP is present.
    if (!rules.isGregorian(rule.rscale)) {
        try out.print(a, ";RSCALE={s}", .{rule.rscale.?});
    } else if (skip != .omit) {
        try out.appendSlice(a, ";RSCALE=GREGORIAN");
    }
    if (skip != .omit) try out.print(a, ";SKIP={s}", .{@tagName(skip)});
    if ((rule.interval orelse 1) != 1) try out.print(a, ";INTERVAL={d}", .{rule.interval.?});
    if (rule.count) |n| try out.print(a, ";COUNT={d}", .{n});
    if (rule.until) |until| try writeUntil(&out, a, until, zoned, zone);
    if ((rule.first_day_of_week orelse .mo) != .mo) try out.print(a, ";WKST={s}", .{@tagName(rule.first_day_of_week.?)});
    try writeList(&out, a, "BYMONTH", rule.by_month);
    try writeList(&out, a, "BYWEEKNO", rule.by_week_no);
    try writeList(&out, a, "BYYEARDAY", rule.by_year_day);
    try writeList(&out, a, "BYMONTHDAY", rule.by_month_day);
    try writeList(&out, a, "BYDAY", rule.by_day);
    try writeList(&out, a, "BYHOUR", rule.by_hour);
    try writeList(&out, a, "BYMINUTE", rule.by_minute);
    try writeList(&out, a, "BYSECOND", rule.by_second);
    try writeList(&out, a, "BYSETPOS", rule.by_set_position);
    for (out.items) |*c| c.* = std.ascii.toUpper(c.*);
    return out.toOwnedSlice(a);
}
