export function normalizeDecimal(value: string | number): string {
  const text = String(value).trim();
  const [integer, fraction = ''] = text.replace(/^[+-]/, '').split('.');
  const digits = integer.replace(/^0+(?=\d)/, '') || '0';
  const tail = fraction.replace(/0+$/, '');
  const result = digits + (tail ? `.${tail}` : '');
  return text.startsWith('-') && result !== '0' ? `-${result}` : result;
}
