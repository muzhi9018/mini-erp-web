import { useQueryClient } from '@tanstack/react-query';
import { App, Button } from 'antd';
import { createElement } from 'react';
import { useI18n } from '@/hooks/useI18n';

export type FinanceCacheScope =
  | 'account'
  | 'ledger'
  | 'reconciliation'
  | 'voucher'
  | 'purchase'
  | 'problem';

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
    'payment-order-source-payroll',
    'payment-order-source-commission',
    'purchase-payables',
    'purchase-payable',
    'reimbursement-orders',
    'reimbursement-order',
    'reimbursement-order-modal',
    'reimbursement-order-changes',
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
    'commission-detail',
    'sales-payrolls',
    'sales-payroll-stat',
    'sales-payroll',
    'sales-payroll-month',
    'sales-payroll-changes',
    'sales-payroll-supplements',
    'agent-payouts',
    'agent-payout-stat',
    'agent-payout',
    'agent-payout-preview',
    'agent-payout-changes',
    'agent-payout-supplements',
    'sales-order-problems',
    'sales-order-problem-stat',
    'sales-order-problem',
    'sales-order-problem-revisions',
    'sales-order-problem-changes',
    'sales-order-problem-payments',
    'sales-order-problem-order-options',
    'problem-loss-source-completion',
    'problem-loss-source-costs',
    'problem-loss-source-purchases',
    'problem-loss-source-problems',
    'problem-loss-source-revisions',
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
    'reimbursement-order-changes',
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
    'order-completion-eligibility',
    'order-costs',
    'order-completion',
  ],
  problem: [
    'sales-order-problems',
    'sales-order-problem-stat',
    'sales-order-problem',
    'sales-order-problem-revisions',
    'sales-order-problem-changes',
    'sales-order-problem-payments',
    'sales-order-problem-order-options',
    'problem-loss-source-completion',
    'problem-loss-source-costs',
    'problem-loss-source-purchases',
    'problem-loss-source-problems',
    'problem-loss-source-revisions',
    'orders',
    'order',
    'payment-orders',
    'payment-order',
    'payment-order-exec',
    'payment-order-unknown',
    'payment-order-changes',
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
  const results = await Promise.allSettled(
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
  const failed = results.find((result) => result.status === 'rejected');
  if (failed?.status === 'rejected') throw failed.reason;
}

export function useFinanceRefresh() {
  const client = useQueryClient();
  const { message } = App.useApp();
  const t = useI18n();
  return (scopes: FinanceCacheScope[]) => {
    const key = `finance-refresh-${scopes.join('-')}`;
    const run = async (): Promise<void> => {
      try {
        await refreshFinanceCaches(client, scopes);
        message.destroy(key);
      } catch {
        message.open({
          key,
          type: 'warning',
          duration: 8,
          content: createElement(
            'span',
            null,
            `${t('finance.refreshFailedAfterSuccess', '操作已成功，但刷新最新数据失败；请点击重试刷新。')} `,
            createElement(
              Button,
              {
                type: 'link',
                size: 'small',
                onClick: () => {
                  message.destroy(key);
                  void run();
                },
              },
              t('finance.refreshFailedRetry', '重试刷新'),
            ),
          ),
        });
      }
    };
    return run();
  };
}
