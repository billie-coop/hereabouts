//! Searching a series without a zone, or by instant in the series' zone.
const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const zone_impl = @import("../datetime/zone.zig");
const search = @import("search.zig");
const day_ms = @import("clock.zig").day_ms;
const Rule = @import("rule.zig").RecurrenceRule;
const Allocator = std.mem.Allocator;
const Error = search.Error || Allocator.Error;

pub fn RecurrenceRange(comptime T: type) type {
    return struct {
        from: T,
        before: ?T = null,
        count: ?i64 = null,
    };
}

pub fn RecurrenceDate(comptime T: type) type {
    return struct {
        id: if (T == dt.Day) [10]u8 else [19]u8,
        start: T,
    };
}

pub const RecurrenceDateInZone = struct {
    id: [19]u8,
    start: dt.LocalDateTime,
    instant: dt.Instant,
};

pub fn RecurrenceSeries(comptime T: type) type {
    if (T != dt.Day and T != dt.LocalDateTime) @compileError("a series starts on a Day or LocalDateTime");
    return struct {
        const Self = @This();
        start: T,
        rule: Rule,

        /// TypeScript `recurrenceNext`. The first date strictly after the point.
        pub fn next(self: Self, after: T) Error!?RecurrenceDate(T) {
            var s = try Search(T, false).init(self);
            return s.nearest(try search.wall(after), false);
        }

        /// TypeScript `recurrencePrevious`. The last date strictly before the point.
        pub fn previous(self: Self, before: T) Error!?RecurrenceDate(T) {
            var s = try Search(T, false).init(self);
            return s.nearest(try search.wall(before), true);
        }

        /// TypeScript `recurrenceBetween`. Includes from, excludes before. Free with gpa.free.
        pub fn between(self: Self, gpa: Allocator, range: RecurrenceRange(T)) Error![]RecurrenceDate(T) {
            var s = try Search(T, false).init(self);
            return s.between(gpa, range);
        }
    };
}

pub const RecurrenceSeriesInZone = struct {
    start: dt.LocalDateTime,
    rule: Rule,
    zone: []const u8,

    pub const Point = union(enum) { day: dt.Day, instant: dt.Instant };
    const Zoned = Search(dt.LocalDateTime, true);

    /// TypeScript `recurrenceNextInZone`.
    pub fn nextInZone(self: RecurrenceSeriesInZone, after: dt.Instant) Error!?RecurrenceDateInZone {
        var s = try Zoned.init(self);
        try zone_impl.checkInstant(after);
        return s.nearest(after, false);
    }

    /// TypeScript `recurrencePreviousInZone`.
    pub fn previousInZone(self: RecurrenceSeriesInZone, before: dt.Instant) Error!?RecurrenceDateInZone {
        var s = try Zoned.init(self);
        try zone_impl.checkInstant(before);
        return s.nearest(before, true);
    }

    /// TypeScript `recurrenceBetweenInZone`. A day means its start in this zone. Free with gpa.free.
    pub fn betweenInZone(self: RecurrenceSeriesInZone, gpa: Allocator, range: RecurrenceRange(Point)) Error![]RecurrenceDateInZone {
        var s = try Zoned.init(self);
        return s.between(gpa, range);
    }
};

// IDs have fixed lengths because series dates have four-digit years and whole seconds.
fn idOf(date: anytype) if (@TypeOf(date) == dt.Day) [10]u8 else [19]u8 {
    var buf: [26]u8 = undefined;
    _ = date.toStringBuffer(&buf) catch unreachable;
    return buf[0..if (@TypeOf(date) == dt.Day) 10 else 19].*;
}

const Nearest = struct {
    nearest: bool = true,
    result: ?i64 = null,

    pub fn push(self: *Nearest, wall: i64) !bool {
        self.result = wall;
        return true;
    }
    pub fn found(self: *Nearest) bool {
        return self.result != null;
    }
};

// At a clock change, a skipped time can jump past a later wall time.
// Use both offsets to include all possible candidates, then compare instants.
fn wallsAround(zone: []const u8, t: i64) dt.Error!struct { lo: i64, hi: i64 } {
    const max = zone_impl.MAX_INSTANT;
    const now = try dt.timeZoneOffset(zone, std.math.clamp(t, -max, max));
    const earlier = try dt.timeZoneOffset(zone, std.math.clamp(t - day_ms, -max, max));
    return .{ .lo = t + @min(now, earlier), .hi = t + @max(now, earlier) };
}

