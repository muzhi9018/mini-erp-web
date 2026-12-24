import { Tag } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import type { FinanceTextKey } from '@/pages/finance-manager/shared';

export function commissionPayoutStatusKey(
  status?: Finance.CommissionPayoutStatus | null,
  kind: 'sales' | 'agent' = 'sales',
): FinanceTextKey {
  if (status === 'INCLUDED')
    return kind === 'agent'
      ? 'commissionPayoutIncludedAgent'
      : 'commissionPayoutIncluded';
  if (status === 'PAID') return 'commissionPayoutPaid';
  return kind === 'agent'
    ? 'commissionPayoutPendingAgent'
    : 'commissionPayoutPending';
}

export default function CommissionPayoutStatusTag({
  status,
  kind = 'sales',
}: {
  status?: Finance.CommissionPayoutStatus | null;
  kind?: 'sales' | 'agent';
}) {
  const t = useI18n();
  if (!status) return <span>—</span>;
  const color =
    status === 'PAID' ? 'green' : status === 'INCLUDED' ? 'orange' : 'blue';
  return (
    <Tag color={color}>
      {t(
        `finance.${commissionPayoutStatusKey(status, kind)}`,
        (financeZh as Record<string, string>)[
          commissionPayoutStatusKey(status, kind)
        ],
      )}
    </Tag>
  );
}
