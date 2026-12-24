//! Changes are keyed by the original date, even after a move.
const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const search = @import("search.zig");
const Allocator = std.mem.Allocator;
const Id = []const u8;
const Error = search.Error || Allocator.Error;

// IDs have fixed lengths because series dates have four-digit years and whole seconds.
pub fn idOf(date: anytype) if (@TypeOf(date) == dt.Day) [10]u8 else [19]u8 {
    var buf: [26]u8 = undefined;
    _ = date.toStringBuffer(&buf) catch unreachable;
    return buf[0..if (@TypeOf(date) == dt.Day) 10 else 19].*;
}

fn readId(comptime T: type, id: Id) search.Error!T {
    const date = T.parse(id) orelse return error.InvalidRecurrenceId;
    try search.checkDate(date);
    // Other spellings would silently fail to cancel the date.
    if (!std.mem.eql(u8, id, &idOf(date))) return error.InvalidRecurrenceId;
    return date;
}

pub fn RecurrenceChanges(comptime T: type) type {
    return struct {
        const Self = @This();
        pub const Move = struct { id: Id, to: T };

        added: []const T = &.{},
        removed: []const Id = &.{},
        moved: []const Move = &.{},

        pub fn read(series: anytype) search.Error!Self {
            for (series.added) |date| try search.checkDate(date);
            for (series.removed) |id| _ = try readId(T, id);
            for (series.moved) |m| {
                _ = try readId(T, m.id);
                try search.checkDate(m.to);
            }
            return .{ .added = series.added, .removed = series.removed, .moved = series.moved };
        }

        pub fn isRemoved(c: Self, id: Id) bool {
            for (c.removed) |r| if (std.mem.eql(u8, r, id)) return true;
            return false;
        }

        pub fn isAdded(c: Self, date: T) bool {
            for (c.added) |d| if (std.meta.eql(d, date)) return true;
            return false;
        }

        pub fn isMoved(c: Self, id: Id) bool {
            for (c.moved) |m| if (std.mem.eql(u8, m.id, id)) return true;
            return false;
        }

        pub fn unchanged(c: Self, id: Id) bool {
            if (c.isRemoved(id) or c.isMoved(id)) return false;
            return c.added.len == 0 or !c.isAdded(T.parse(id).?);
        }
    };
}

pub fn Edit(comptime S: type) type {
    const T = @FieldType(S, "start");
    const Changes = RecurrenceChanges(T);
    return struct {
        /// Check the series without looking up the zone.
        pub fn init(series: S) search.Error!S {
            try search.checkSeries(series.start, series.rule);
            _ = try Changes.read(series);
            return series;
        }

        /// Each edit owns its changes and borrows the rule and zone.
        pub fn deinit(series: S, gpa: Allocator) void {
            if (series.arena) |state| state.promote(gpa).deinit();
        }

        pub fn add(series: S, gpa: Allocator, date: T) Error!S {
            try search.checkDate(date);
            _ = try init(series);
            return edit(series, gpa, &idOf(date), .{ .add = date });
        }

        pub fn remove(series: S, gpa: Allocator, id: Id) Error!S {
            return edit(series, gpa, id, .remove);
        }

        pub fn move(series: S, gpa: Allocator, id: Id, to: T) Error!S {
            try search.checkDate(to);
            if (std.mem.eql(u8, id, &idOf(to))) return restore(series, gpa, id);
            return edit(series, gpa, id, .{ .move = to });
        }

        pub fn restore(series: S, gpa: Allocator, id: Id) Error!S {
            return edit(series, gpa, id, .restore);
        }

        const Action = union(enum) { add: T, remove, move: T, restore };

        // Keep additions. Replace just this id's cancellation or move.
        fn edit(series: S, gpa: Allocator, id: Id, action: Action) Error!S {
            _ = try readId(T, id);
            var arena = std.heap.ArenaAllocator.init(gpa);
            errdefer arena.deinit();
            const a = arena.allocator();
            var added: std.ArrayList(T) = .empty;
            var removed: std.ArrayList(Id) = .empty;
            var moved: std.ArrayList(Changes.Move) = .empty;
            try added.appendSlice(a, series.added);
            for (series.removed) |r| {
                if (!std.mem.eql(u8, r, id)) try removed.append(a, try a.dupe(u8, r));
            }
            for (series.moved) |m| {
                if (!std.mem.eql(u8, m.id, id)) try moved.append(a, .{ .id = try a.dupe(u8, m.id), .to = m.to });
            }
            switch (action) {
                .add => |date| {
                    const c = Changes{ .added = series.added };
                    if (!c.isAdded(date)) try added.append(a, date);
                },
                .remove => try removed.append(a, try a.dupe(u8, id)),
                .move => |to| try moved.append(a, .{ .id = try a.dupe(u8, id), .to = to }),
                .restore => {},
            }
            var result = series;
            result.added = added.items;
            result.removed = removed.items;
            result.moved = moved.items;
            result.arena = arena.state;
            return init(result);
        }
    };
}
