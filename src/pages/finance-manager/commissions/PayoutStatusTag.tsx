import { Tag } from 'antd';
import {
  type FinanceTextKey,
  useFinanceText,
} from '@/pages/finance-manager/shared';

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
  const f = useFinanceText();
  if (!status) return <span>—</span>;
  const color =
    status === 'PAID' ? 'green' : status === 'INCLUDED' ? 'orange' : 'blue';
  return <Tag color={color}>{f(commissionPayoutStatusKey(status, kind))}</Tag>;
}
