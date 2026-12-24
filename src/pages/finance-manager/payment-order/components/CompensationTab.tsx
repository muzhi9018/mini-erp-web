import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny } from '@/pages/finance-manager/shared';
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

  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows} grid gap-3 p-4`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.compFilterPlaceholder', '付款单 / 问题单 / 原订单')}
          </span>
          <Input
            style={{ width: 220, maxWidth: '100%' }}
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
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.payFilterPayee', '收款对象')}
          </span>
          <Input
            style={{ width: 170, maxWidth: '100%' }}
            allowClear
            aria-label={t('purchase.payFilterPayee', '收款对象')}
            placeholder={t('purchase.payFilterPayee', '收款对象')}
            value={draft.payeeName}
            onChange={(e) =>
              onDraftChange({ ...draft, payeeName: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.payFilterStatus', '付款状态')}
          </span>
          <PaymentStatusSelect
            value={draft.executionStatus}
            onChange={(val) =>
              onDraftChange({ ...draft, executionStatus: val })
            }
          />
        </div>
        <PaymentFilterButtons
          onQuery={() => onAppliedChange({ ...draft, page: 1 })}
          onReset={reset}
        />
      </div>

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
        <>
          <GridTable
            minimum={1195}
            widths={[180, 139, 134, 218, 115, 97, 115, 84, 122]}
            alignRight={[4, 5, 6]}
            headers={[
              t('purchase.payColDocNo', '付款单号'),
              t('purchase.compColProblem', '来源问题单'),
              t('purchase.compColOrder', '关联原订单'),
              t('purchase.payColPayeeAccount', '收款对象 / 账号快照'),
              t('purchase.payColLocked', '锁定金额'),
              t('purchase.payColPaidShort', '已付'),
              t('purchase.payColRemainingShort', '未付'),
              t('purchase.payFilterStatus', '付款状态'),
              t('purchase.actions', '操作'),
            ]}
          >
            {rows.map((row) => (
              <tr key={String(row.id)}>
                <td className={styles.listTitle}>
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
                </td>
                <td className="whitespace-nowrap font-mono text-xs">
                  {row.sourceId != null && canProblemQuery ? (
                    <Link to={problemDetailPath(row.sourceId)}>
                      {row.problemNumber ||
                        row.sourceNumber ||
                        String(row.sourceId)}
                    </Link>
                  ) : (
                    row.problemNumber || row.sourceNumber || '—'
                  )}
                </td>
                <td className="whitespace-nowrap font-mono text-xs">
                  {row.orderId && canOrderQuery ? (
                    <Link to={orderDetailPath(row.orderId)}>
                      {row.orderNumber || String(row.orderId)}
                    </Link>
                  ) : (
                    row.orderNumber || '—'
                  )}
                </td>
                <td>
                  <div>{row.payeeName}</div>
                  {(row.accountName || row.bankName || row.accountNo) && (
                    <div className={`${styles.muted} font-mono text-xs`}>
                      {row.accountName || '—'} · {row.bankName || '—'} ·{' '}
                      {row.accountNo || '—'}
                    </div>
                  )}
                </td>
                <td className="quote-right whitespace-nowrap tabular-nums">
                  <strong>{cny(row.amount)}</strong>
                </td>
                <td className="quote-right whitespace-nowrap tabular-nums text-[var(--ant-color-success)]">
                  {cny(row.netPaidAmount)}
                </td>
                <td className="quote-right whitespace-nowrap tabular-nums">
                  {cny(row.remainingAmount)}
                </td>
                <td>
                  <PaymentExecutionStatusTag status={row.executionStatus} />
                </td>
                <td>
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
                </td>
              </tr>
            ))}
          </GridTable>
          <footer className={styles.listPager}>
            <span className={styles.muted}>
              {t('purchase.recordCount', '共 {count} 条', {
                count: query.data?.total ?? rows.length,
              })}
            </span>
            <Paginator
              page={applied.page}
              total={query.data?.total ?? rows.length}
              onChange={(nextPage) =>
                onAppliedChange({ ...applied, page: nextPage })
              }
            />
          </footer>
        </>
      )}
    </div>
  );
}
