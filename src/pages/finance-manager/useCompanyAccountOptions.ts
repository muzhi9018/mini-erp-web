import { useQuery } from '@tanstack/react-query';
import { listCompanyAccountOptions } from '@/services/finance/companyAccount';

export function useCompanyAccountOptions(
  purpose: 'RECEIPT' | 'PAYMENT',
  options?: { scopeKey?: string; enabled?: boolean },
) {
  return useQuery({
    queryKey:
      options?.scopeKey === undefined
        ? ['company-account-options', purpose]
        : ['company-account-options', purpose, options.scopeKey],
    queryFn: () => listCompanyAccountOptions(purpose),
    enabled: options?.enabled ?? true,
    retry: false,
  });
}