fn less(_: void, a: RecurrenceDateInZone, b: RecurrenceDateInZone) bool {
    if (a.instant != b.instant) return a.instant < b.instant;
    // Keep the time the clock actually shows in preference to a skipped one.
    return std.mem.order(u8, &a.id, &b.id) == .gt;
}

fn Search(comptime T: type, comptime zoned: bool) type {
    return struct {
        const Self = @This();
        const Date = if (zoned) RecurrenceDateInZone else RecurrenceDate(T);
        const Point = if (zoned) RecurrenceSeriesInZone.Point else T;
        rule: search.Search,
        zone: []const u8,

        fn init(series: anytype) Error!Self {
            return .{
                .rule = try search.Search.init(series.start, series.rule),
                .zone = if (zoned) try dt.timeZoneId(series.zone) else "",
            };
        }

        fn point(s: *const Self, v: Point) Error!i64 {
            if (!zoned) return search.wall(v);
            switch (v) {
                .day => |d| return d.startInstant(s.zone),
                .instant => |t| {
                    try zone_impl.checkInstant(t);
                    return t;
                },
            }
        }

        fn date(s: *const Self, wall: i64) Error!Date {
            const start = search.dateFromWall(T, wall);
            const id = idOf(start);
            if (!zoned) return .{ .id = id, .start = start };
            const instant = try start.toInstant(s.zone, .{});
            return .{ .id = id, .start = try dt.LocalDateTime.fromInstant(instant, s.zone), .instant = instant };
        }

        const Results = struct {
            s: *const Self,
            from: i64,
            before: i64,
            gpa: ?Allocator = null,
            items: std.ArrayList(Date) = .empty,
            best: ?Date = null,
            back: bool = false,
            nearest: bool = false,

            pub fn push(r: *Results, wall: i64) Error!bool {
                const d = try r.s.date(wall);
                if (zoned and (d.instant < r.from or d.instant >= r.before)) return false;
                if (r.gpa) |a| {
                    try r.items.append(a, d);
                } else if (zoned) {
                    if (r.best) |b| {
                        if (d.instant != b.instant and (d.instant < b.instant) == r.back) return false;
                    }
                    r.best = d;
                }
                return false;
            }
            pub fn found(r: *Results) bool {
                return r.best != null;
            }
        };

        fn nearest(s: *Self, t: i64, back: bool) Error!?Date {
            var one: Nearest = .{};
            const pivot = if (zoned) blk: {
                const bounds = try wallsAround(s.zone, t);
                break :blk if (back) bounds.lo else bounds.hi;
            } else t;
            if (back) {
                try s.rule.scan(s.rule.first, pivot, true, &one);
            } else {
                try s.rule.scan(pivot + 1, search.end, false, &one);
            }
            if (!zoned) return if (one.result) |v| try s.date(v) else null;

            // Search the overlap too. The nearest wall time gives an outer
            // bound, even if the nearest instant belongs to another date.
            const bound = if (one.result) |v|
                try search.dateFromWall(T, v).toInstant(s.zone, .{})
            else if (back) t - day_ms else t + day_ms;
            const from = if (back) bound else t + 1;
            const before = if (back) t else bound + 1;
            var r = Results{ .s = s, .from = from, .before = before, .back = back };
            try s.rule.scan((try wallsAround(s.zone, from)).lo, (try wallsAround(s.zone, before)).hi, false, &r);
            return r.best;
        }

        fn between(s: *Self, a: Allocator, range: RecurrenceRange(Point)) Error![]Date {
            const from = try s.point(range.from);
            if ((range.before == null) == (range.count == null)) return error.InvalidRange;
            const before = if (range.before) |v| try s.point(v) else search.end + day_ms;
            var r = Results{ .s = s, .from = from, .before = before, .gpa = a };
            errdefer r.items.deinit(a);
            if (range.count) |count| {
                if (count < 0) return error.InvalidRangeCount;
                var after = from - 1;
                while (r.items.items.len < count) {
                    const d = try s.nearest(after, false) orelse break;
                    try r.items.append(a, d);
                    after = if (zoned) d.instant else try search.wall(d.start);
                }
            } else if (zoned) {
                try s.rule.scan((try wallsAround(s.zone, from)).lo, (try wallsAround(s.zone, before)).hi, false, &r);
                std.mem.sort(Date, r.items.items, {}, less);
                var len: usize = 0;
                for (r.items.items) |d| {
                    if (len > 0 and d.instant == r.items.items[len - 1].instant) continue;
                    r.items.items[len] = d;
                    len += 1;
                }
                r.items.items.len = len;
            } else {
                try s.rule.scan(from, before, false, &r);
            }
            return r.items.toOwnedSlice(a);
        }
    };
}
