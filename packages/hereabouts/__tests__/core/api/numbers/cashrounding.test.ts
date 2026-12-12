import { formatCurrency, getCurrencyFractions } from '../../../../src/core';
import type { CurrencyType } from '../../../../src/types';
import { numbersApi } from '../../_helpers';

test('cash rounding DKK', () => {
  const api = numbersApi('en');
  let s: string;

  s = formatCurrency(api, '12345.67', 'DKK');
  expect(s).toEqual('DKK 12,345.67');

  s = formatCurrency(api, '12345.67', 'DKK', { cash: true });
  expect(s).toEqual('DKK 12,345.50');

  s = formatCurrency(api, '12345.76', 'DKK', { cash: true });
  expect(s).toEqual('DKK 12,346.00');

  s = formatCurrency(api, '12345.99', 'DKK', { cash: true });
  expect(s).toEqual('DKK 12,346.00');

  s = formatCurrency(api, '12345.67', 'DKK', { cash: true, round: 'down' });
  expect(s).toEqual('DKK 12,345.50');

  s = formatCurrency(api, '12345.76', 'DKK', { cash: true, round: 'down' });
  expect(s).toEqual('DKK 12,345.50');

  s = formatCurrency(api, '12345.99', 'DKK', { cash: true, round: 'down' });
  expect(s).toEqual('DKK 12,345.50');
});

test('cash rounding CAD', () => {
  const api = numbersApi('en');
  let s: string;

  s = formatCurrency(api, '12345.67', 'CAD');
  expect(s).toEqual('CA$12,345.67');

  s = formatCurrency(api, '12345.67', 'CAD', { cash: true });
  expect(s).toEqual('CA$12,345.65');

  s = formatCurrency(api, '12345.76', 'CAD', { cash: true });
  expect(s).toEqual('CA$12,345.75');

  s = formatCurrency(api, '12345.99', 'CAD', { cash: true });
  expect(s).toEqual('CA$12,346.00');

  s = formatCurrency(api, '12345.67', 'CAD', { cash: true, round: 'down' });
  expect(s).toEqual('CA$12,345.65');

  s = formatCurrency(api, '12345.76', 'CAD', { cash: true, round: 'down' });
  expect(s).toEqual('CA$12,345.75');

  s = formatCurrency(api, '12345.99', 'CAD', { cash: true, round: 'down' });
  expect(s).toEqual('CA$12,345.95');
});

test('cash digits without a cash increment', () => {
  const api = numbersApi('en');
  // CLDR's currencies whose cash amounts have fewer digits than their accounting amounts,
  // with no rounding increment: cashDigits alone applies.
  const noCents: CurrencyType[] = [
    'AMD',
    'CRC',
    'CZK',
    'GYD',
    'MNT',
    'MUR',
    'NOK',
    'PKR',
    'RSD',
    'SEK',
    'TWD',
    'TZS',
    'UZS',
  ];
  for (const code of noCents) {
    const fractions = getCurrencyFractions(code);
    expect([code, fractions.digits, fractions.cashDigits, fractions.cashRounding]).toEqual([
      code,
      2,
      0,
      0,
    ]);
    const s = formatCurrency(api, '1234.56', code, { cash: true, style: 'code' });
    expect([code, s]).toEqual([code, `1,235 ${code}`]);
    // Half-even, and the accounting format keeps its digits.
    expect(formatCurrency(api, '1234.50', code, { cash: true, style: 'code' })).toEqual(
      `1,234 ${code}`,
    );
    expect(formatCurrency(api, '1234.56', code, { style: 'code' })).toEqual(`1,234.56 ${code}`);
  }
  expect(formatCurrency(api, '1234.56', 'SEK', { cash: true })).toEqual('SEK\u00a01,235');
  expect(formatCurrency(api, '1234.56', 'SEK', { cash: true, round: 'down' })).toEqual(
    'SEK\u00a01,234',
  );
  // Currencies with an increment are unchanged.
  expect(formatCurrency(api, '1.23', 'CHF', { cash: true, style: 'code' })).toEqual('1.25 CHF');
  expect(formatCurrency(api, '1234.56', 'USD', { cash: true, style: 'code' })).toEqual(
    '1,234.56 USD',
  );
});
