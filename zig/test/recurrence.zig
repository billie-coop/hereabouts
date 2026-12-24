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
    if (args[0] == .object and args[0].object.contains("start")) {
        if (args[0].object.contains("zone")) return checkDates(Zoned, a, name, args, want);
        const timed = args[0].object.get("start").?.object.contains("time");
        return if (timed) checkDates(Times, a, name, args, want) else checkDates(Days, a, name, args, want);
    }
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

const dt = h.datetime;
const Day = dt.Day;
const Local = dt.LocalDateTime;
const Days = rec.RecurrenceSeries(Day);
const Times = rec.RecurrenceSeries(Local);
const Zoned = rec.RecurrenceSeriesInZone;

test "a second Tuesday and a count including the start" {
    const start = try Day.fromString("2026-12-01");
    const s = Days{ .start = start, .rule = .{ .frequency = .monthly, .by_day = &.{.{ .day = .tu, .nth_of_period = 2 }}, .count = 2 } };
    const next = (try s.next(start)).?;
    try testing.expectEqualStrings("2026-12-08", &next.id);
    try testing.expectEqual(start, (try s.previous(next.start)).?.start);
    const all = try s.between(testing.allocator, .{ .from = start, .count = 4 });
    defer testing.allocator.free(all);
    try testing.expectEqual(2, all.len);
}

test "a skipped time retains its id" {
    const start = try Local.fromString("2026-03-07T02:30");
    const zone = "America/New_York";
    const s = Zoned{ .zone = zone, .start = start, .rule = .{ .frequency = .daily } };
    const next = (try s.nextInZone(try start.toInstant(zone, .{}))).?;
    try testing.expectEqualStrings("2026-03-08T02:30:00", &next.id);
    try testing.expectEqual(3, next.start.time.hour);
    try testing.expectEqual(start, (try s.previousInZone(next.instant)).?.start);
    const all = try s.betweenInZone(testing.allocator, .{ .from = .{ .day = start.day }, .before = .{ .instant = next.instant } });
    defer testing.allocator.free(all);
    try testing.expectEqual(1, all.len);
}

fn point(comptime T: type, a: Allocator, v: Value) !T {
    if (T == Zoned.Point) {
        return if (v == .integer) .{ .instant = v.integer } else .{ .day = try point(Day, a, v) };
    }
    return std.json.parseFromValueLeaky(T, a, v, .{});
}

fn checkDate(a: Allocator, want: Value, actual: anytype) !void {
    const o = want.object;
    try testing.expectEqualStrings(o.get("id").?.string, &actual.id);
    try testing.expectEqual(try point(@TypeOf(actual.start), a, o.get("start").?), actual.start);
    if (@hasField(@TypeOf(actual), "instant")) try testing.expectEqual(o.get("instant").?.integer, actual.instant);
}

fn argSeries(comptime S: type, a: Allocator, v: Value) !S {
    const T = @FieldType(S, "start");
    const start = try point(T, a, v.object.get("start").?);
    const rule = try argRule(a, v.object.get("rule").?);
    var s = if (S == Zoned)
        S{ .start = start, .rule = rule, .zone = v.object.get("zone").?.string }
    else
        S{ .start = start, .rule = rule };
    s.added = try optional([]const T, a, v, "added") orelse &.{};
    s.removed = try optional([]const String, a, v, "removed") orelse &.{};
    if (v.object.get("moved")) |moves| {
        const list = try a.alloc(rec.RecurrenceChanges(T).Move, moves.object.count());
        var it = moves.object.iterator();
        for (list) |*m| {
            const entry = it.next().?;
            m.* = .{ .id = entry.key_ptr.*, .to = try point(T, a, entry.value_ptr.*) };
        }
        s.moved = list;
    }
    return s;
}

