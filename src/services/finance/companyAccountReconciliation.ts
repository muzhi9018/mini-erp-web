import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const previewCompanyAccountReconciliation = (
  query: Finance.ReconciliationPreviewQuery,
): Promise<Finance.CompanyAccountReconciliation> =>
  doGet('/companyAccountReconciliation/preview', query);

export const saveCompanyAccountReconciliation = (
  form: Finance.ReconciliationSaveForm,
): Promise<Finance.CompanyAccountReconciliation> =>
  doPost('/companyAccountReconciliation/save', form, write);

export const listCompanyAccountReconciliations = (
  accountId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.CompanyAccountReconciliation>> =>
  doGet('/companyAccountReconciliation/list', { accountId, pageNum, pageSize });

/** 读取指定账户的全部核对记录，用于跨页统计非零差额。 */
export const listAllCompanyAccountReconciliations = async (
  accountId: Finance.Id,
): Promise<Finance.CompanyAccountReconciliation[]> => {
  const pageSize = 200;
  const records: Finance.CompanyAccountReconciliation[] = [];
  for (let pageNum = 1; ; pageNum += 1) {
    const page = await listCompanyAccountReconciliations(
      accountId,
      pageNum,
      pageSize,
    );
    records.push(...page.records);
    if (page.records.length === 0 || records.length >= page.total) return records;
  }
};
