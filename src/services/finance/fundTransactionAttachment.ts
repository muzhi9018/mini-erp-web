import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listFundTransactionAttachments = (
  id: Finance.Id,
): Promise<Finance.Attachment[]> =>
  doGet('/fundTransactionAttachment/list', { id });

export const linkFundTransactionAttachments = (
  form: Finance.FundTransactionAttachmentLinkForm,
): Promise<Finance.Attachment[]> =>
  doPost('/fundTransactionAttachment/link', form, write);