fn checkDates(comptime S: type, a: Allocator, name: String, args: []const Value, want: Value) !void {
    const T = @FieldType(S, "start");
    const s = try argSeries(S, a, args[0]);
    if (std.mem.eql(u8, name, "isRecurrenceSeries")) {
        try testing.expectEqual(want.bool, rec.isRecurrenceSeries(s));
        if (want.bool) return testing.expectEqualDeep(s, try S.init(s));
        if (S.init(s)) |_| return error.ExpectedInvalidSeries else |_| return;
    }
    const bound = args[1];
    const edit: ?(anyerror!S) = if (std.mem.eql(u8, name, "recurrenceAdd"))
        s.add(a, try point(T, a, bound))
    else if (std.mem.eql(u8, name, "recurrenceRemove"))
        s.remove(a, bound.string)
    else if (std.mem.eql(u8, name, "recurrenceMove"))
        s.move(a, bound.string, try point(T, a, args[2]))
    else if (std.mem.eql(u8, name, "recurrenceRestore"))
        s.restore(a, bound.string)
    else
        null;
    if (edit) |result| {
        if (want.object.contains("error")) {
            if (result) |_| return error.ExpectedInvalidEdit else |err| switch (err) {
                error.InvalidRecurrenceId, error.InvalidSeriesDate => return,
                else => return err,
            }
        }
        var actual = try result;
        actual.arena = null;
        return testing.expectEqualDeep(try argSeries(S, a, want), actual);
    }
    if (std.mem.eql(u8, name, "recurrenceBetween") or std.mem.eql(u8, name, "recurrenceBetweenInZone")) {
        const P = if (S == Zoned) Zoned.Point else T;
        const range: rec.RecurrenceRange(P) = .{
            .from = try point(P, a, bound.object.get("from").?),
            .before = if (bound.object.get("before")) |v| try point(P, a, v) else null,
            .count = try optional(i64, a, bound, "count"),
        };
        const actual = if (S == Zoned) try s.betweenInZone(a, range) else try s.between(a, range);
        try testing.expectEqual(want.array.items.len, actual.len);
        for (want.array.items, actual) |w, d| try checkDate(a, w, d);
        return;
    }
    const got = if (S == Zoned) blk: {
        if (std.mem.eql(u8, name, "recurrenceNextInZone")) break :blk try s.nextInZone(bound.integer);
        if (std.mem.eql(u8, name, "recurrencePreviousInZone")) break :blk try s.previousInZone(bound.integer);
        return error.UnknownFunction;
    } else blk: {
        const p = try point(T, a, bound);
        if (std.mem.eql(u8, name, "recurrenceNext")) break :blk try s.next(p);
        if (std.mem.eql(u8, name, "recurrencePrevious")) break :blk try s.previous(p);
        return error.UnknownFunction;
    };
    if (want == .null) return testing.expectEqual(null, got);
    try checkDate(a, want, got orelse return error.MissingDate);
}

test "impossible calendar and clock combinations terminate in both directions" {
    const start = try Local.fromString("2026-12-22T09:00");
    const last = try Local.fromString("9999-12-31T23:59");
    for ([_]String{
        "FREQ=MONTHLY;INTERVAL=12;BYMONTH=1",
        "FREQ=WEEKLY;BYDAY=MO;BYSETPOS=2",
        "FREQ=DAILY;BYHOUR=1;BYSETPOS=2",
        "FREQ=HOURLY;INTERVAL=168;BYDAY=MO",
        "FREQ=MINUTELY;BYSECOND=60",
        "FREQ=SECONDLY;INTERVAL=7;BYDAY=MO;BYHOUR=9;BYMINUTE=0;BYSECOND=0",
        "FREQ=YEARLY;INTERVAL=9007199254740991",
        "FREQ=HOURLY;INTERVAL=9007199254740991",
    }) |text| {
        const rule = try Rule.fromString(testing.allocator, text);
        defer rule.deinit(testing.allocator);
        const s = Times{ .start = start, .rule = rule };
        try testing.expectEqual(null, try s.next(start));
        try testing.expectEqual(start, (try s.previous(last)).?.start);
    }
}

test "a count across years of filtered seconds" {
    const start = try Local.fromString("2000-01-01T00:00");
    const s = Times{ .start = start, .rule = .{ .frequency = .secondly, .by_second = &.{0}, .count = 14400001 } };
    const last = try start.add(.{ .days = 10000 });
    try testing.expectEqual(null, try s.next(last));
    try testing.expectEqual(last, (try s.previous(try last.add(.{ .millis = 1 }))).?.start);
}

