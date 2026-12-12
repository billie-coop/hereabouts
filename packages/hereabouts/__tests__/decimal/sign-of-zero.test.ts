import {
  type DecimalArg,
  decimal,
  decimalAdd,
  decimalDivide,
  decimalMultiply,
  decimalSubtract,
  decimalToString,
} from '../../src/decimal';

// The sign of a zero result follows IEEE 754 and the General Decimal Arithmetic spec (Python's
// decimal module): an exact zero sum of operands with opposite signs is +0, -0 + -0 is -0, and
// multiplication and division take the exclusive or of the signs.
const s = (d: DecimalArg) => decimalToString(decimal(d));
const add = (a: string, b: string) => s(decimalAdd(a, b));
const sub = (a: string, b: string) => s(decimalSubtract(a, b));

test('sums', () => {
  expect(add('-1', '1')).toEqual('0');
  expect(add('1', '-1')).toEqual('0');
  expect(add('1.5', '-1.50')).toEqual('0.00');
  expect(add('-12345678901234567890', '12345678901234567890')).toEqual('0');
  expect(add('0', '0')).toEqual('0');
  expect(add('-0', '0')).toEqual('0');
  expect(add('0', '-0')).toEqual('0');
  expect(add('-0', '-0')).toEqual('-0');
  expect(add('0', '-1.5')).toEqual('-1.5');
  expect(add('-0', '1')).toEqual('1');
});

test('differences', () => {
  expect(sub('1', '1')).toEqual('0');
  expect(sub('-1', '-1')).toEqual('0');
  expect(sub('0', '0')).toEqual('0');
  expect(sub('-0', '0')).toEqual('-0');
  expect(sub('0', '-0')).toEqual('0');
  expect(sub('-0', '-0')).toEqual('0');
  expect(sub('0', '1.5')).toEqual('-1.5');
  expect(sub('-0', '-1')).toEqual('1');
});

test('products and quotients', () => {
  expect(s(decimalMultiply('-1.5', '0'))).toEqual('-0.0');
  expect(s(decimalMultiply('-1.5', '-0'))).toEqual('0.0');
  expect(s(decimalMultiply('0', '-2'))).toEqual('-0');
  expect(s(decimalDivide('0', '-2'))).toEqual('-0');
  expect(s(decimalDivide('-0', '-2'))).toEqual('0');
  expect(s(decimalDivide('0', '2'))).toEqual('0');
});
