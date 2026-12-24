import { Button, Tag } from 'antd';
import { GridTable } from '@/components/GridTable';
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import { dateText } from '@/utils/date';
import { absAmount, cny, type FinanceTextKey } from '../shared';

const typeKeys: Record<Finance.TransactionType, FinanceTextKey> = {
  ORDER_SETTLEMENT: 'typeOrderSettlement',
  PAYMENT: 'typePayment',
  PAYROLL: 'typePayroll',
  COMMISSION: 'typeCommission',
  REFUND: 'typeRefund',
  OPENING_ADJUSTMENT: 'typeOpeningAdjustment',
  REVERSAL: 'typeReversal',
  REPLACEMENT: 'typeReplacement',
};

export const transactionTypes = Object.keys(
  typeKeys,
) as Finance.TransactionType[];

export const transactionTypeKey = (type: Finance.TransactionType) =>
  typeKeys[type] ?? 'typeUnknown';

const statusKeys: Record<Finance.TransactionStatus, FinanceTextKey> = {
  PENDING: 'statusPending',
  INCLUDED: 'statusIncluded',
  UNKNOWN: 'statusUnknown',
  FAILED: 'statusFailed',
  POSTED: 'statusPosted',
};

export function TransactionStatusTag({
  status,
}: {
  status: Finance.TransactionStatus;
}) {
  const t = useI18n();
  const color =
    status === 'POSTED'
      ? 'green'
      : status === 'FAILED'
        ? 'red'
        : status === 'INCLUDED'
          ? 'blue'
          : 'orange';
  return (
    <Tag color={color}>
      {t(
        `finance.${statusKeys[status] ?? 'statusUnknown'}`,
        (financeZh as Record<string, string>)[
          statusKeys[status] ?? 'statusUnknown'
        ],
      )}
    </Tag>
  );
}

const roleKeys: Record<string, FinanceTextKey> = {
  FINANCE: 'roleFinance',
  ADMIN: 'roleAdmin',
  SUPER_ADMIN: 'roleSuperAdmin',
  SALES: 'roleSales',
  AGENT: 'roleAgent',
  SYSTEM: 'roleSystem',
};

export function roleTextKey(code: string | null | undefined) {
  return code ? roleKeys[code.toUpperCase()] : undefined;
}

export function LedgerTable({
  records,
  canBalance,
  onView,
  effectiveId,
}: {
  records: Finance.FundTransaction[];
  canBalance: boolean;
  onView: (id: Finance.Id) => void;
  effectiveId?: Finance.Id | null;
}) {
  const t = useI18n();
  const headers = [
    t('finance.ledgerNumberAndType', '流水 / 类型'),
    t('finance.companyAccount', '公司账户'),
    t('finance.income', '收入'),
    t('finance.expense', '支出'),
    ...(canBalance ? [t('finance.balanceAfter', '入账后余额')] : []),
    t('finance.occurredAndPosted', '实际发生 / 系统入账'),
    t('finance.sourceAndCounterparty', '来源 / 往来对象'),
    t('finance.actions', '操作'),
  ];
  return (
    <GridTable
      minimum={canBalance ? 1166 : 1078}
      alignRight={canBalance ? [2, 3, 4] : [2, 3]}
      headers={headers}
    >
      {records.map((record) => (
        <tr key={String(record.id)}>
          <td>
            <Button
              type="link"
              size="small"
              style={{ padding: 0, height: 'auto' }}
              onClick={() => onView(record.id)}
            >
              {record.ledgerNumber ?? '—'}
            </Button>
            <div className="text-xs leading-[1.5]">
              {t(
                `finance.${transactionTypeKey(record.transactionType)}`,
                (financeZh as Record<string, string>)[
                  transactionTypeKey(record.transactionType)
                ],
              )}
              {record.amount === 0 && (
                <Tag color="default" className="ml-1">
                  {t('finance.zeroAmount', '零金额')}
                </Tag>
              )}
              {effectiveId != null &&
                String(record.id) === String(effectiveId) && (
                  <Tag color="blue" className="ml-1">
                    {t('finance.currentEffective', '当前有效')}
                  </Tag>
                )}
            </div>
          </td>
          <td>{record.accountTitle ?? '—'}</td>
          <td className="quote-right">
            {record.amount != null && record.amount >= 0
              ? cny(record.amount)
              : '—'}
          </td>
          <td className="quote-right">
            {record.amount != null && record.amount < 0
              ? cny(absAmount(record.amount))
              : '—'}
          </td>
          {canBalance && (
            <td className="quote-right">{cny(record.balanceAfter)}</td>
          )}
          <td>
            {record.occurredAt ? dateText(record.occurredAt) : '—'}
            <div className="text-xs leading-[1.5]">
              {record.postedAt ? dateText(record.postedAt) : '—'}
            </div>
          </td>
          <td>
            {record.sourceNumber || '—'}
            {record.orderNumber ? (
              <div className="text-xs leading-[1.5]">{record.orderNumber}</div>
            ) : null}
            <div className="text-xs leading-[1.5]">
              {record.counterparty ?? '—'}
            </div>
          </td>
          <td>
            <Button type="link" size="small" onClick={() => onView(record.id)}>
              {t('finance.view', '查看')}
            </Button>
          </td>
        </tr>
      ))}
    </GridTable>
  );
}
