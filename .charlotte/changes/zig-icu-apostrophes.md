---
hereabouts-zig: minor
---

Message formatters use ICU's apostrophe rules by default (`double_optional`), as translators already did: `Here's {name}` formats as `Here's Ann`. Pass `.apostrophe_mode = .double_required` for cldr-engine 1.x's rules. A quoted `'#'` inside a plural now prints `#`.
