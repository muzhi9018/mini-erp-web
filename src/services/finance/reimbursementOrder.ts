import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function listReimbursementOrders(
  params: Finance.ReimbursementOrderQuery = {},
): Promise<Common.Page<Finance.ReimbursementOrder>> {
  return doGet('/reimbursementOrder/list', params);
}

export function statReimbursementOrders(
  params: Omit<
    Finance.ReimbursementOrderQuery,
    'pageNum' | 'pageSize'
  > = {},
): Promise<Finance.ReimbursementOrderStat> {
  return doGet('/reimbursementOrder/stat', params);
}

export function getReimbursementOrder(
  id: Finance.Id,
): Promise<Finance.ReimbursementOrder> {
  return doGet('/reimbursementOrder/detail', { id });
}

export function supplementReimbursement(data: {
  id: Finance.Id;
  version: number;
  attachmentIds: Finance.Id[];
  requestId?: string;
}): Promise<Finance.ReimbursementOrder> {
  return doPost('/reimbursementOrder/supplement', data, write);
}

export function approveReimbursement(data: {
  id: Finance.Id;
  version: number;
  accountName: string;
  bankName: string;
  accountNo: string;
  requestId?: string;
}): Promise<Finance.ReimbursementOrder> {
  return doPost('/reimbursementOrder/review/approve', data, write);
}

export function rejectReimbursement(data: {
  id: Finance.Id;
  version: number;
  rejectReason: string;
}): Promise<Finance.ReimbursementOrder> {
  return doPost('/reimbursementOrder/review/reject', data, write);
}
