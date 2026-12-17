import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useFinanceText } from './shared';

export type FinanceCacheScope =
  | 'account'
  | 'ledger'
  | 'reconciliation'
  | 'voucher'
  | 'purchase';

const SCOPE_KEYS: Record<FinanceCacheScope, string[]> = {
  account: [
    'company-accounts',
    'company-account',
    'company-account-opening',
    'company-account-changes',
    'company-account-options',
    'company-account-filter-options',
    'company-account-balance',
    'company-account-balance-summary',
    'company-account-ledger',
  ],
  ledger: [
    'fund-transactions',
    'fund-transactions-keyword',
    'fund-stat',
    'fund-transaction',
    'fund-transaction-related',
    'fund-transaction-chain',
    'fund-refund-state',
    'fund-refund-details',
    'company-account',
    'company-accounts',
    'company-account-ledger',
    'company-account-balance',
    'company-account-balance-summary',
    'payment-orders',
    'payment-order',
    'payment-order-exec',
    'payment-order-unknown',
    'payment-order-changes',
    'purchase-payables',
    'purchase-payable',
    'reimbursement-orders',
    'reimbursement-order',
    'reimbursement-order-modal',
    'reimbursement-order-stat',
    'purchase-orders',
    'purchase-order',
    'purchase-changes',
    'order-purchase-summary',
    'orders',
    'order',
    'order-completion-eligibility',
    'order-completion-revisions',
    'posting-failures',
    'order-posting-result',
    'order-changes',
    'sales-commissions',
    'sales-commission-stat',
    'agent-commissions',
    'agent-commission-stat',
  ],
  reconciliation: [
    'company-account-reconciliations',
    'company-account-difference-count',
  ],
  voucher: [
    'fund-transaction',
    'fund-transaction-chain',
    'fund-refund-state',
    'fund-refund-details',
  ],
  purchase: [
    'suppliers',
    'supplier',
    'supplier-options',
    'purchase-orders',
    'purchase-order',
    'purchase-order-modal-detail',
    'purchase-order-counts',
    'purchase-changes',
    'purchase-receipt',
    'purchase-invoice',
    'purchase-payables',
    'purchase-payable',
    'reimbursement-orders',
    'reimbursement-order',
    'reimbursement-order-modal',
    'reimbursement-order-stat',
    'purchase-order-for-reimb',
    'purchase-order-for-reimb-invoice',
    'payment-orders',
    'payment-order',
    'payment-order-exec',
    'payment-order-unknown',
    'payment-order-changes',
    'order-purchase-summary',
    'order-purchase-changes',
    'order-costs',
    'order-completion',
  ],
};

/** 只标记并重新读取受本次资金操作影响的财务查询，保持筛选和当前页面状态。 */
export async function refreshFinanceCaches(
  client: ReturnType<typeof useQueryClient>,
  scopes: FinanceCacheScope[],
) {
  const keys = new Set<string>();
  for (const scope of scopes) {
    for (const key of SCOPE_KEYS[scope]) keys.add(key);
  }
  await Promise.all(
    [...keys].map(async (key) => {
      await client.invalidateQueries({
        queryKey: [key],
        refetchType: 'none',
      });
      await client.refetchQueries(
        { queryKey: [key], type: 'active' },
        { throwOnError: true },
      );
    }),
  );
}

export function useFinanceRefresh() {
  const client = useQueryClient();
  const { message } = App.useApp();
  const f = useFinanceText();
  return (scopes: FinanceCacheScope[]) => {
    void refreshFinanceCaches(client, scopes).catch(() => {
      message.warning(f('refreshFailedAfterSuccess'));
    });
  };
}
