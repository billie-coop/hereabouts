---
hereabouts: minor
---

Breaking: locale data is now imported like code, split by language, region and section, instead of loaded from resource packs. Import a language's core data from @billie-coop/hereabouts/data/<language> and pass it to createFramework({ data }) or cldrFramework({ data }); import regions (data/<language>/regions/<region>) and sections (currency-names, region-names, language-names, units-<category>, date-fields, time-zone-names, ...) as needed, or data/<language>/all for everything. A bundler includes only what you import, and a missing section throws an error that names its import. addLocaleData (and the convenience object's add) adds data later, for example after a dynamic import(). Removed: packs/, the loader, asyncLoader, loadLocaleAsync, getAsync, the config, skipChecksum, packCacheSize and patternCacheSize options, loadPack, packGet and the Pack types; bundles no longer carry spellout data. The per-language JSON the Zig package reads ships in locale-json/.
