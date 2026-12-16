//! Locale data that ships with the Zig package, for a framework's loader: English only. It is
//! copied from `packages/hereabouts/locale-json` (`bun run build`, then `bun run zig-packs`), so
//! it matches this version's checksum; other languages come from the npm package's
//! `locale-json/` at the same major.minor.

const std = @import("std");

/// The locale data for `language`, or null when it doesn't ship here.
pub fn get(language: []const u8) ?[]const u8 {
    if (std.mem.eql(u8, language, "en")) return @embedFile("en.json");
    return null;
}

pub const languages = [_][]const u8{"en"};
