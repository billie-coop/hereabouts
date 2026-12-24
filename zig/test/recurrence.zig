const std = @import("std");
const h = @import("hereabouts");
const rec = h.recurrence;
const Rule = rec.RecurrenceRule;
const Allocator = std.mem.Allocator;

const cases = @import("cases");
const Value = std.json.Value;
const String = []const u8;
const testing = std.testing;

fn roundTrip(gpa: Allocator) !void {
    const input = "FREQ=YEARLY;RSCALE=HEBREW;BYMONTH=05L,6,5,6;BYDAY=-1TU,MO,MO;BYSETPOS=-1,2,2";
    const rule = try Rule.fromString(gpa, input);
    defer rule.deinit(gpa);
    const output = try rule.toString(gpa);
    defer gpa.free(output);
    try testing.expectEqualStrings("FREQ=YEARLY;RSCALE=HEBREW;BYMONTH=5,5L,6;BYDAY=MO,-1TU;BYSETPOS=2,-1", output);
    try testing.expectEqualStrings("5L", rule.by_month.?[0]);
    try testing.expectEqual(4, rule.by_month.?.len);
    try testing.expectEqual(null, try Rule.parse(gpa, "FREQ=YEARLY;BYDAY=MO;BYMONTH=13"));
}

test "reading and writing free all allocations on success and failure" {
    try testing.checkAllAllocationFailures(testing.allocator, roundTrip, .{});
}

test "rule errors identify the invalid field or combination" {
    const a = testing.allocator;
    try testing.expectError(error.CountWithUntil, Rule.fromString(a, "FREQ=DAILY;COUNT=1;UNTIL=20260101"));
    try testing.expectError(error.DuplicatePart, Rule.fromString(a, "FREQ=DAILY;freq=weekly"));
    try testing.expectError(error.UntilNeedsZone, Rule.fromString(a, "FREQ=DAILY;UNTIL=20260101T090000Z"));
    try testing.expectError(error.InvalidByDay, Rule.init(.{ .frequency = .weekly, .by_day = &.{.{ .day = .tu, .nth_of_period = 2 }} }));
    try testing.expectError(error.InvalidByMonthDay, Rule.init(.{ .frequency = .monthly, .by_month_day = &.{0} }));
}

test "a UTC until in a zone" {
    const a = testing.allocator;
    const s = "FREQ=DAILY;UNTIL=20261231T140000Z";
    const rule = (try Rule.parseInZone(a, s, "America/New_York")).?;
    defer rule.deinit(a);
    try testing.expectEqual(9, rule.until.?.local.time.hour);
    const output = try rule.toStringInZone(a, "America/New_York");
    defer a.free(output);
    try testing.expectEqualStrings(s, output);
}

fn optional(comptime T: type, a: Allocator, v: Value, name: String) !?T {
    const item = v.object.get(name) orelse return null;
    return try std.json.parseFromValueLeaky(T, a, item, .{});
}

fn argRule(a: Allocator, v: Value) !Rule {
    var rule = Rule{
        .frequency = (try optional(rec.RecurrenceFrequency, a, v, "frequency")).?,
        .interval = try optional(i64, a, v, "interval"),
        .rscale = try optional(String, a, v, "rscale"),
        .skip = try optional(rec.RecurrenceSkip, a, v, "skip"),
        .first_day_of_week = try optional(rec.RecurrenceWeekday, a, v, "firstDayOfWeek"),
        .by_month = try optional([]const String, a, v, "byMonth"),
        .by_month_day = try optional([]const i32, a, v, "byMonthDay"),
        .by_year_day = try optional([]const i32, a, v, "byYearDay"),
        .by_week_no = try optional([]const i32, a, v, "byWeekNo"),
        .by_hour = try optional([]const i32, a, v, "byHour"),
        .by_minute = try optional([]const i32, a, v, "byMinute"),
        .by_second = try optional([]const i32, a, v, "bySecond"),
        .by_set_position = try optional([]const i32, a, v, "bySetPosition"),
        .count = try optional(i64, a, v, "count"),
    };
    if (v.object.get("byDay")) |days| {
        const list = try a.alloc(rec.RecurrenceDay, days.array.items.len);
        for (days.array.items, list) |d, *item| {
            item.* = .{
                .day = (try optional(rec.RecurrenceWeekday, a, d, "day")).?,
                .nth_of_period = try optional(i32, a, d, "nthOfPeriod"),
            };
        }
        rule.by_day = list;
    }
    if (v.object.get("until")) |until| {
        rule.until = if (until.object.contains("time"))
            .{ .local = try std.json.parseFromValueLeaky(h.datetime.LocalDateTime, a, until, .{}) }
        else
            .{ .day = try std.json.parseFromValueLeaky(h.datetime.Day, a, until, .{}) };
    }
    return rule;
}

