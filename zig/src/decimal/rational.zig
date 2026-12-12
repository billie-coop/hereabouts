//! Arbitrary precision rationals: a numerator and denominator decimal.
//! Port of `packages/hereabouts/src/decimal/rational.ts`.

const std = @import("std");
const Allocator = std.mem.Allocator;
const ArenaAllocator = std.heap.ArenaAllocator;

const dec = @import("decimal.zig");
const Decimal = dec.Decimal;
const MathContext = dec.MathContext;

pub const Rational = struct {
    numerator: Decimal,
    denominator: Decimal,

    /// Free a rational returned by a function in this package.
    pub fn deinit(self: Rational, gpa: Allocator) void {
        self.numerator.deinit(gpa);
        self.denominator.deinit(gpa);
    }
};

pub const Error = dec.ParseError || dec.Error;

/// A decimal, or the named constants 'e' and 'pi' (any case).
fn fromString(a: Allocator, s: []const u8) Error!Decimal {
    if (std.ascii.eqlIgnoreCase(s, "e")) return dec.E;
    if (std.ascii.eqlIgnoreCase(s, "pi")) return dec.PI;
    return dec.parse(a, s);
}

/// Whitespace removed by JavaScript's String.prototype.trim (the ASCII part).
const WHITESPACE = " \t\n\r\x0b\x0c";

fn parseImpl(a: Allocator, s: []const u8) Error!Rational {
    if (std.mem.indexOfScalar(u8, s, '/')) |i| {
        return .{
            .numerator = try fromString(a, std.mem.trim(u8, s[0..i], WHITESPACE)),
            .denominator = try fromString(a, std.mem.trim(u8, s[i + 1 ..], WHITESPACE)),
        };
    }
    return .{ .numerator = try fromString(a, s), .denominator = dec.ONE };
}

fn cloneRational(gpa: Allocator, r: Rational) Allocator.Error!Rational {
    const n = try dec.clone(gpa, r.numerator);
    errdefer n.deinit(gpa);
    return .{ .numerator = n, .denominator = try dec.clone(gpa, r.denominator) };
}

/// Parse "numerator / denominator" or a single value; either side may be 'e' or 'pi'.
pub fn parse(gpa: Allocator, s: []const u8) Error!Rational {
    var arena = ArenaAllocator.init(gpa);
    defer arena.deinit();
    return cloneRational(gpa, try parseImpl(arena.allocator(), s));
}

/// A rational from two decimals (copied).
pub fn init(gpa: Allocator, numerator: Decimal, denominator: Decimal) Allocator.Error!Rational {
    return cloneRational(gpa, .{ .numerator = numerator, .denominator = denominator });
}

/// The rational in lowest terms: both parts scaled to integers, then divided by their
/// greatest common divisor (9 / 18 -> 1 / 2, 1.5 / 2.5 -> 3 / 5). Infinite, NaN and zero
/// denominators are left as they are; a zero numerator gives 0 / 1. Allocates in `a`.
fn reduce(a: Allocator, n: Decimal, d: Decimal) dec.Error!Rational {
    if (!dec.isFinite(n) or !dec.isFinite(d) or dec.isZero(d)) return .{ .numerator = n, .denominator = d };
    if (dec.isZero(n)) return .{ .numerator = dec.ZERO, .denominator = dec.ONE };
    const k = @max(dec.scale(n), dec.scale(d), 0);
    // Integers with exponent 0 (1e12 as 1000000000000), so the exact divisions below don't
    // meet divide's handling of positive exponents.
    const x = try dec.setScale(a, try dec.movePoint(a, n, k), 0, .half_even);
    const y = try dec.setScale(a, try dec.movePoint(a, d, k), 0, .half_even);
    var p = x;
    var q = y;
    while (!dec.isZero(q)) {
        const r = try dec.mod(a, p, q);
        p = q;
        q = r;
    }
    const g = if (dec.isNegative(p)) try dec.negate(a, p) else p;
    return .{
        .numerator = try dec.divide(a, x, g, .{ .scale = 0 }),
        .denominator = try dec.divide(a, y, g, .{ .scale = 0 }),
    };
}

