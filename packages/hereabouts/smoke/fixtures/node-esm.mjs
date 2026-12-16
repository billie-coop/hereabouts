import {
  createFramework,
  formatDecimal,
  loadLocale,
  decimalAdd as rootAdd,
} from '@billie-coop/hereabouts';
import deData from '@billie-coop/hereabouts/data/de';
import { decimal, decimalAdd, decimalToString } from '@billie-coop/hereabouts/decimal';
import { tzZoneIds } from '@billie-coop/hereabouts/timezone';

const de = loadLocale(createFramework({ data: [deData] }), 'de-DE');
console.log(
  JSON.stringify([
    formatDecimal(de, '1234.567', { maximumFractionDigits: 2 }),
    decimalToString(decimalAdd(decimal('0.1'), '0.2')),
    rootAdd === decimalAdd,
    tzZoneIds().length > 300,
  ]),
);
