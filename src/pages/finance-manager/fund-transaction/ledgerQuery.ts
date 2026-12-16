import { listFundTransactions } from '@/services/finance/fundTransaction';
import { centsText, toCents } from '../shared';

export const KEYWORD_FIELDS = [
  'ledgerNumber',
  'sourceNumber',
  'orderNumber',
] as const;

export type LedgerKeywordField = (typeof KEYWORD_FIELDS)[number];

export function containsKeyword(
  value: string | null | undefined,
  keyword: string,
) {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized) return true;
  return String(value ?? '')
    .toLowerCase()
    .includes(normalized);
}

export function sortLedgerRecords(records: Finance.FundTransaction[]) {
  return [...records].sort(
    (left, right) =>
      String(right.postedAt ?? '').localeCompare(String(left.postedAt ?? '')) ||
      String(right.id).localeCompare(String(left.id), undefined, {
        numeric: true,
      }),
  );
}

export function summarizeLedger(
  records: Finance.FundTransaction[],
): Finance.FundTransactionStat {
  let income = 0n;
  let expense = 0n;
  let net = 0n;
  for (const record of records) {
    const cents = toCents(record.amount);
    if (cents == null) continue;
    if (cents > 0n) income += cents;
    if (cents < 0n) expense -= cents;
    net += cents;
  }
  return {
    income: Number(centsText(income)),
    expense: Number(centsText(expense)),
    net: Number(centsText(net)),
    count: records.length,
  };
}

/**
 * 后端没有跨字段 OR 关键词筛选。每个关键词字段分别按“其他独立条件 AND 该字段关键词”取全量，
 * 若该字段自身也有独立条件，则先按其独立条件取数，再在客户端同时校验关键词与独立条件，
 * 避免独立筛选被关键词参数覆盖。最后按流水 ID 去重并保持服务端排序。
 */
export async function loadKeywordLedger(
  serverFilter: Finance.FundTransactionFilter,
  keyword: string,
) {
  const trimmed = keyword.trim();
  if (!trimmed) return [];
  const merged = new Map<string, Finance.FundTransaction>();
  for (const field of KEYWORD_FIELDS) {
    const independent = serverFilter[field]?.trim();
    let fetched = 0;
    for (let pageNum = 1; ; pageNum += 1) {
      const query: Finance.FundTransactionQuery = {
        ...serverFilter,
        pageNum,
        pageSize: 200,
        ...(independent ? {} : { [field]: trimmed }),
      };
      const result = await listFundTransactions(query);
      fetched += result.records.length;
      for (const record of result.records) {
        if (independent && !containsKeyword(record[field], trimmed)) continue;
        merged.set(String(record.id), record);
      }
      if (result.records.length === 0 || fetched >= result.total) break;
    }
  }
  return sortLedgerRecords([...merged.values()]);
}
