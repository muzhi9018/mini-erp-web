import type { PurchaseTextKey } from '@/pages/purchase-manager/shared/ui';

export function paymentBusinessTypeKey(
  sourceType?: Finance.PaymentSourceType | null,
): PurchaseTextKey {
  if (sourceType === 'REIMBURSEMENT') return 'payBusinessTypeEmployee';
  if (sourceType === 'PURCHASE') return 'payBusinessTypeSupplier';
  if (sourceType === 'COMPENSATION') return 'payBusinessTypeCompensation';
  if (sourceType === 'PAYROLL') return 'payBusinessTypePayroll';
  if (sourceType === 'COMMISSION') return 'payBusinessTypeCommission';
  return 'payTypeUnknown';
}

export type PaymentTabKey =
  | 'ALL'
  | 'EMPLOYEE'
  | 'SUPPLIER'
  | 'COMPENSATION'
  | 'PAYROLL'
  | 'COMMISSION';

export type PaymentTabFilter = {
  keyword: string;
  payeeName: string;
  sourceType?: Finance.PaymentSourceType;
  executionStatus?: Finance.PaymentExecutionStatus;
  page: number;
};

export type PayableTabFilter = {
  keyword: string;
  supplierName: string;
  writeoffStatus?: Purchase.WriteoffStatus;
  page: number;
};

export const emptyPaymentFilter = (): PaymentTabFilter => ({
  keyword: '',
  payeeName: '',
  sourceType: undefined,
  executionStatus: undefined,
  page: 1,
});

export const emptyPayableFilter = (): PayableTabFilter => ({
  keyword: '',
  supplierName: '',
  writeoffStatus: undefined,
  page: 1,
});

export const paymentSourceTypes: Finance.PaymentSourceType[] = [
  'REIMBURSEMENT',
  'PURCHASE',
  'COMPENSATION',
  'PAYROLL',
  'COMMISSION',
];

export function validSourceId(sourceId?: Finance.Id | null) {
  if (sourceId == null) return undefined;
  const id = String(sourceId);
  return id.trim() ? id : undefined;
}

/** 付款汇总按付款单 ID 去重，避免聚合结果重复展示同一张付款单。 */
export function uniquePaymentOrders(records: Finance.PaymentOrder[]) {
  const seen = new Set<string>();
  return records.filter((row) => {
    const key = String(row.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
