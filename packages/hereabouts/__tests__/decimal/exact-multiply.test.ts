import {
  decimalMultiply,
  decimalToString,
  rational,
  rationalAdd,
  rationalMultiply,
  rationalToString,
} from '../../src/decimal';

const A = '1234567890123456789';
const B = '9876543210987654321';
const AB = '12193263113702179522374638011112635269';

test('multiplication is exact without a context', () => {
  expect(decimalToString(decimalMultiply(A, B))).toEqual(AB);
  expect(decimalToString(decimalMultiply(`-${A}`, `0.${B}`))).toEqual(
    '-1219326311370217952.2374638011112635269',
  );
  const long = '7'.repeat(60);
  expect(decimalToString(decimalMultiply(long, long))).toEqual(
    (BigInt(long) * BigInt(long)).toString(),
  );
});

test('a context still rounds', () => {
  expect(decimalToString(decimalMultiply(A, B, { precision: 28 }))).toEqual(
    '12193263113702179522374638010000000000',
  );
  expect(decimalToString(decimalMultiply(A, B, { precision: 5 }))).toEqual(
    '12193000000000000000000000000000000000',
  );
  expect(decimalToString(decimalMultiply('1.25', '1.5', { scale: 1 }))).toEqual('1.9');
  // Rounding mode alone sets no precision, so the product stays exact.
  expect(decimalToString(decimalMultiply(A, B, { round: 'down' }))).toEqual(AB);
});

test('rationals are exact without a context', () => {
  const r = rationalMultiply(rational(A), rational(B));
  expect(rationalToString(r)).toEqual(`${AB} / 1`);
  // 1/A + 1/B = (A + B) / AB, in lowest terms.
  const s = rationalAdd(rational(`1 / ${A}`), rational(`1 / ${B}`));
  const gcd = (a: bigint, b: bigint): bigint => (b === BigInt(0) ? a : gcd(b, a % b));
  const num = BigInt(A) + BigInt(B);
  const den = BigInt(A) * BigInt(B);
  const g = gcd(num, den);
  expect(rationalToString(s)).toEqual(`${num / g} / ${den / g}`);
});
