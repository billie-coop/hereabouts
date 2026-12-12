import {
  decimalToString,
  rational,
  rationalAdd,
  rationalDivide,
  rationalMultiply,
  rationalSubtract,
  rationalToDecimal,
  rationalToString,
} from '../../src/decimal';

test('results are reduced to lowest terms', () => {
  expect(rationalToString(rationalAdd('1 / 3', '1 / 6'))).toEqual('1 / 2');
  expect(rationalToString(rationalSubtract('1 / 2', '1 / 6'))).toEqual('1 / 3');
  expect(rationalToString(rationalMultiply('2 / 3', '9 / 4'))).toEqual('3 / 2');
  expect(rationalToString(rationalDivide('2 / 3', '4 / 9'))).toEqual('3 / 2');
  expect(rationalToString(rationalSubtract('1 / 3', '1 / 3'))).toEqual('0 / 1');
  expect(rationalToString(rationalMultiply('1.5 / 2.5', '1'))).toEqual('3 / 5');
  expect(rationalToString(rationalMultiply('-4 / 6', '1'))).toEqual('-2 / 3');
  expect(rationalToString(rationalMultiply('1e30 / 2e29', '1'))).toEqual('5 / 1');
  expect(rationalToString(rationalMultiply('0.028316846592', '1'))).toEqual(
    '55306341 / 1953125000',
  );
  expect(rationalToString(rationalMultiply('1e12', '1 / 512'))).toEqual('1953125000 / 1');
  // Parsing alone doesn't reduce.
  expect(rationalToString(rational('9 / 18'))).toEqual('9 / 18');
});

test('long harmonic sums are exact', () => {
  // H(n) = 1 + 1/2 + ... + 1/n, checked against BigInt.
  const gcd = (a: bigint, b: bigint): bigint => (b === BigInt(0) ? a : gcd(b, a % b));
  for (const n of [30, 60]) {
    let r = rational(1);
    let num = BigInt(1);
    let den = BigInt(1);
    for (let k = 2; k <= n; k++) {
      r = rationalAdd(r, `1 / ${k}`);
      num = num * BigInt(k) + den;
      den = den * BigInt(k);
      const g = gcd(num, den);
      num /= g;
      den /= g;
    }
    expect(rationalToString(r)).toEqual(`${num} / ${den}`);
  }
  // H(30) to 40 digits.
  let h = rational(1);
  for (let k = 2; k <= 30; k++) {
    h = rationalAdd(h, `1 / ${k}`);
  }
  expect(decimalToString(rationalToDecimal(h, { precision: 40 }))).toEqual(
    '3.994987130920391070501773664124377312675',
  );
});
