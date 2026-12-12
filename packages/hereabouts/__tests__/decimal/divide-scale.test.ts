import { decimalDivide, decimalToString, type MathContext } from '../../src/decimal';

const div = (u: string, v: string, c?: MathContext) => decimalToString(decimalDivide(u, v, c));

test('a scale keeps every digit of a dividend with a positive exponent', () => {
  expect(div('1e12', '512', { scale: 0 })).toEqual('1953125000');
  expect(div('1e6', '64', { scale: 0 })).toEqual('15625');
  expect(div('1e6', '64', { scale: 2 })).toEqual('15625.00');
  expect(div('1e6', '3', { scale: 1 })).toEqual('333333.3');
  expect(div('2e6', '3', { scale: 0 })).toEqual('666667');
  expect(div('1e30', '7', { scale: 3 })).toEqual('142857142857142857142857142857.143');
  expect(div('-1e12', '512', { scale: 0 })).toEqual('-1953125000');
  // Half-even at the scale, with digits past it.
  expect(div('125e3', '1000', { scale: 0 })).toEqual('125');
  expect(div('1e3', '16', { scale: 1, round: 'half-even' })).toEqual('62.5');
  expect(div('1e3', '16', { scale: 0, round: 'half-even' })).toEqual('62');
  expect(div('1e3', '16', { scale: 0, round: 'half-up' })).toEqual('63');
  // A divisor with a positive exponent.
  expect(div('1e12', '5e2', { scale: 0 })).toEqual('2000000000');
  expect(div('123456789', '1e3', { scale: 2 })).toEqual('123456.79');
  // Unchanged without a scale.
  expect(div('1e12', '512')).toEqual('1953125000');
  expect(div('1e12', '512', { precision: 20 })).toEqual('1953125000');
});
