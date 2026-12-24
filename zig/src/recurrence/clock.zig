//! The times in a period, in order. Index the product of hours, minutes and
//! seconds directly, so even a rule for every second needs no list of dates.
const std = @import("std");
const dt = @import("../datetime/datetime.zig");
const rules = @import("rule.zig");
const Rule = rules.RecurrenceRule;

pub const day_ms = 86_400_000;

const Field = struct {
    values: [60]u8 = undefined,
    len: usize = 0,
    mask: u64 = 0,

    fn init(list: ?[]const i32, fallback: i32) Field {
        var result: Field = .{};
        for (list orelse &.{fallback}) |v| {
            // There is no second 60 on these clocks.
            if (v < 60) result.mask |= @as(u64, 1) << @intCast(v);
        }
        var bits = result.mask;
        while (bits != 0) : (bits &= bits - 1) {
            result.values[result.len] = @ctz(bits);
            result.len += 1;
        }
        return result;
    }

    fn fits(self: *const Field, n: i64) bool {
        return self.mask & (@as(u64, 1) << @intCast(n)) != 0;
    }
};

/// At most 366 positions from either end. The lists can contain duplicates.
pub const Positions = struct {
    indexes: [732]usize = undefined,
    len: usize = 0,

    pub fn select(self: *Positions, list: []const i32, total: usize) void {
        var seen: [732]bool = @splat(false);
        self.len = 0;
        for (list) |p| {
            const n: usize = @abs(p);
            if (n > total) continue;
            const i = if (p > 0) n - 1 else total - n;
            const slot = if (i < 366) i else 732 - (total - i);
            if (seen[slot]) continue;
            seen[slot] = true;
            self.indexes[self.len] = i;
            self.len += 1;
        }
        std.mem.sort(usize, self.indexes[0..self.len], {}, std.sort.asc(usize));
    }
};

pub const Clock = struct {
    hours: Field,
    minutes: Field,
    seconds: Field,
    // For subdaily rules the step supplies the fields down to its unit.
    unit: i64,
    step: i64,
    filters: bool,
    len: usize,
    positions: ?Positions = null,

    pub fn init(rule: Rule, time: dt.TimeOfDay) Clock {
        const unit: i64 = switch (rule.frequency) {
            .hourly => 3_600_000,
            .minutely => 60_000,
            .secondly => 1_000,
            else => day_ms,
        };
        // A step longer than the supported span never lands on another day.
        const step = @min(unit *| (rule.interval orelse 1), 4_000_000 * day_ms);
        var c = Clock{
            .hours = Field.init(rule.by_hour, time.hour),
            .minutes = Field.init(rule.by_minute, time.minute),
            .seconds = Field.init(rule.by_second, time.second),
            .unit = unit,
            .step = step,
            .filters = rule.by_hour != null or (unit <= 60_000 and rule.by_minute != null) or
                (unit == 1000 and rule.by_second != null),
            .len = 1,
        };
        if (unit == day_ms) c.len *= c.hours.len;
        if (unit > 60_000) c.len *= c.minutes.len;
        if (unit > 1_000) c.len *= c.seconds.len;
        if (c.seconds.len == 0) c.len = 0;
        if (unit < day_ms and rule.by_set_position != null) {
            c.positions = .{};
            c.positions.?.select(rule.by_set_position.?, c.len);
            c.len = c.positions.?.len;
        }
        return c;
    }

    /// The ith time relative to midnight, or to the start of a subdaily step.
    pub fn at(c: *const Clock, i: usize) i64 {
        var k = if (c.positions) |*p| p.indexes[i] else i;
        if (c.unit == 1000) return 0;
        var ms = @as(i64, c.seconds.values[k % c.seconds.len]) * 1000;
        if (c.unit == 60_000) return ms;
        k /= c.seconds.len;
        ms += @as(i64, c.minutes.values[k % c.minutes.len]) * 60_000;
        if (c.unit == day_ms) ms += @as(i64, c.hours.values[k / c.minutes.len]) * 3_600_000;
        return ms;
    }

    pub fn fits(c: *const Clock, rule: Rule, offset: i64) bool {
        if (rule.by_hour != null and !c.hours.fits(@divFloor(offset, 3_600_000))) return false;
        if (c.unit <= 60_000 and rule.by_minute != null and !c.minutes.fits(@mod(@divFloor(offset, 60_000), 60))) return false;
        if (c.unit == 1000 and rule.by_second != null and !c.seconds.fits(@mod(@divFloor(offset, 1000), 60))) return false;
        return true;
    }
};
