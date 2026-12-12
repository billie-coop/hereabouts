import {
  type Decimal,
  decimal,
  decimalAbs,
  decimalCompare,
  decimalDivide,
  decimalMultiply,
  decimalSubtract,
  decimalToString,
} from '../../src/decimal';
import {
  ACCELERATION,
  ANGLE,
  AREA,
  CONSUMPTION,
  convertUnits,
  createUnitConverter,
  DIGITAL,
  DIGITAL_DECIMAL,
  DURATION,
  ELECTRIC,
  ENERGY,
  type FactorDef,
  FORCE,
  FREQUENCY,
  GRAPHICS_PER,
  GRAPHICS_PIXEL,
  ILLUMINANCE,
  LENGTH,
  MASS,
  POWER,
  PRESSURE,
  RADIATION,
  RADIOACTIVITY,
  RATIO,
  SPEED,
  SUBSTANCE,
  TEMPERATURE,
  TORQUE,
  unitConverterAdd,
  unitFactors,
  VOLUME,
  VOLUME_UK,
} from '../../src/unit-converter';

const CATEGORIES: [string, FactorDef[]][] = [
  ['acceleration', ACCELERATION],
  ['angle', ANGLE],
  ['area', AREA],
  ['consumption', CONSUMPTION],
  ['digital', DIGITAL],
  ['digital-decimal', DIGITAL_DECIMAL],
  ['duration', DURATION],
  ['electric', ELECTRIC],
  ['energy', ENERGY],
  ['force', FORCE],
  ['frequency', FREQUENCY],
  ['graphics-per', GRAPHICS_PER],
  ['graphics-pixel', GRAPHICS_PIXEL],
  ['illuminance', ILLUMINANCE],
  ['length', LENGTH],
  ['mass', MASS],
  ['power', POWER],
  ['pressure', PRESSURE],
  ['radiation', RADIATION],
  ['radioactivity', RADIOACTIVITY],
  ['ratio', RATIO],
  ['speed', SPEED],
  ['substance', SUBSTANCE],
  ['temperature', TEMPERATURE],
  ['torque', TORQUE],
  ['volume', VOLUME],
  ['volume-uk', VOLUME_UK],
];

const ctx = { precision: 60 };

// Equal to 50 significant digits: far beyond any rounded factor (cldr-engine's had 7 to 16).
const same = (x: Decimal, y: Decimal): boolean =>
  decimalCompare(decimalAbs(decimalDivide(decimalSubtract(x, y), y, ctx)), '1e-50') < 0;

test('every route between two units gives the same factor', () => {
  const bad: string[] = [];
  for (const [cat, defs] of CATEGORIES) {
    if (cat === 'temperature') {
      continue;
    }
    const c = unitConverterAdd(createUnitConverter(), cat, unitFactors(defs));
    const units = Array.from(new Set(defs.flatMap(([a, , b]) => [a, b])));
    const one = decimal(1);
    const f = new Map<string, Decimal | undefined>();
    for (const a of units) {
      for (const b of units) {
        f.set(`${a} ${b}`, convertUnits(c, cat, one, a, b, ctx));
      }
    }
    for (const a of units) {
      for (const b of units) {
        const direct = f.get(`${a} ${b}`);
        if (!direct || a === b) {
          continue;
        }
        for (const via of units) {
          const x = f.get(`${a} ${via}`);
          const y = f.get(`${via} ${b}`);
          if (x && y && !same(decimalMultiply(x, y, ctx), direct)) {
            bad.push(`${cat}: ${a} -> ${b} directly and through ${via}`);
            break;
          }
        }
      }
    }
  }
  expect(bad).toEqual([]);
});

test('factors from exact definitions', () => {
  const c = createUnitConverter();
  const conv = (cat: string, defs: FactorDef[], n: string, a: string, b: string) =>
    decimalToString(
      convertUnits(unitConverterAdd(c, cat, unitFactors(defs)), cat, decimal(n), a, b)!,
    );
  // 1 in = 2.54 cm, 1 ft = 0.3048 m, 1 lb = 0.45359237 kg, g = 9.80665 m/s^2,
  // mercury 13595.1 kg/m^3 (CLDR's unitConstants).
  expect(conv('volume', VOLUME, '1', 'cubic-inch', 'cubic-centimeter')).toEqual('16.387064');
  expect(conv('volume', VOLUME, '1', 'cubic-foot', 'cubic-meter')).toEqual('0.028316846592');
  expect(conv('volume', VOLUME, '1', 'cubic-meter', 'cubic-centimeter')).toEqual('1000000');
  expect(conv('volume-uk', VOLUME_UK, '1', 'cubic-meter', 'cubic-centimeter')).toEqual('1000000');
  expect(conv('mass', MASS, '1', 'ounce-troy', 'gram')).toEqual('31.1034768');
  expect(conv('torque', TORQUE, '1', 'pound-force-foot', 'newton-meter')).toEqual(
    '1.3558179483314004',
  );
  expect(conv('pressure', PRESSURE, '1', 'inch-ofhg', 'hectopascal')).toEqual('33.86388640341');
  expect(conv('pressure', PRESSURE, '1', 'millimeter-ofhg', 'pascal')).toEqual('133.322387415');
});
