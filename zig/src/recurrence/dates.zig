//! Searching a series without a zone, or by instant in the series' zone.
const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const zone_impl = @import("../datetime/zone.zig");
const search = @import("search.zig");
const day_ms = @import("clock.zig").day_ms;
const changes = @import("changes.zig");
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
        added: []const T = &.{},
        removed: []const []const u8 = &.{},
        moved: []const changes.RecurrenceChanges(T).Move = &.{},
        arena: ?std.heap.ArenaAllocator.State = null,

        const Edit = changes.Edit(@This());
        pub const init = Edit.init;
        pub const deinit = Edit.deinit;
        pub const add = Edit.add;
        pub const remove = Edit.remove;
        pub const move = Edit.move;
        pub const restore = Edit.restore;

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
    added: []const dt.LocalDateTime = &.{},
    removed: []const []const u8 = &.{},
    moved: []const changes.RecurrenceChanges(dt.LocalDateTime).Move = &.{},
    arena: ?std.heap.ArenaAllocator.State = null,

    const Edit = changes.Edit(@This());
    pub const init = Edit.init;
    pub const deinit = Edit.deinit;
    pub const add = Edit.add;
    pub const remove = Edit.remove;
    pub const move = Edit.move;
    pub const restore = Edit.restore;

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

pub fn isRecurrenceSeries(series: anytype) bool {
    const S = @TypeOf(series);
    if (S != RecurrenceSeries(dt.Day) and S != RecurrenceSeries(dt.LocalDateTime) and S != RecurrenceSeriesInZone) return false;
    _ = S.init(series) catch return false;
    return true;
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
        const Changes = changes.RecurrenceChanges(T);
        rule: search.Search,
        edits: Changes,
        zone: []const u8,

        fn init(series: anytype) Error!Self {
            return .{
                .rule = try search.Search.init(series.start, series.rule),
                .edits = try Changes.read(series),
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
            const id = changes.idOf(start);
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
                } else {
                    if (r.best) |b| {
                        if (at(d) != at(b) and (at(d) < at(b)) == r.back) return false;
                    }
                    r.best = d;
                }
                return false;
            }
            pub fn found(r: *Results) bool {
                return r.best != null;
            }
        };

        fn ruleNearest(s: *Self, t: i64, back: bool) Error!?Date {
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
            try s.scan(&r);
            return r.best;
        }

        fn at(d: Date) i64 {
            return if (zoned) d.instant else search.wall(d.start) catch unreachable;
        }

        fn inOrder(_: void, a: Date, b: Date) bool {
            if (at(a) != at(b)) return at(a) < at(b);
            return std.mem.order(u8, &a.id, &b.id) == .lt;
        }

        // A move can come from outside the range, or the rule can have
        // changed since the move. Check its original id at that instant.
        fn exists(s: *Self, original: T) Error!bool {
            if (s.edits.isAdded(original)) return true;
            const t = if (zoned) try original.toInstant(s.zone, .{}) else try search.wall(original);
            var r = Results{ .s = s, .from = t, .before = t + 1 };
            try s.scan(&r);
            const found = r.best orelse return false;
            return std.mem.eql(u8, &found.id, &changes.idOf(original));
        }

        fn scan(s: *Self, r: *Results) Error!void {
            const from = if (zoned) (try wallsAround(s.zone, r.from)).lo else r.from;
            const before = if (zoned) (try wallsAround(s.zone, r.before)).hi else r.before;
            try s.rule.scan(from, before, false, r);
        }

        fn include(s: *Self, r: *Results, original: T, to: T, moved: bool) Error!void {
            var d = try s.date(try search.wall(to));
            if (at(d) < r.from or at(d) >= r.before) return;
            d.id = changes.idOf(original);
            if (s.edits.isRemoved(&d.id)) return;
            if (r.best) |best| {
                if (inOrder({}, d, best) == r.back) return;
            }
            if (moved and !try s.exists(original)) return;
            if (r.gpa) |a| try r.items.append(a, d) else r.best = d;
        }

        fn merge(s: *Self, r: *Results) Error!void {
            const c = s.edits;
            const len = r.items.items.len;
            for (c.added, 0..) |d, i| {
                const earlier = Changes{ .added = c.added[0..i] };
                if (earlier.isAdded(d) or c.isMoved(&changes.idOf(d))) continue;
                try s.include(r, d, d, false);
            }
            for (c.moved, 0..) |m, i| {
                const later = Changes{ .moved = c.moved[i + 1 ..] };
                if (later.isMoved(m.id)) continue;
                try s.include(r, T.parse(m.id).?, m.to, true);
            }
            if (r.items.items.len > len) std.mem.sort(Date, r.items.items, {}, inOrder);
        }

        fn unchangedNearest(s: *Self, t: i64, back: bool) Error!?Date {
            var cursor = t;
            while (try s.ruleNearest(cursor, back)) |d| {
                if (s.edits.unchanged(&d.id)) return d;
                cursor = at(d);
            }
            return null;
        }

        fn nearest(s: *Self, t: i64, back: bool) Error!?Date {
            var r = Results{
                .s = s,
                .from = if (back) std.math.minInt(i64) else t + 1,
                .before = if (back) t else std.math.maxInt(i64),
                .back = back,
                .best = try s.unchangedNearest(t, back),
            };
            try s.merge(&r);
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
                if (count == 0) return &.{};
                var after = from - 1;
                while (r.items.items.len < count) {
                    const d = try s.unchangedNearest(after, false) orelse break;
                    try r.items.append(a, d);
                    after = at(d);
                }
                // Include ties at the cutoff before taking the first count.
                if (r.items.items.len == count) r.before = after + 1;
            } else {
                try s.scan(&r);
                if (zoned) std.mem.sort(Date, r.items.items, {}, less);
                var len: usize = 0;
                var last: ?i64 = null;
                for (r.items.items) |d| {
                    // Resolve a clock gap before applying any cancellation.
                    if (zoned) {
                        if (last == d.instant) continue;
                        last = d.instant;
                    }
                    if (!s.edits.unchanged(&d.id)) continue;
                    r.items.items[len] = d;
                    len += 1;
                }
                r.items.items.len = len;
            }
            try s.merge(&r);
            if (range.count) |count| {
                if (r.items.items.len > count) r.items.items.len = @intCast(count);
            }
            return r.items.toOwnedSlice(a);
        }
    };
}