fn checkRead(a: Allocator, s: String, zone: ?String, want: Value) !void {
    const parsed = if (zone) |z| Rule.parseInZone(a, s, z) else Rule.parse(a, s);
    const read = if (zone) |z| Rule.fromStringInZone(a, s, z) else Rule.fromString(a, s);
    if (want.object.get("error")) |err| {
        if (std.mem.startsWith(u8, err.string, "Unknown time zone")) {
            try testing.expectError(error.UnknownTimeZone, parsed);
            return testing.expectError(error.UnknownTimeZone, read);
        }
        try testing.expectEqual(null, try parsed);
        if (read) |_| return error.ExpectedInvalidRule else |e| switch (e) {
            error.OutOfMemory, error.UnknownTimeZone => return e,
            else => return,
        }
    }
    const expected = try argRule(a, want);
    for ([_]Rule{ try read, (try parsed) orelse return error.MissingRule }) |r| {
        var actual = r;
        actual.arena = null;
        try testing.expectEqualDeep(expected, actual);
    }
}

fn run(a: Allocator, name: String, args: []const Value, want: Value) !void {
    const zone = if (args.len > 1) args[1].string else null;
    if (std.mem.eql(u8, name, "recurrenceRuleFromString") or std.mem.eql(u8, name, "recurrenceRuleFromStringInZone")) {
        return checkRead(a, args[0].string, zone, want);
    }
    const rule = try argRule(a, args[0]);
    if (std.mem.eql(u8, name, "isRecurrenceRule")) {
        try testing.expectEqual(want.bool, rec.isRecurrenceRule(rule));
        if (want.bool) return testing.expectEqualDeep(rule, try Rule.init(rule));
        if (Rule.init(rule)) |_| return error.ExpectedInvalidRule else |_| return;
    }
    if (std.mem.eql(u8, name, "recurrenceRuleToString") or std.mem.eql(u8, name, "recurrenceRuleToStringInZone")) {
        const written = if (zone) |z| rule.toStringInZone(a, z) else rule.toString(a);
        if (want == .string) return testing.expectEqualStrings(want.string, try written);
        const message = want.object.get("error").?.string;
        if (std.mem.startsWith(u8, message, "Unknown time zone")) return testing.expectError(error.UnknownTimeZone, written);
        if (std.mem.startsWith(u8, message, "RRULE text")) return testing.expectError(error.UntilOutOfRange, written);
        if (Rule.init(rule)) |_| return error.ExpectedInvalidRule else |err| return testing.expectError(err, written);
    }
    return error.UnknownFunction;
}

test "recurrence conformance" {
    const parsed = try std.json.parseFromSlice(Value, testing.allocator, cases.json, .{});
    defer parsed.deinit();
    for (parsed.value.array.items, 1..) |c, i| {
        var arena = std.heap.ArenaAllocator.init(testing.allocator);
        defer arena.deinit();
        errdefer std.debug.print("case {d}: {f}\n", .{ i, std.json.fmt(c, .{}) });
        const obj = c.object;
        try run(arena.allocator(), obj.get("fn").?.string, obj.get("args").?.array.items, obj.get("result").?);
    }
}
