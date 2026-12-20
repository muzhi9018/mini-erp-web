import { listFundTransactions } from '@/services/finance/fundTransaction';
import { toUploadFiles } from '../VoucherUpload';

export async function findSubmittedBySourceNumber(
  sourceNumber: string | null | undefined,
  requestId: string,
) {
  if (!sourceNumber) return undefined;
  const records: Finance.FundTransaction[] = [];
  for (let pageNum = 1; ; pageNum += 1) {
    const page = await listFundTransactions({
      sourceNumber,
      pageNum,
      pageSize: 100,
    });
    records.push(...page.records);
    if (page.records.length === 0 || pageNum * 100 >= page.total) break;
  }
  return {
    hit: records.find((item) => String(item.requestId ?? '') === requestId),
    records,
  };
}

export function recordsAttachments(record: Finance.FundTransaction) {
  return toUploadFiles(record.attachments).map((file) => ({
    id: file.uid,
    originalName: file.name,
  }));
}
