//! Time zone information of calendar dates: metazones and CLDR stable ids (`timezone.ts`).

const std = @import("std");
const tz = @import("../../../timezone/timezone.zig");
const instructions = @import("../../schema/instructions.zig");
const schema = @import("../../schema/autogen.schema.zig");
const zonedata = @import("autogen.zonedata.zig");
const zonealiases = @import("autogen.aliases.zig");
const types = @import("types.zig");
const util = @import("util.zig");

const DateZoneInfo = types.DateZoneInfo;

/// The CLDR stable zone ids of the schema (`TimeZoneStableIdIndex`, the `timezone-id` index).
const stable_index = &schema.indices.@"timezone-id";

/// The id, if it is one of the CLDR stable zone ids (static copy).
fn stableKey(zoneid: []const u8) ?[]const u8 {
    const i = instructions.keyIndexGet(stable_index, zoneid) orelse return null;
    return stable_index.keys[i];
}

/// Time zone info of a zone at a UTC instant (milliseconds). An unknown zone is UTC.
pub fn zoneInfoFromUTC(db: *const tz.Database, zoneid: []const u8, utc: f64) DateZoneInfo {
    const info = db.fromUTC(zoneid, util.toInstant(utc)) orelse tz.utcZone();

    // For the purposes of CLDR stable timezone ids, check if the passed-in id is an alias to a
    // current/valid tzdb id. Use the passed-in id as the stable id if it is one, otherwise look
    // up the corrected id in the stable map.
    const stableid = stableKey(zoneid) orelse getStableId(info.zoneid);

    // Use the corrected zone id to look up the metazone.
    const metazoneid = getMetazone(info.zoneid, utc) orelse "";
    return .{
        .zoneid = info.zoneid,
        .stableid = stableid,
        .abbr = info.abbr,
        .dst = info.dst,
        .offset = info.offset,
        .metazoneid = metazoneid,
    };
}

/// The UTC epoch of a wall clock time (milliseconds as if the zone were UTC) in a zone, or null
/// if the zone is unknown (`tzFromWall`, keeping a fractional or huge wall time as it is).
pub fn utcFromWall(db: *const tz.Database, zoneid: []const u8, wall: f64) ?f64 {
    const instant = util.toInstant(wall);
    const r = db.fromWall(zoneid, instant) orelse return null;
    // In a spring gap, the resolved UTC instant uses the pre-transition offset while
    // the returned info describes the post-transition zone. Preserve that resolution,
    // and keep the caller's fractional or huge wall value.
    const adjustment: f64 = @floatFromInt(r.utc - instant);
    return wall + adjustment;
}

/// Whether the zone's names at a UTC instant (milliseconds) are its daylight names. CLDR gives
/// the standard and daylight offsets of some metazone ranges (TR35 Dates, Metazone Information),
/// for zones such as America/Vancouver that keep their daylight offset all year from
/// 2026-11-01, which tzdb marks isdst=0. Elsewhere, and at an offset that is neither of them, it
/// is tzdb's isdst (`zoneNamesAreDaylight`).
pub fn zoneNamesAreDaylight(info: *const DateZoneInfo, utc: f64) bool {
    if (byZone(u16, zonedata.zone_metazone, info.zoneid)) |i| {
        const rec = zonedata.metazones[i];
        const j = rangeIndex(rec, utc);
        for (rec.std_dst) |o| {
            if (o.range != j) continue;
            const minutes = @divTrunc(info.offset, 60000);
            if (@rem(info.offset, 60000) == 0) {
                if (minutes == o.dst) return true;
                if (minutes == o.std) return false;
            }
        }
    }
    return info.dst == 1;
}

/// The zone's current metazone, if it has one.
pub fn currentMetazone(id: []const u8) ?[]const u8 {
    return getMetazone(id, 9007199254740991);
}

/// Map a time zone id to a CLDR stable time zone id, or "" if it is not a known zone. Lighter
/// than `zoneInfoFromUTC`.
pub fn getStableTimeZoneId(db: *const tz.Database, zoneid: []const u8) []const u8 {
    // Already a CLDR stable timezone id?
    if (stableKey(zoneid)) |k| return k;
    // Resolve the string to a real tzdb zone id, and map that to a CLDR stable id.
    const realid = db.resolveId(zoneid) orelse return "";
    return getStableId(realid);
}

