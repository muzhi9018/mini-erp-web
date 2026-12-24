import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listOrderPayments = (
  orderId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.SalesOrderPayment>> =>
  doGet('/orderPayment/list', { orderId, pageNum, pageSize });

// shortcut: /orderPayment/list has no status predicate, so read the pages of this one order and filter PENDING; replace with an orderId+status count query when the backend provides it.
export async function listPendingOrderPayments(
  orderId: Finance.Id,
): Promise<Finance.SalesOrderPayment[]> {
  const pageSize = 100;
  const pending: Finance.SalesOrderPayment[] = [];
  let seen = 0;
  for (let pageNum = 1; ; pageNum += 1) {
    const page = await listOrderPayments(orderId, pageNum, pageSize);
    pending.push(
      ...page.records.filter((payment) => payment.status === 'PENDING'),
    );
    seen += page.records.length;
    if (!page.records.length || seen >= page.total) break;
  }
  return pending;
}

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
