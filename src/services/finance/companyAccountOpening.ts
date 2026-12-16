import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const getCompanyAccountOpening = (
  accountId: Finance.Id,
): Promise<Finance.CompanyAccountOpening> =>
  doGet('/companyAccountOpening/detail', { accountId });

export const confirmCompanyAccountOpening = (
  form: Finance.CompanyAccountOpeningForm,
): Promise<Finance.CompanyAccountOpening> =>
  doPost('/companyAccountOpening/confirm', form, write);

export const adjustCompanyAccountOpening = (
  form: Finance.OpeningAdjustForm,
): Promise<Finance.FundTransaction> =>
  doPost('/companyAccountOpening/adjust', form, write);
