import { moneyPrefix } from './money';

const numberFormatter = new Intl.NumberFormat('en-US');

/**
 * Format a number with thousand separators.
 * Replaces numeral(val).format('0,0')
 */
export const formatNumber = (val: number | string): string => {
  const parsed = Number(val);
  return Number.isFinite(parsed) ? numberFormatter.format(parsed) : '';
};

export const formatYuan = (val: number | string) => {
  const amount = formatNumber(val);
  if (!amount || !String(val).trim()) return '—';
  return `${moneyPrefix('CNY', amount.startsWith('-'))} ${amount.replace(/^-/, '')}`;
};
