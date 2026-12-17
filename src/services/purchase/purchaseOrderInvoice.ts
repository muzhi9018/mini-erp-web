import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function getPurchaseInvoice(
  purchaseOrderId: Purchase.Id,
): Promise<Purchase.PurchaseOrderInvoice | null> {
  return doGet('/purchaseInvoice/detail', { purchaseOrderId });
}

export function savePurchaseInvoice(
  data: Purchase.PurchaseOrderInvoiceSaveInput,
): Promise<Purchase.PurchaseOrderInvoice> {
  return doPost('/purchaseInvoice/save', data, write);
}

export function checkPurchaseInvoice(
  data: Purchase.PurchaseOrderInvoiceCheckInput,
): Promise<Purchase.PurchaseOrderInvoice> {
  return doPost('/purchaseInvoice/check', data, write);
}