test "invalid series and ranges" {
    const start = try Day.fromString("2026-01-01");
    const s = Days{ .start = start, .rule = .{ .frequency = .daily } };
    try testing.expectError(error.InvalidRange, s.between(testing.allocator, .{ .from = start }));
    try testing.expectError(error.InvalidRange, s.between(testing.allocator, .{ .from = start, .before = start, .count = 0 }));
    try testing.expectError(error.InvalidRangeCount, s.between(testing.allocator, .{ .from = start, .count = -1 }));
    try testing.expectError(error.TimeRequired, (Days{ .start = start, .rule = .{ .frequency = .hourly } }).next(start));
    try testing.expectError(error.UnsupportedCalendar, (Days{ .start = start, .rule = .{ .frequency = .daily, .rscale = "chinese" } }).next(start));
    const local = try Local.fromString("2026-01-01T12:00");
    try testing.expectError(error.InvalidSeriesDate, (Times{ .start = try local.add(.{ .millis = 1 }), .rule = s.rule }).next(local));
    try testing.expectError(error.UnknownTimeZone, (Zoned{ .start = local, .zone = "Mars/Base", .rule = s.rule }).nextInZone(0));
}

fn rangeAllocations(a: Allocator) !void {
    const start = try Local.fromString("2026-03-08T00:00");
    const s = Zoned{ .zone = "America/New_York", .start = start, .rule = .{ .frequency = .hourly } };
    const results = try s.betweenInZone(a, .{ .from = .{ .day = start.day }, .before = .{ .day = try start.day.add(.{ .days = 1 }) } });
    defer a.free(results);
    try testing.expectEqual(23, results.len);
    try testing.expectEqualStrings("2026-03-08T03:00:00", &results[2].id);
}

test "range results own one slice and no separate id strings" {
    try testing.checkAllAllocationFailures(testing.allocator, rangeAllocations, .{});
}

fn editAllocations(a: Allocator) !void {
    const start = try Day.fromString("2027-01-05");
    const extra = try Day.fromString("2027-01-23");
    const lessons = try Days.init(.{ .start = start, .rule = .{ .frequency = .weekly, .count = 3 } });
    const edited = blk: {
        const added = try lessons.add(a, extra);
        defer added.deinit(a);
        var id = "2027-01-12".*;
        const moved = try added.move(a, &id, extra);
        defer moved.deinit(a);
        id[0] = '9';
        try testing.expectEqualStrings("2027-01-12", moved.moved[0].id);
        const removed = try moved.remove(a, "2027-01-19");
        defer removed.deinit(a);
        try testing.expectEqual(0, moved.removed.len);
        break :blk try removed.remove(a, "2027-01-05");
    };
    defer edited.deinit(a);
    try testing.expectEqual(0, lessons.added.len);
    try testing.expectEqual(12, (try lessons.next(start)).?.start.day);
    const next = (try edited.next(start)).?;
    try testing.expectEqualStrings("2027-01-12", &next.id);
    try testing.expectEqual(extra, next.start);
    const both = try edited.between(a, .{ .from = start, .count = 3 });
    defer a.free(both);
    try testing.expectEqual(2, both.len);
    try testing.expectEqualStrings("2027-01-23", &both[1].id);
    const restored = try edited.restore(a, &next.id);
    defer restored.deinit(a);
    try testing.expectEqual(12, (try restored.next(start)).?.start.day);
}

test "edits own their changes and leave earlier series intact" {
    try testing.checkAllAllocationFailures(testing.allocator, editAllocations, .{});
}

test "series checks and edits leave a zone lookup to the search" {
    const start = try Local.fromString("2027-03-13T02:30");
    const s = try Zoned.init(.{ .start = start, .rule = .{ .frequency = .daily }, .zone = "Mars/Base" });
    const moved = try s.move(testing.allocator, "2027-03-14T02:30:00", start);
    defer moved.deinit(testing.allocator);
    try testing.expect(rec.isRecurrenceSeries(moved));
    try testing.expectError(error.UnknownTimeZone, moved.nextInZone(0));
    try testing.expectError(error.InvalidRecurrenceId, s.restore(testing.allocator, "2027-03-14T02:30"));
}

test "searches and edits check changes even outside the requested range" {
    const start = try Day.fromString("2027-01-05");
    const s = Days{ .start = start, .rule = .{ .frequency = .daily }, .removed = &.{"2028-01-5"} };
    try testing.expect(!rec.isRecurrenceSeries(s.rule));
    try testing.expect(!rec.isRecurrenceSeries(s));
    try testing.expectError(error.InvalidRecurrenceId, s.next(start));
    try testing.expectError(error.InvalidRecurrenceId, s.previous(start));
    try testing.expectError(error.InvalidRecurrenceId, s.between(testing.allocator, .{ .from = start, .count = 0 }));
    try testing.expectError(error.InvalidRecurrenceId, s.remove(testing.allocator, "2027-01-05"));
}
