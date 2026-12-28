import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Button, type TablePaginationConfig, Tag } from 'antd';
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
  pagination = false,
}: {
  records: Finance.FundTransaction[];
  canBalance: boolean;
  onView: (id: Finance.Id) => void;
  effectiveId?: Finance.Id | null;
  pagination?: TablePaginationConfig | false;
}) {
  const t = useI18n();
  const columns: ProColumns<Finance.FundTransaction>[] = [
    {
      title: t('finance.ledgerNumberAndType', '流水 / 类型'),
      dataIndex: 'ledgerNumber',
      key: 'ledgerNumber',
      render: (_, record) => (
        <>
          <Button
            type="link"
            size="small"
            style={{ padding: 0, height: 'auto' }}
            onClick={() => onView(record.id)}
          >
            {record.ledgerNumber ?? '—'}
          </Button>
          <div className="mt-[2px] text-xs leading-[18px]">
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
        </>
      ),
    },
    {
      title: t('finance.companyAccount', '公司账户'),
      dataIndex: 'accountTitle',
      key: 'accountTitle',
      render: (_, record) => record.accountTitle ?? '—',
    },
    {
      title: t('finance.income', '收入（CNY）'),
      dataIndex: 'amount',
      key: 'income',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, record) =>
        record.amount != null && record.amount >= 0 ? cny(record.amount) : '—',
    },
    {
      title: t('finance.expense', '支出（CNY）'),
      dataIndex: 'amount',
      key: 'expense',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, record) =>
        record.amount != null && record.amount < 0
          ? cny(absAmount(record.amount))
          : '—',
    },
    ...(canBalance
      ? [
          {
            title: t('finance.balanceAfter', '入账后余额（CNY）'),
            dataIndex: 'balanceAfter',
            key: 'balanceAfter',
            align: 'right' as const,
            className: 'quote-right whitespace-nowrap',
            render: (_: unknown, record: Finance.FundTransaction) =>
              cny(record.balanceAfter),
          },
        ]
      : []),
    {
      title: t('finance.occurredAndPosted', '实际发生 / 系统入账'),
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      render: (_, record) => (
        <>
          {record.occurredAt ? dateText(record.occurredAt) : '—'}
          <div className="mt-[2px] text-xs leading-[18px]">
            {record.postedAt ? dateText(record.postedAt) : '—'}
          </div>
        </>
      ),
    },
    {
      title: t('finance.sourceAndCounterparty', '来源 / 往来对象'),
      dataIndex: 'sourceNumber',
      key: 'sourceNumber',
      render: (_, record) => (
        <>
          {record.sourceNumber || '—'}
          {record.orderNumber ? (
            <div className="mt-[2px] text-xs leading-[18px]">
              {record.orderNumber}
            </div>
          ) : null}
          <div className="mt-[2px] text-xs leading-[18px]">
            {record.counterparty ?? '—'}
          </div>
        </>
      ),
    },
    {
      title: t('finance.actions', '操作'),
      key: 'actions',
      valueType: 'option',
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => onView(record.id)}>
          {t('finance.view', '查看')}
        </Button>
      ),
    },
  ];
  return (
    <ProTable<Finance.FundTransaction>
      rowKey="id"
      columns={columns}
      dataSource={records}
      search={false}
      options={false}
      toolBarRender={false}
      cardProps={false}
      dateFormatter="string"
      pagination={pagination}
      scroll={{ x: canBalance ? 1166 : 1078 }}
    />
  );
}
