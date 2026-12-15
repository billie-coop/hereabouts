//! A language's locale data (the JSON `cldr-compiler data --json` writes, one file per
//! language): all of its scripts and regions. The TypeScript loads the same data from the
//! `data/` modules (`resource/data.ts`).

const std = @import("std");
const Allocator = std.mem.Allocator;
const lt = @import("../../language_tag/language_tag.zig");
const locale = @import("../../locale/locale.zig");
const bundle_mod = @import("bundle.zig");
const Bundle = bundle_mod.Bundle;
const ExceptionIndex = bundle_mod.ExceptionIndex;
const LanguageTag = lt.LanguageTag;

pub const Error = error{InvalidPack} || Allocator.Error;

/// One script of a language: the default region's strings, and for each other region the
/// strings it changes, its CLDR parents' changes merged in. Built at load, immutable after.
pub const PackScript = struct {
    strings: []const []const u8,
    /// Every region's changed strings, indexed by the regions' exception indexes.
    exceptions: []const []const u8,
    /// Exception index per region other than the default.
    regions: std.StringArrayHashMapUnmanaged(*ExceptionIndex),
    default_region: []const u8,
};

/// A language's locale data, built by `loadPack` from its JSON. Owns all its memory; bundles
/// borrow its string tables, so it must outlive them.
pub const Pack = struct {
    gpa: Allocator,
    arena: std.heap.ArenaAllocator,
    version: []const u8,
    cldr_version: []const u8,
    checksum: []const u8,
    language: []const u8,
    default_tag: LanguageTag,
    scripts: std.StringArrayHashMapUnmanaged(PackScript),

    /// Free the pack and everything in it.
    pub fn deinit(self: *Pack) void {
        const gpa = self.gpa;
        self.arena.deinit();
        gpa.destroy(self);
    }

    /// The bundle for a language tag (TypeScript `dataGet`). The returned bundle borrows this
    /// immutable pack.
    pub fn get(self: *Pack, gpa: Allocator, tag: LanguageTag) Error!Bundle {
        return packGet(gpa, self, tag);
    }
};

const RawRegion = struct {
    /// CLDR parent region ('150' for AT), or '' when the parent is the default region.
    parent: []const u8 = "",
    offsets: []const u32 = &.{},
    values: []const []const u8 = &.{},
};

const RawScript = struct {
    defaultRegion: []const u8,
    strings: []const []const u8,
    regions: std.json.ArrayHashMap(RawRegion) = .{},
};

const RawPack = struct {
    version: ?[]const u8 = null,
    cldr: []const u8 = "",
    checksum: []const u8 = "",
    language: []const u8 = "",
    defaultTag: []const u8 = "",
    scripts: std.json.ArrayHashMap(RawScript) = .{},
};

/// Parse a language's locale data from its JSON text. The text is copied; the caller keeps
/// ownership of `data`. Free the result with `pack.deinit()`.
pub fn loadPack(gpa: Allocator, data: []const u8) Error!*Pack {
    const pack = try gpa.create(Pack);
    errdefer gpa.destroy(pack);
    pack.* = .{
        .gpa = gpa,
        .arena = .init(gpa),
        .version = "",
        .cldr_version = "",
        .checksum = "",
        .language = "",
        .default_tag = .{},
        .scripts = .empty,
    };
    errdefer pack.arena.deinit();
    const a = pack.arena.allocator();

    const raw = std.json.parseFromSliceLeaky(RawPack, a, data, .{
        .ignore_unknown_fields = true,
        .allocate = .alloc_always,
    }) catch |e| return if (e == error.OutOfMemory) error.OutOfMemory else error.InvalidPack;
    const version = raw.version orelse return error.InvalidPack;

    pack.version = version;
    pack.cldr_version = raw.cldr;
    pack.checksum = raw.checksum;
    pack.language = raw.language;
    pack.default_tag = try locale.resolveLanguageTag(a, .{ .id = raw.defaultTag });

    var it = raw.scripts.map.iterator();
    while (it.next()) |e| {
        try pack.scripts.put(a, e.key_ptr.*, try loadScript(a, e.value_ptr.*));
    }
    return pack;
}

