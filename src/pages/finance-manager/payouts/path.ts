import type { FinanceTextKey } from '@/pages/finance-manager/shared';

export type PayoutKind = 'PAYROLL' | 'COMMISSION';

export const salesPayrollPath = '/finance-manager/sales-payroll';
export const agentPayoutPath = '/finance-manager/agent-payout';

export const payoutListPath = (kind: PayoutKind) =>
  kind === 'PAYROLL' ? salesPayrollPath : agentPayoutPath;

export const payoutDetailPath = (kind: PayoutKind, id: Finance.Id) =>
  `${payoutListPath(kind)}/${encodeURIComponent(String(id))}`;

export const payoutPermission = (kind: PayoutKind, action: string) =>
  `finance-manager:${kind === 'PAYROLL' ? 'sales-payroll' : 'agent-payout'}:${action}`;

export const payoutKindTextKey = (
  kind: PayoutKind,
): { title: FinanceTextKey; subtitle: FinanceTextKey } =>
  kind === 'PAYROLL'
    ? { title: 'payoutsTitle', subtitle: 'payoutsSubtitle' }
    : { title: 'payoutAgentTitle', subtitle: 'payoutAgentSubtitle' };
