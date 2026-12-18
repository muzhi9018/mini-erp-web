import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listOrderPayments = (
  orderId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.SalesOrderPayment>> =>
  doGet('/orderPayment/list', { orderId, pageNum, pageSize });

export const listReviewPayments = (
  query: Finance.SalesOrderPaymentQuery,
): Promise<Common.Page<Finance.SalesOrderPayment>> =>
  doGet('/orderPayment/review/page', query);

export const getPayment = (
  id: Finance.Id,
): Promise<Finance.SalesOrderPayment> => doGet('/orderPayment/detail', { id });

export const createPayment = (
  form: Finance.SalesOrderPaymentForm,
): Promise<Finance.SalesOrderPayment> =>
  doPost('/orderPayment/create', form, write);

export const updatePayment = (
  form: Finance.SalesOrderPaymentUpdate,
): Promise<Finance.SalesOrderPayment> =>
  doPost('/orderPayment/update', form, write);

export const approvePayment = (
  reference: Finance.SalesOrderPaymentReference,
): Promise<Finance.SalesOrderPayment> =>
  doPost('/orderPayment/approve', reference, write);

export const rejectPayment = (
  reference: Finance.SalesOrderPaymentReference,
  rejectReason: string,
): Promise<Finance.SalesOrderPayment> =>
  doPost('/orderPayment/reject', { ...reference, rejectReason }, write);

export const recordProviderRefund = (
  form: Finance.SalesOrderPaymentRefundForm,
): Promise<Finance.SalesOrderPaymentRefund> =>
  doPost('/orderPayment/provider-refund', form, write);

export const listProviderRefunds = (params: {
  orderId?: Finance.Id;
  paymentId?: Finance.Id;
}): Promise<Finance.SalesOrderPaymentRefund[]> =>
  doGet('/orderPayment/provider-refund/list', params);
