import { normalizeDecimal } from './decimal';

export function currencySymbol(currency?: string) {
  if (currency === 'CNY') return '¥';
  if (currency === 'TWD') return 'NT$';
  return undefined;
}

export function moneyPrefix(currency: string | undefined, negative: boolean) {
  const symbol = currencySymbol(currency) ?? currency;
  return [negative ? '−' : '', symbol].filter(Boolean).join(' ');
}

export function moneyParts(
  value?: string | number | null,
  currency?: string,
  decimals?: 2 | 6,
) {
  const text = String(value ?? '').trim();
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(text)) return { prefix: '', amount: '—' };
  const normalized = normalizeDecimal(text);
  const [whole, fraction = ''] = normalized.replace(/^-/, '').split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const digits = decimals
    ? fraction.padEnd(decimals, '0').slice(0, decimals)
    : fraction.padEnd(2, '0');
  const negative =
    normalized.startsWith('-') && (whole !== '0' || /[1-9]/.test(digits));
  return {
    prefix: moneyPrefix(currency, negative),
    amount: `${grouped}.${digits}`,
  };
}

export function money(
  value?: string | number | null,
  currency?: string,
  decimals?: 2 | 6,
) {
  const { prefix, amount } = moneyParts(value, currency, decimals);
  return prefix ? `${prefix} ${amount}` : amount;
}
