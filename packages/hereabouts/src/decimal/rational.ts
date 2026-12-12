import {
  type Decimal,
  type DecimalArg,
  DecimalConstants,
  decimal,
  decimalAdd,
  decimalCompare,
  decimalDivide,
  decimalIsFinite,
  decimalIsZero,
  decimalMod,
  decimalMovePoint,
  decimalMultiply,
  decimalNegate,
  decimalScale,
  decimalSetScale,
  decimalSubtract,
  decimalToString,
  isDecimal,
} from './decimal';
import type { MathContext } from './types';

/**
 * Arbitrary precision rational value: plain, immutable data. Use the `rational*` functions to
 * operate on it.
 *
 * @public
 */
export interface Rational {
  readonly numerator: Decimal;
  readonly denominator: Decimal;
}

/**
 * Valid argument for constructing a Rational value.
 *
 * @public
 */
export type RationalArg = Rational | Decimal | number | string;

/**
 * Default Rational parser, to identify named constants.
 */
const fromString = (s: string): Decimal => {
  switch (s.toLowerCase()) {
    case 'e':
      return DecimalConstants.E;
    case 'pi':
      return DecimalConstants.PI;
    default:
      return decimal(s);
  }
};

const coerce = (n: DecimalArg): Decimal => (typeof n === 'string' ? fromString(n) : decimal(n));

const make = (numerator: Decimal, denominator: Decimal): Rational => ({ numerator, denominator });

/**
 * The rational in lowest terms: both parts scaled to integers, then divided by their greatest
 * common divisor (`9 / 18` → `1 / 2`, `1.5 / 2.5` → `3 / 5`). Infinite, NaN and zero
 * denominators are left as they are; a zero numerator gives `0 / 1`.
 */
const reduce = (n: Decimal, d: Decimal): Rational => {
  if (!decimalIsFinite(n) || !decimalIsFinite(d) || decimalIsZero(d)) {
    return make(n, d);
  }
  if (decimalIsZero(n)) {
    return make(DecimalConstants.ZERO, DecimalConstants.ONE);
  }
  const k = Math.max(decimalScale(n), decimalScale(d), 0);
  // Integers with exponent 0 (1e12 as 1000000000000), so the exact divisions below don't
  // meet decimalDivide's handling of positive exponents.
  const x = decimalSetScale(decimalMovePoint(n, k), 0);
  const y = decimalSetScale(decimalMovePoint(d, k), 0);
  let a = x;
  let b = y;
  while (!decimalIsZero(b)) {
    const r = decimalMod(a, b);
    a = b;
    b = r;
  }
  const g = decimalCompare(a, DecimalConstants.ZERO) < 0 ? decimalNegate(a) : a;
  const exact = { scale: 0 };
  return make(decimalDivide(x, g, exact), decimalDivide(y, g, exact));
};

/**
 * Returns true if the argument is a Rational value.
 *
 * @public
 */
export const isRational = (x: any): x is Rational =>
  x !== null && typeof x === 'object' && isDecimal(x.numerator) && isDecimal(x.denominator);

/**
 * Construct a rational. A single string argument is parsed as "numerator / denominator"
 * (either side may be 'e' or 'pi').
 *
 * @public
 */
export const rational = (numerator: DecimalArg, denominator?: DecimalArg): Rational => {
  if (typeof numerator === 'string' && denominator === undefined) {
    const i = numerator.indexOf('/');
    return i === -1
      ? make(fromString(numerator), DecimalConstants.ONE)
      : make(
          fromString(numerator.substring(0, i).trim()),
          fromString(numerator.substring(i + 1).trim()),
        );
  }
  return make(
    coerce(numerator),
    coerce(denominator === undefined ? DecimalConstants.ONE : denominator),
  );
};

/**
 * Converts a valid argument into a Rational value.
 *
 * @public
 */
export const coerceRational = (n: RationalArg): Rational => {
  if (typeof n === 'number') {
    return rational(n, DecimalConstants.ONE);
  } else if (typeof n === 'string') {
    return rational(n);
  } else if (isRational(n)) {
    return n;
  }
  return rational(n, DecimalConstants.ONE);
};

/**
 * Compare u to v, returning -1, 0 or 1.
 *
 * @public
 */
export const rationalCompare = (
  un: RationalArg,
  vn: RationalArg,
  context?: MathContext,
): number => {
  const u = coerceRational(un);
  const v = coerceRational(vn);
  const a = decimalMultiply(u.numerator, v.denominator, context);
  const b = decimalMultiply(v.numerator, u.denominator, context);
  return decimalCompare(a, b);
};

/**
 * Add u and v.
 *
 * @public
 */
export const rationalAdd = (un: RationalArg, vn: RationalArg, context?: MathContext): Rational => {
  const u = coerceRational(un);
  const n = coerceRational(vn);
  return reduce(
    decimalAdd(
      decimalMultiply(u.numerator, n.denominator, context),
      decimalMultiply(n.numerator, u.denominator, context),
    ),
    decimalMultiply(u.denominator, n.denominator, context),
  );
};

/**
 * Subtract v from u.
 *
 * @public
 */
export const rationalSubtract = (
  un: RationalArg,
  vn: RationalArg,
  context?: MathContext,
): Rational => {
  const u = coerceRational(un);
  const n = coerceRational(vn);
  return reduce(
    decimalSubtract(
      decimalMultiply(u.numerator, n.denominator, context),
      decimalMultiply(n.numerator, u.denominator, context),
    ),
    decimalMultiply(u.denominator, n.denominator, context),
  );
};

/**
 * Invert the sign.
 *
 * @public
 */
export const rationalNegate = (un: RationalArg): Rational => {
  const u = coerceRational(un);
  return rational(decimalNegate(u.numerator), u.denominator);
};

/**
 * Divide u by v.
 *
 * @public
 */
export const rationalDivide = (
  un: RationalArg,
  vn: RationalArg,
  context?: MathContext,
): Rational => {
  const u = coerceRational(un);
  const n = coerceRational(vn);
  return reduce(
    decimalMultiply(u.numerator, n.denominator, context),
    decimalMultiply(u.denominator, n.numerator, context),
  );
};

/**
 * Multiply u by v.
 *
 * @public
 */
export const rationalMultiply = (
  un: RationalArg,
  vn: RationalArg,
  context?: MathContext,
): Rational => {
  const u = coerceRational(un);
  const n = coerceRational(vn);
  return reduce(
    decimalMultiply(u.numerator, n.numerator, context),
    decimalMultiply(u.denominator, n.denominator, context),
  );
};

/**
 * Swap numerator and denominator.
 *
 * @public
 */
export const rationalInverse = (un: RationalArg): Rational => {
  const u = coerceRational(un);
  return rational(u.denominator, u.numerator);
};

/**
 * Divide the numerator by the denominator.
 *
 * @public
 */
export const rationalToDecimal = (un: RationalArg, context?: MathContext): Decimal => {
  const u = coerceRational(un);
  return decimalDivide(u.numerator, u.denominator, context);
};

/**
 * Format as "numerator / denominator".
 *
 * @public
 */
export const rationalToString = (un: RationalArg): string => {
  const u = coerceRational(un);
  return `${decimalToString(u.numerator)} / ${decimalToString(u.denominator)}`;
};

/**
 * Common Rational values as constants.
 *
 * @public
 */
export const RationalConstants = {
  ZERO: /*#__PURE__*/ rational(0, 1),
  ONE: /*#__PURE__*/ rational(1, 1),
};
