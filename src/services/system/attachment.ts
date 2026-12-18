import { request } from '@umijs/max';

export const WEBSITE_PRODUCT_CATEGORY_ATTACHMENT_MODEL =
  'WEBSITE_PRODUCT_CATEGORY';
export const WEBSITE_PRODUCT_ATTACHMENT_MODEL = 'WEBSITE_PRODUCT';
export const ORDER_PAYMENT_VOUCHER_MODEL = 'ORDER_PAYMENT_VOUCHER';
export const ORDER_SETTLEMENT_VOUCHER_MODEL = 'ORDER_SETTLEMENT_VOUCHER';
export const FUND_TRANSACTION_VOUCHER_MODEL = 'FUND_TRANSACTION_VOUCHER';
export const PURCHASE_VOUCHER_MODEL = 'PURCHASE_VOUCHER';
export const ORDER_PROBLEM_ATTACHMENT_MODEL = 'ORDER_PROBLEM_ATTACHMENT';

/** 上传附件 */
export async function uploadAttachment(file: File, model: string) {
  const data = new FormData();
  data.append('file', file);
  data.append('model', model);

  return request<System.Attachment>('/attachment/upload', {
    method: 'POST',
    data,
  });
}
