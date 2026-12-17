import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function listPurchaseOrders(
  params: Purchase.PurchaseOrderQuery = {},
): Promise<Common.Page<Purchase.PurchaseOrder>> {
  return doGet('/purchaseOrder/list', params);
}

export function getPurchaseOrder(
  id: Purchase.Id,
): Promise<Purchase.PurchaseOrder> {
  return doGet('/purchaseOrder/detail', { id });
}

export function listPurchaseOrderOptions(
  params: Purchase.OrderOptionQuery = {},
): Promise<Common.Page<Purchase.OrderOption>> {
  return doGet('/purchaseOrder/order/options', params);
}

export function listPurchaseOrderSourceItems(
  orderId: Purchase.Id,
): Promise<Purchase.OrderSourceItem[]> {
  return doGet('/purchaseOrder/order/items', { orderId });
}

export function savePurchaseDraft(
  data: Purchase.PurchaseOrderFormInput,
): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/draft/save', data, write);
}

export function submitPurchaseOrder(
  data: Purchase.PurchaseOrderFormInput,
): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/submit', data, write);
}

export function approvePurchaseOrder(data: {
  id: Purchase.Id;
  revisionId: Purchase.Id;
  revisionVersion: number;
  requestId?: string;
}): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/approve', data, write);
}

export function rejectPurchaseOrder(data: {
  id: Purchase.Id;
  revisionId: Purchase.Id;
  revisionVersion: number;
  rejectReason: string;
}): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/reject', data, write);
}

export function updateExternalNumber(data: {
  id: Purchase.Id;
  version: number;
  externalNumber?: string | null;
}): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/externalNumber/update', data, write);
}

export function submitPurchaseChange(
  data: Purchase.PurchaseOrderFormInput,
): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/change/submit', data, write);
}

export function cancelPurchaseOrder(data: {
  id: Purchase.Id;
  version: number;
  cancelReason: string;
}): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/cancel', data, write);
}

export function unlinkPurchaseOrder(data: {
  id: Purchase.Id;
  version: number;
  remark?: string | null;
}): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/unlinkOrder', data, write);
}

export function reconcilePurchaseCost(data: {
  id: Purchase.Id;
  costReconcileReason: string;
}): Promise<Purchase.PurchaseOrder> {
  return doPost('/purchaseOrder/cost/reconcile', data, write);
}

export function listPurchaseChanges(
  purchaseOrderId: Purchase.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Purchase.PurchaseChange>> {
  return doGet('/purchaseOrder/changes', {
    purchaseOrderId,
    pageNum,
    pageSize,
  });
}

export function getOrderPurchaseSummary(
  orderId: Purchase.Id,
): Promise<Purchase.OrderPurchaseSummary> {
  return doGet('/purchaseOrder/order/summary', { orderId });
}

export function listOrderPurchaseChanges(
  orderId: Purchase.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Purchase.PurchaseChange>> {
  return doGet('/purchaseOrder/order/changes', {
    orderId,
    pageNum,
    pageSize,
  });
}
