import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function getPurchaseReceipt(
  purchaseOrderId: Purchase.Id,
): Promise<Purchase.PurchaseOrderReceipt | null> {
  return doGet('/purchaseReceipt/detail', { purchaseOrderId });
}

export function savePurchaseReceipt(
  data: Purchase.PurchaseOrderReceiptSaveInput,
): Promise<Purchase.PurchaseOrderReceipt> {
  return doPost('/purchaseReceipt/save', data, write);
}
