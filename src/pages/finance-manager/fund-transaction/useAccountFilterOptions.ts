import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import {
  listAllCompanyAccounts,
  listCompanyAccountOptions,
} from '@/services/finance/companyAccount';

/**
 * 查询筛选使用包含停用账户的完整账户列表；只有账户资料或余额查询权限时才允许读取，
 * 其余情况退回最小启用账户选项，不扩大账户资料权限。
 */
export function useAccountFilterOptions() {
  const { hasPermission } = useAccess();
  const canListAll =
    hasPermission('finance-manager:company-account:query') ||
    hasPermission('finance-manager:company-account:balance-query');
  const canQueryFunds = hasPermission('finance-manager:fund-transaction:query');
  const query = useQuery({
    queryKey: [
      'company-account-filter-options',
      canListAll ? 'all' : 'options',
    ],
    enabled: canQueryFunds,
    retry: false,
    queryFn: async () => {
      if (canListAll) {
        return {
          accounts: await listAllCompanyAccounts(),
          limited: false,
        };
      }
      const [receipts, payments] = await Promise.all([
        listCompanyAccountOptions('RECEIPT'),
        listCompanyAccountOptions('PAYMENT'),
      ]);
      const merged = new Map<string, Finance.CompanyAccount>();
      for (const account of [...receipts, ...payments]) {
        merged.set(String(account.id), account);
      }
      return { accounts: [...merged.values()], limited: true };
    },
  });
  return {
    ...query,
    limited: query.data?.limited ?? !canListAll,
  };
}
