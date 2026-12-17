import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function listPaymentOrders(
  params: Finance.PaymentOrderQuery = {},
): Promise<Common.Page<Finance.PaymentOrder>> {
  return doGet('/paymentOrder/list', params);
}

export function statPaymentOrders(
  params: Omit<Finance.PaymentOrderQuery, 'pageNum' | 'pageSize'> = {},
): Promise<Finance.PaymentOrderStat> {
  return doGet('/paymentOrder/stat', params);
}

export function getPaymentOrder(
  id: Finance.Id,
): Promise<Finance.PaymentOrder> {
  return doGet('/paymentOrder/detail', { id });
}

export function executePaymentOrder(
  data: Finance.PaymentOrderExecuteInput,
): Promise<Finance.PaymentOrder> {
  return doPost('/paymentOrder/execute', data, write);
}

export function recordUnknownPaymentOrder(
  data: Finance.PaymentOrderUnknownInput,
): Promise<Finance.PaymentOrder> {
  return doPost('/paymentOrder/unknown/record', data, write);
}

export function confirmUnknownPaymentOrderSuccess(
  data: Finance.PaymentOrderConfirmSuccessInput,
): Promise<Finance.PaymentOrder> {
  return doPost('/paymentOrder/unknown/confirm-success', data, write);
}

export function confirmUnknownPaymentOrderFailed(
  data: Finance.PaymentOrderConfirmFailedInput,
): Promise<Finance.PaymentOrder> {
  return doPost('/paymentOrder/unknown/confirm-failed', data, write);
}

export function listPaymentOrderChanges(
  paymentId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Purchase.PurchaseChange>> {
  return doGet('/paymentOrder/changes', {
    paymentId,
    pageNum,
    pageSize,
  });
}

export function listPurchasePayables(
  params: Finance.PurchasePayableQuery = {},
): Promise<Common.Page<Finance.PurchasePayable>> {
  return doGet('/paymentOrder/payable/list', params);
}

export function getPurchasePayable(
  purchaseOrderId: Finance.Id,
): Promise<Finance.PurchasePayable> {
  return doGet('/paymentOrder/payable/detail', { purchaseOrderId });
}

export function statPurchasePayables(
  params: Omit<
    Finance.PurchasePayableQuery,
    'pageNum' | 'pageSize'
  > = {},
): Promise<Finance.PurchasePayableStat> {
  return doGet('/paymentOrder/payable/stat', params);
}