/// Compare u to v, returning -1, 0 or 1.
pub fn compare(gpa: Allocator, u: Rational, v: Rational, context: MathContext) dec.Error!i32 {
    var arena = ArenaAllocator.init(gpa);
    defer arena.deinit();
    const a = arena.allocator();
    const x = try dec.multiply(a, u.numerator, v.denominator, context);
    const y = try dec.multiply(a, v.numerator, u.denominator, context);
    return dec.compare(a, x, y, false);
}

pub fn add(gpa: Allocator, u: Rational, v: Rational, context: MathContext) dec.Error!Rational {
    var arena = ArenaAllocator.init(gpa);
    defer arena.deinit();
    const a = arena.allocator();
    const x = try dec.multiply(a, u.numerator, v.denominator, context);
    const y = try dec.multiply(a, v.numerator, u.denominator, context);
    return cloneRational(gpa, try reduce(
        a,
        try dec.add(a, x, y),
        try dec.multiply(a, u.denominator, v.denominator, context),
    ));
}

pub fn subtract(gpa: Allocator, u: Rational, v: Rational, context: MathContext) dec.Error!Rational {
    var arena = ArenaAllocator.init(gpa);
    defer arena.deinit();
    const a = arena.allocator();
    const x = try dec.multiply(a, u.numerator, v.denominator, context);
    const y = try dec.multiply(a, v.numerator, u.denominator, context);
    return cloneRational(gpa, try reduce(
        a,
        try dec.subtract(a, x, y),
        try dec.multiply(a, u.denominator, v.denominator, context),
    ));
}

pub fn multiply(gpa: Allocator, u: Rational, v: Rational, context: MathContext) dec.Error!Rational {
    var arena = ArenaAllocator.init(gpa);
    defer arena.deinit();
    const a = arena.allocator();
    return cloneRational(gpa, try reduce(
        a,
        try dec.multiply(a, u.numerator, v.numerator, context),
        try dec.multiply(a, u.denominator, v.denominator, context),
    ));
}

pub fn divide(gpa: Allocator, u: Rational, v: Rational, context: MathContext) dec.Error!Rational {
    var arena = ArenaAllocator.init(gpa);
    defer arena.deinit();
    const a = arena.allocator();
    return cloneRational(gpa, try reduce(
        a,
        try dec.multiply(a, u.numerator, v.denominator, context),
        try dec.multiply(a, u.denominator, v.numerator, context),
    ));
}

/// Invert the sign.
pub fn negate(gpa: Allocator, u: Rational) Allocator.Error!Rational {
    const n = try dec.negate(gpa, u.numerator);
    errdefer n.deinit(gpa);
    return .{ .numerator = n, .denominator = try dec.clone(gpa, u.denominator) };
}

/// Swap numerator and denominator.
pub fn inverse(gpa: Allocator, u: Rational) Allocator.Error!Rational {
    return cloneRational(gpa, .{ .numerator = u.denominator, .denominator = u.numerator });
}

/// Divide the numerator by the denominator.
pub fn toDecimal(gpa: Allocator, u: Rational, context: MathContext) dec.Error!Decimal {
    return dec.divide(gpa, u.numerator, u.denominator, context);
}

/// "numerator / denominator", owned by gpa.
pub fn toString(gpa: Allocator, u: Rational) Allocator.Error![]u8 {
    const n = try dec.toString(gpa, u.numerator);
    defer gpa.free(n);
    const d = try dec.toString(gpa, u.denominator);
    defer gpa.free(d);
    return std.mem.concat(gpa, u8, &.{ n, " / ", d });
}

pub const ZERO: Rational = .{ .numerator = dec.ZERO, .denominator = dec.ONE };
pub const ONE: Rational = .{ .numerator = dec.ONE, .denominator = dec.ONE };
