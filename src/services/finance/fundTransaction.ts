import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listFundTransactions = (
  query: Finance.FundTransactionQuery,
): Promise<Common.Page<Finance.FundTransaction>> =>
  doGet('/fundTransaction/list', query);

export const statFundTransactions = (
  query: Finance.FundTransactionFilter,
): Promise<Finance.FundTransactionStat> =>
  doGet('/fundTransaction/stat', query);

export const getFundTransaction = (
  id: Finance.Id,
): Promise<Finance.FundTransaction> =>
  doGet('/fundTransaction/detail', { id });

export const getFundTransactionSource = (
  id: Finance.Id,
): Promise<Finance.FundTransactionSource> =>
  doGet('/fundTransaction/source', { id });

export const getFundTransactionRefundState = (
  id: Finance.Id,
): Promise<Finance.FundTransactionRefundState> =>
  doGet('/fundTransaction/refund/state', { id });

export const reverseFundTransaction = (
  form: Finance.FundTransactionReverseForm,
): Promise<Finance.FundTransactionCorrection> =>
  doPost('/fundTransaction/reverse', form, write);

export const correctFundTransaction = (
  form: Finance.FundTransactionCorrectForm,
): Promise<Finance.FundTransactionCorrection> =>
  doPost('/fundTransaction/correct', form, write);

export const refundFundTransaction = (
  form: Finance.FundTransactionRefundForm,
): Promise<Finance.FundTransaction> =>
  doPost('/fundTransaction/refund', form, write);
