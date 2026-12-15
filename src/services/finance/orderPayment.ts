import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listOrderPayments = (
  orderId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.Payment>> =>
  doGet('/orderPayment/list', { orderId, pageNum, pageSize });

export const listReviewPayments = (
  query: Finance.PaymentQuery,
): Promise<Common.Page<Finance.Payment>> =>
  doGet('/orderPayment/review/page', query);

export const getPayment = (id: Finance.Id): Promise<Finance.Payment> =>
  doGet('/orderPayment/detail', { id });

export const createPayment = (
  form: Finance.PaymentForm,
): Promise<Finance.Payment> => doPost('/orderPayment/create', form, write);

export const updatePayment = (form: Finance.PaymentUpdate): Promise<Finance.Payment> =>
  doPost('/orderPayment/update', form, write);

export const approvePayment = (reference: Finance.PaymentReference): Promise<Finance.Payment> =>
  doPost('/orderPayment/approve', reference, write);

export const rejectPayment = (
  reference: Finance.PaymentReference,
  rejectReason: string,
): Promise<Finance.Payment> =>
  doPost('/orderPayment/reject', { ...reference, rejectReason }, write);
