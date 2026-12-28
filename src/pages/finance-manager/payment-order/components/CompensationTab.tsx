import { type ProColumns, ProTable } from '@ant-design/pro-components';
import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input } from 'antd';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny, createFinancePagination } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  paymentDetailPath,
} from '@/pages/purchase-manager/shared/ui';
import {
  problemDetailPath,
  problemPath,
} from '@/pages/sales-manager/problem-order/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import {
  emptyPaymentFilter,
  type PaymentTabFilter,
  paymentBusinessTypeKey,
  uniquePaymentOrders,
} from '../paymentOrderFilters';
import {
  PaymentFilterButtons,
  PaymentOrderActions,
  PaymentStatusSelect,
} from './PaymentOrderParts';

export function CompensationTab({
  query,
  draft,
  applied,
  onDraftChange,
  onAppliedChange,
  canCompensationPayment,
  canProblemQuery,
  canOrderQuery,
  canExecutePay,
  onExecute,
  onResolve,
}: {
  query: UseQueryResult<Common.Page<Finance.PaymentOrder>>;
  draft: PaymentTabFilter;
  applied: PaymentTabFilter;
  onDraftChange: (next: PaymentTabFilter) => void;
  onAppliedChange: (next: PaymentTabFilter) => void;
  canCompensationPayment: boolean;
  canProblemQuery: boolean;
  canOrderQuery: boolean;
  canExecutePay: boolean;
  onExecute: (id: Finance.Id) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const rows = uniquePaymentOrders(query.data?.records ?? []);
  const hasFilter = Boolean(
    applied.keyword || applied.payeeName || applied.executionStatus,
  );
  const reset = () => {
    const empty = emptyPaymentFilter();
    onDraftChange(empty);
    onAppliedChange(empty);
  };
  const columns: ProColumns<Finance.PaymentOrder>[] = [
    {
      title: t('purchase.payColDocNo', '付款单号'),
      dataIndex: 'paymentNumber',
      key: 'paymentNumber',
      width: 180,
      className: styles.listTitle,
      render: (_, row) => (
        <>
          <Link
            className="whitespace-nowrap font-mono"
            to={`${paymentDetailPath(row.id)}?from=COMPENSATION`}
          >
            {row.paymentNumber}
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
            {t(
              `purchase.${paymentBusinessTypeKey(row.sourceType)}`,
              (purchaseZh as Record<string, string>)[
                paymentBusinessTypeKey(row.sourceType)
              ],
            )}
          </span>
        </>
      ),
    },
    {
      title: t('purchase.compColProblem', '来源问题单'),
      dataIndex: 'problemNumber',
      key: 'problemNumber',
      width: 139,
      className: 'whitespace-nowrap font-mono text-xs',
      render: (_, row) =>
        row.sourceId != null && canProblemQuery ? (
          <Link to={problemDetailPath(row.sourceId)}>
            {row.problemNumber || row.sourceNumber || String(row.sourceId)}
          </Link>
        ) : (
          row.problemNumber || row.sourceNumber || '—'
        ),
    },
    {
      title: t('purchase.compColOrder', '关联原订单'),
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      width: 134,
      className: 'whitespace-nowrap font-mono text-xs',
      render: (_, row) =>
        row.orderId && canOrderQuery ? (
          <Link to={orderDetailPath(row.orderId)}>
            {row.orderNumber || String(row.orderId)}
          </Link>
        ) : (
          row.orderNumber || '—'
        ),
    },
    {
      title: t('purchase.payColPayeeAccount', '收款对象 / 账号快照'),
      dataIndex: 'payeeName',
      key: 'payeeName',
      width: 218,
      render: (_, row) => (
        <>
          <div>{row.payeeName}</div>
          {(row.accountName || row.bankName || row.accountNo) && (
            <div className={`${styles.muted} font-mono text-xs`}>
              {row.accountName || '—'} · {row.bankName || '—'} ·{' '}
              {row.accountNo || '—'}
            </div>
          )}
        </>
      ),
    },
    {
      title: t('purchase.payColLocked', '锁定金额（CNY）'),
      dataIndex: 'amount',
      key: 'amount',
      width: 115,
      align: 'right',
      className: 'quote-right whitespace-nowrap tabular-nums',
      render: (_, row) => <strong>{cny(row.amount)}</strong>,
    },
    {
      title: t('purchase.payColPaidShort', '已付（CNY）'),
      dataIndex: 'netPaidAmount',
      key: 'netPaidAmount',
      width: 97,
      align: 'right',
      className:
        'quote-right whitespace-nowrap tabular-nums text-[var(--ant-color-success)]',
      render: (_, row) => cny(row.netPaidAmount),
    },
    {
      title: t('purchase.payColRemainingShort', '未付（CNY）'),
      dataIndex: 'remainingAmount',
      key: 'remainingAmount',
      width: 115,
      align: 'right',
      className: 'quote-right whitespace-nowrap tabular-nums',
      render: (_, row) => cny(row.remainingAmount),
    },
    {
      title: t('purchase.payFilterStatus', '付款状态'),
      dataIndex: 'executionStatus',
      key: 'executionStatus',
      width: 84,
      render: (_, row) => (
        <PaymentExecutionStatusTag status={row.executionStatus} />
      ),
    },
    {
      title: t('purchase.actions', '操作'),
      key: 'actions',
      width: 122,
      align: 'right',
      valueType: 'option',
      render: (_, row) => (
        <PaymentOrderActions
          row={row}
          fromTab="COMPENSATION"
          canExecutePay={canExecutePay}
          requirePositiveRemaining
          resolveDanger
          blockedFallback={t(
            'purchase.compPausedHint',
            '源问题单存在待确认财务变更，当前暂停支付执行，重新确认后恢复',
          )}
          onExecute={onExecute}
          onResolve={onResolve}
        />
      ),
    },
  ];

  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <form
        className={styles.queryFilters}
        onSubmit={(event) => {
          event.preventDefault();
          onAppliedChange({ ...draft, page: 1 });
        }}
      >
        <div className="erp-query-field">
          <span>
            {t('purchase.compFilterPlaceholder', '付款单 / 问题单 / 原订单')}
          </span>
          <Input
            allowClear
            aria-label={t(
              'purchase.compFilterPlaceholder',
              '付款单 / 问题单 / 原订单',
            )}
            placeholder={t(
              'purchase.compFilterPlaceholder',
              '付款单 / 问题单 / 原订单',
            )}
            value={draft.keyword}
            onChange={(e) =>
              onDraftChange({ ...draft, keyword: e.target.value })
            }
          />
        </div>
        <div className="erp-query-field">
          <span>{t('purchase.payFilterPayee', '收款对象')}</span>
          <Input
            allowClear
            aria-label={t('purchase.payFilterPayee', '收款对象')}
            placeholder={t('purchase.payFilterPayee', '收款对象')}
            value={draft.payeeName}
            onChange={(e) =>
              onDraftChange({ ...draft, payeeName: e.target.value })
            }
          />
        </div>
        <div className="erp-query-field">
          <span>{t('purchase.payFilterStatus', '付款状态')}</span>
          <PaymentStatusSelect
            value={draft.executionStatus}
            onChange={(val) =>
              onDraftChange({ ...draft, executionStatus: val })
            }
          />
        </div>
        <PaymentFilterButtons onReset={reset} />
      </form>

      {!canCompensationPayment ? (
        <Alert
          showIcon
          type="warning"
          title={t(
            'purchase.payPayoutNoPermission',
            '缺少付款查询或来源查询权限',
          )}
        />
      ) : query.isPending || query.isError ? (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
        />
      ) : rows.length === 0 ? (
        <div className="p-8">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              hasFilter
                ? t('purchase.empty', '暂无数据')
                : t(
                    'purchase.compTabEmpty',
                    '暂无订单赔付付款单。请先在「问题订单」完成财务确认并安排赔付后，再在此执行实际支付。',
                  )
            }
          >
            {hasFilter ? (
              <Button onClick={reset}>{t('purchase.reset', '重置筛选')}</Button>
            ) : canProblemQuery ? (
              <Button type="primary" onClick={() => history.push(problemPath)}>
                {t('purchase.compGoProblemList', '前往问题订单')}
              </Button>
            ) : null}
          </Empty>
        </div>
      ) : (
        <ProTable<Finance.PaymentOrder>
          className={styles.protoProTable}
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={query.isFetching}
          search={false}
          options={false}
          toolBarRender={false}
          cardProps={false}
          dateFormatter="string"
          pagination={createFinancePagination({
            current: applied.page,
            total: query.data?.total ?? rows.length,
            t,
            onChange: (nextPage) =>
              onAppliedChange({ ...applied, page: nextPage }),
          })}
          scroll={{ x: 1195 }}
        />
      )}
    </div>
  );
}
