import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  paymentDetailPath,
  usePurchaseText,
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
  const p = usePurchaseText();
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
            {p('compFilterPlaceholder')}
          </span>
          <Input
            style={{ width: 220, maxWidth: '100%' }}
            allowClear
            aria-label={p('compFilterPlaceholder')}
            placeholder={p('compFilterPlaceholder')}
            value={draft.keyword}
            onChange={(e) =>
              onDraftChange({ ...draft, keyword: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('payFilterPayee')}
          </span>
          <Input
            style={{ width: 170, maxWidth: '100%' }}
            allowClear
            aria-label={p('payFilterPayee')}
            placeholder={p('payFilterPayee')}
            value={draft.payeeName}
            onChange={(e) =>
              onDraftChange({ ...draft, payeeName: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('payFilterStatus')}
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
        <Alert showIcon type="warning" title={p('payPayoutNoPermission')} />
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
            description={p(hasFilter ? 'empty' : 'compTabEmpty')}
          >
            {hasFilter ? (
              <Button onClick={reset}>{p('reset')}</Button>
            ) : canProblemQuery ? (
              <Button type="primary" onClick={() => history.push(problemPath)}>
                {p('compGoProblemList')}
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
              p('payColDocNo'),
              p('compColProblem'),
              p('compColOrder'),
              p('payColPayeeAccount'),
              p('payColLocked'),
              p('payColPaidShort'),
              p('payColRemainingShort'),
              p('payFilterStatus'),
              p('actions'),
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
                    {p(paymentBusinessTypeKey(row.sourceType))}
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
                    blockedFallback={p('compPausedHint')}
                    onExecute={onExecute}
                    onResolve={onResolve}
                  />
                </td>
              </tr>
            ))}
          </GridTable>
          <footer className={styles.listPager}>
            <span className={styles.muted}>
              {p('recordCount', {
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
