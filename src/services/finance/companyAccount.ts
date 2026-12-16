import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listCompanyAccounts = (
  query: Finance.CompanyAccountQuery,
): Promise<Common.Page<Finance.CompanyAccount>> =>
  doGet('/companyAccount/list', query);

/** 按分页接口读取全部账户；用于需要完整跨页统计或筛选选项的场景。 */
export const listAllCompanyAccounts = async (
  query: Omit<Finance.CompanyAccountQuery, 'pageNum' | 'pageSize'> = {},
): Promise<Finance.CompanyAccount[]> => {
  const pageSize = 200;
  const records: Finance.CompanyAccount[] = [];
  for (let pageNum = 1; ; pageNum += 1) {
    const page = await listCompanyAccounts({ ...query, pageNum, pageSize });
    records.push(...page.records);
    if (page.records.length === 0 || records.length >= page.total) return records;
  }
};

export const getCompanyAccountDetail = (
  id: Finance.Id,
): Promise<Finance.CompanyAccount> =>
  doGet('/companyAccount/detail', { id });

export const createCompanyAccount = (
  form: Finance.CompanyAccountForm,
): Promise<Finance.CompanyAccount> =>
  doPost('/companyAccount/create', form, write);

export const updateCompanyAccount = (
  form: Finance.CompanyAccountUpdate,
): Promise<Finance.CompanyAccount> =>
  doPost('/companyAccount/update', form, write);

export const changeCompanyAccountStatus = (
  form: Finance.CompanyAccountStatusForm,
): Promise<Finance.CompanyAccount> =>
  doPost('/companyAccount/change/status', form, write);

export const listCompanyAccountOptions = (
  purpose: 'RECEIPT' | 'PAYMENT',
): Promise<Finance.CompanyAccount[]> =>
  doGet('/companyAccount/options', { purpose });

export const getCompanyAccountBalance = (
  accountId: Finance.Id,
): Promise<Finance.CompanyAccountBalance> =>
  doGet('/companyAccount/balance', { accountId });

export const getCompanyAccountBalanceSummary = (): Promise<Finance.CompanyAccountBalanceSummary> =>
  doGet('/companyAccount/balance/summary');

export const listCompanyAccountChanges = (
  accountId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.CompanyAccountChange>> =>
  doGet('/companyAccountChange/list', { accountId, pageNum, pageSize });
