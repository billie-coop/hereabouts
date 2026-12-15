const h = require('@billie-coop/hereabouts');
const { decimal, decimalAdd, decimalToString } = require('@billie-coop/hereabouts/decimal');
const { tzZoneIds } = require('@billie-coop/hereabouts/timezone');
const { convertUnits } = require('@billie-coop/hereabouts/unit-converter');
// The data modules are ES modules: Node 22.12 and later can require them.
const fw = h.createFramework({ data: [require('@billie-coop/hereabouts/data/de').default] });
const de = h.loadLocale(fw, 'de-DE');
console.log(
  JSON.stringify([
    h.formatDecimal(de, '1234.567', { maximumFractionDigits: 2 }),
    decimalToString(decimalAdd(decimal('0.1'), '0.2')),
    h.decimalAdd === decimalAdd,
    h.timeZoneIds() === tzZoneIds(),
    typeof convertUnits,
  ]),
);