fn loadScript(a: Allocator, raw: RawScript) Error!PackScript {
    var exceptions: std.ArrayList([]const u8) = .empty;
    var regions: std.StringArrayHashMapUnmanaged(*ExceptionIndex) = .empty;
    const raw_regions = raw.regions.map;
    for (raw_regions.keys()) |region| {
        // The region's chain of parents, applied root first so the region's own changes win.
        var chain: std.ArrayList(*const RawRegion) = .empty;
        var r: []const u8 = region;
        while (r.len > 0) {
            const node = raw_regions.getPtr(r) orelse return error.InvalidPack;
            if (chain.items.len > raw_regions.count()) return error.InvalidPack;
            try chain.append(a, node);
            r = node.parent;
        }
        const index = try a.create(ExceptionIndex);
        index.* = .empty;
        var i = chain.items.len;
        while (i > 0) {
            i -= 1;
            const node = chain.items[i];
            if (node.offsets.len != node.values.len) return error.InvalidPack;
            for (node.offsets, node.values) |offset, value| {
                try index.put(a, offset, @intCast(exceptions.items.len));
                try exceptions.append(a, value);
            }
        }
        try regions.put(a, region, index);
    }
    return .{
        .strings = raw.strings,
        .exceptions = exceptions.items,
        .regions = regions,
        .default_region = raw.defaultRegion,
    };
}

fn packScriptGet(gpa: Allocator, script: *PackScript, tag_in: LanguageTag) Allocator.Error!Bundle {
    var tag = tag_in;
    var tmp: ?LanguageTag = null;
    defer if (tmp) |t| t.deinit(gpa);
    const region = tag.tagRegion();
    const index = script.regions.get(region);
    if (index == null and !std.mem.eql(u8, region, script.default_region)) {
        // A region without data: the script's default region.
        tmp = try lt.LanguageTag.init(gpa, .{
            .language = tag.tagLanguage(),
            .script = tag.tagScript(),
            .region = script.default_region,
            .variant = tag.tagVariant(),
            .extensions = tag.extensions,
            .private_use = tag.private_use,
        });
        tag = tmp.?;
    }
    return bundle_mod.stringBundle(gpa, tag, script.strings, script.exceptions, index);
}

/// Get the bundle for a language tag from the pack. Falls back to the language's default locale
/// when the tag's script is not present, and to the script's default region when the tag's
/// region is not. The bundle borrows the pack's tables; free it with `bundle.deinit(gpa)`.
/// (TypeScript `dataGet`.) This lookup does not mutate the pack.
pub fn packGet(gpa: Allocator, pack: *Pack, tag_in: LanguageTag) Error!Bundle {
    var tag = tag_in;
    var resolved: ?LanguageTag = null;
    defer if (resolved) |t| t.deinit(gpa);
    var swapped: ?LanguageTag = null;
    defer if (swapped) |t| t.deinit(gpa);

    // We need the script and region to find the correct string layer. Caller should
    // ideally supply a resolved language tag to avoid the overhead of this call.
    if (!tag.hasLanguage() or !tag.hasScript() or !tag.hasRegion()) {
        resolved = try locale.resolveLanguageTag(gpa, .{ .tag = tag });
        tag = resolved.?;
    }

    // Strings for a language are organized by script.
    var script = pack.scripts.getPtr(tag.tagScript());
    if (script == null) {
        // Swap in the default script
        const d = pack.default_tag;
        swapped = try lt.LanguageTag.init(gpa, .{
            .language = d.tagLanguage(),
            .script = d.tagScript(),
            .region = d.tagRegion(),
            .variant = d.tagVariant(),
            .extensions = tag.extensions,
            .private_use = tag.private_use,
        });
        tag = swapped.?;
        script = pack.scripts.getPtr(tag.tagScript());
    }
    const s = script orelse return error.InvalidPack;
    return packScriptGet(gpa, s, tag);
}
