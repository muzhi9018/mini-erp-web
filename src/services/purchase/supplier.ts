import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function listSuppliers(
  params: Purchase.SupplierQuery = {},
): Promise<Common.Page<Purchase.Supplier>> {
  return doGet('/supplier/list', params);
}

export function getSupplier(id: Purchase.Id): Promise<Purchase.Supplier> {
  return doGet('/supplier/detail', { id });
}

export function listSupplierOptions(): Promise<Purchase.Supplier[]> {
  return doGet('/supplier/options');
}

export function createSupplier(
  data: Purchase.SupplierCreateInput,
): Promise<Purchase.Supplier> {
  return doPost('/supplier/create', data, write);
}

export function previewSupplierSync(
  data: Purchase.SupplierUpdateInput,
): Promise<Purchase.SupplierSyncPreview> {
  return doPost('/supplier/update/preview-sync', data, write);
}

export function updateSupplier(
  data: Purchase.SupplierUpdateInput,
): Promise<Purchase.Supplier> {
  return doPost('/supplier/update', data, write);
}

export function changeSupplierStatus(
  data: Purchase.SupplierStatusInput,
): Promise<Purchase.Supplier> {
  return doPost('/supplier/change/status', data, write);
}

export function listSupplierChanges(
  supplierId: Purchase.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Purchase.PurchaseChange>> {
  return doGet('/supplier/changes', {
    supplierId,
    pageNum,
    pageSize,
  });
}