/// The id that replaces a zone alias, or the id itself.
pub fn substituteZoneAlias(id: []const u8) []const u8 {
    return zonealiases.aliases.get(id) orelse id;
}

/// Value for a zone id, falling back to the bundled canonical id if it is a bundled alias.
/// Replacement tz data may make a bundled alias canonical (e.g. Asia/Calcutta instead of
/// Asia/Kolkata); with the bundled data the fallback is never taken.
fn byZone(comptime T: type, map: anytype, zoneid: []const u8) ?T {
    if (map.get(zoneid)) |v| return v;
    const canonical = zonedata.tz_aliases.get(zoneid) orelse return null;
    return map.get(canonical);
}

/// Index of the record's range that applies at a UTC instant (milliseconds).
fn rangeIndex(rec: zonedata.MetazoneRecord, utc: f64) usize {
    var j = rec.untils.len - 1;
    while (j > 0) : (j -= 1) {
        if (@as(f64, @floatFromInt(rec.untils[j])) <= utc) return j;
    }
    // Hit the end: the initial range.
    return 0;
}

fn getMetazone(zoneid: []const u8, utc: f64) ?[]const u8 {
    const i = byZone(u16, zonedata.zone_metazone, zoneid) orelse return null;
    const rec = zonedata.metazones[i];
    return zonedata.metazoneids[rec.offsets[rangeIndex(rec, utc)]];
}

fn getStableId(zoneid: []const u8) []const u8 {
    return byZone([]const u8, zonedata.stable_ids, zoneid) orelse zoneid;
}

test "zone info" {
    const utc: f64 = 1554263155000;
    var info = zoneInfoFromUTC(tz.defaultDatabase, "America/New_York", utc);
    try std.testing.expectEqualStrings("EDT", info.abbr);
    try std.testing.expectEqualStrings("America_Eastern", info.metazoneid);
    try std.testing.expectEqual(@as(i64, -14400000), info.offset);
    info = zoneInfoFromUTC(tz.defaultDatabase, "Etc/GMT+1", utc);
    try std.testing.expectEqualStrings("", info.metazoneid);
    info = zoneInfoFromUTC(tz.defaultDatabase, "MissingZone", utc);
    try std.testing.expectEqualStrings("GMT", info.metazoneid);
    try std.testing.expectEqualStrings("Africa/Bamako", getStableTimeZoneId(tz.defaultDatabase, "Africa/Bamako"));
    try std.testing.expectEqualStrings("Asia/Shanghai", getStableTimeZoneId(tz.defaultDatabase, "Asia/Harbin"));
    try std.testing.expectEqualStrings("", getStableTimeZoneId(tz.defaultDatabase, "Foo/Bar"));
}

test "zone names on permanent daylight time" {
    // 2026-12-15 12:00 UTC: Vancouver keeps -07:00 all year from 2026-11-01, which tzdb marks
    // isdst=0 and CLDR calls daylight time.
    const utc: f64 = 1797336000000;
    var info = zoneInfoFromUTC(tz.defaultDatabase, "America/Vancouver", utc);
    try std.testing.expectEqual(@as(i64, -25200000), info.offset);
    try std.testing.expectEqual(@as(u8, 0), info.dst);
    try std.testing.expect(zoneNamesAreDaylight(&info, utc));
    // Dublin's winter time is standard, its summer time daylight, whatever tzdb's isdst says.
    info = zoneInfoFromUTC(tz.defaultDatabase, "Europe/Dublin", utc);
    try std.testing.expect(!zoneNamesAreDaylight(&info, utc));
    info = zoneInfoFromUTC(tz.defaultDatabase, "Europe/Dublin", 1784116800000);
    try std.testing.expect(zoneNamesAreDaylight(&info, 1784116800000));
    // Zones without CLDR offsets keep tzdb's isdst.
    info = zoneInfoFromUTC(tz.defaultDatabase, "America/New_York", 1784116800000);
    try std.testing.expect(zoneNamesAreDaylight(&info, 1784116800000));
    info = zoneInfoFromUTC(tz.defaultDatabase, "America/New_York", utc);
    try std.testing.expect(!zoneNamesAreDaylight(&info, utc));
}
