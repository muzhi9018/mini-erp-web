import { normalizeDecimal } from './decimal';

export function currencySymbol(currency?: string) {
  if (currency === 'CNY') return '¥';
  if (currency === 'TWD') return 'NT$';
  return undefined;
}

export function money(value?: string | number | null, currency?: string) {
  if (value == null || value === '') return '—';
  const [whole, fraction = ''] = normalizeDecimal(value).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const amount = `${grouped}.${fraction.padEnd(2, '0')}`;
  const symbol = currencySymbol(currency);
  return symbol ? `${symbol} ${amount}` : amount;
}
