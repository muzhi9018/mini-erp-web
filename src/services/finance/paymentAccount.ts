import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listPaymentAccountOptions = (): Promise<Finance.PaymentAccount[]> =>
  doGet('/paymentAccount/options');

export const listPaymentAccounts = (
  query: Finance.PaymentAccountQuery,
): Promise<Common.Page<Finance.PaymentAccount>> =>
  doGet('/paymentAccount/list', query);

export const createPaymentAccount = (
  form: Finance.PaymentAccountInput,
): Promise<Finance.PaymentAccount> =>
  doPost('/paymentAccount/create', form, write);

export const updatePaymentAccount = (
  form: Finance.PaymentAccountInput &
    Pick<Finance.PaymentAccount, 'id' | 'version'>,
): Promise<Finance.PaymentAccount> =>
  doPost('/paymentAccount/update', form, write);

export const changePaymentAccountStatus = (form: {
  id: Finance.Id;
  version: Finance.Version;
  status: Finance.Status;
}): Promise<Finance.PaymentAccount> =>
  doPost('/paymentAccount/change/status', form, write);
