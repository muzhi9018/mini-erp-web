import { useIntl } from '@umijs/max';
import zh from '@/locales/zh-CN/finance';

export const financePath = '/finance-manager';
export type FinanceTextKey = keyof typeof zh;

export function useFinanceText() {
  const intl = useIntl();
  return (key: FinanceTextKey, values?: Record<string, string | number>) =>
    intl.formatMessage(
      { id: `finance.${key}`, defaultMessage: zh[key] },
      values,
    );
}

export function accountStatusKey(status: Finance.Status): FinanceTextKey {
  return status === 'ENABLED' ? 'enabled' : 'disabled';
}

export function cleanInput(value?: string | null) {
  return value?.trim() || undefined;
}
