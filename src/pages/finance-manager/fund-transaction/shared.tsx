import { Button, Tag } from 'antd';
import { GridTable } from '@/components/GridTable';
import { dateText } from '@/utils/date';
import { absAmount, cny, type FinanceTextKey, useFinanceText } from '../shared';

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
  const f = useFinanceText();
  const color =
    status === 'POSTED'
      ? 'green'
      : status === 'FAILED'
        ? 'red'
        : status === 'INCLUDED'
          ? 'blue'
          : 'orange';
  return <Tag color={color}>{f(statusKeys[status] ?? 'statusUnknown')}</Tag>;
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
  const f = useFinanceText();
  const headers = [
    f('ledgerNumberAndType'),
    f('companyAccount'),
    f('income'),
    f('expense'),
    ...(canBalance ? [f('balanceAfter')] : []),
    f('occurredAndPosted'),
    f('sourceAndCounterparty'),
    f('actions'),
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
              {f(transactionTypeKey(record.transactionType))}
              {record.amount === 0 && (
                <Tag color="default" className="ml-1">
                  {f('zeroAmount')}
                </Tag>
              )}
              {effectiveId != null &&
                String(record.id) === String(effectiveId) && (
                  <Tag color="blue" className="ml-1">
                    {f('currentEffective')}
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
              {f('view')}
            </Button>
          </td>
        </tr>
      ))}
    </GridTable>
  );
}
