---
hereabouts: minor
---

Messages use ICU's apostrophe rules by default (`double-optional`), as translators already did: `createMessageFormatter`, `messageFormatter(locale)` and `parseMessagePattern` now format `Here's {name}` as `Here's Ann`, where they gave `Heres {name}`. An apostrophe quotes only before a brace (or `#` in a plural), and `''` is one apostrophe. Pass `apostropheMode: 'double-required'` for cldr-engine 1.x's rules. A quoted `'#'` inside a plural now prints `#` instead of the number. The docs no longer claim `l'{item}` works unescaped (ICU prints `l{item}`; write `l''{item}`).
