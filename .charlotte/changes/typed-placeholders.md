---
hereabouts: minor
---

Typed message placeholders skip quoted text ('{braces}' is no longer a required argument), and arguments are typed by their use instead of any: plural, selectordinal and number arguments take a number or a Decimal, select and plain placeholders a string, number, boolean or Decimal. MessageArgTypes gives a pattern's argument types. A caller that passed a string count, or an object to a plain placeholder, now gets a compile error.
