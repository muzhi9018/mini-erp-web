import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Input, Select, Tag, Tooltip } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { cny } from '@/pages/finance-manager/shared';
import {
  payableDetailPath,
  purchasePath,
  usePurchaseText,
  WriteoffStatusTag,
} from '@/pages/purchase-manager/shared/ui';
import {
  emptyPayableFilter,
  type PayableTabFilter,
} from '../paymentOrderFilters';

export function SupplierPayablesTab({
  query,
  draft,
  applied,
  onDraftChange,
  onAppliedChange,
  canPayableQuery,
  canPurchaseQuery,
  canExecutePay,
  onExecute,
  onPickPayments,
  onResolve,
}: {
  query: UseQueryResult<Common.Page<Finance.PurchasePayable>>;
  draft: PayableTabFilter;
  applied: PayableTabFilter;
  onDraftChange: (next: PayableTabFilter) => void;
  onAppliedChange: (next: PayableTabFilter) => void;
  canPayableQuery: boolean;
  canPurchaseQuery: boolean;
  canExecutePay: boolean;
  onExecute: (id: Finance.Id) => void;
  onPickPayments: (payments: Finance.PaymentOrder[]) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const hasFilter = Boolean(
    applied.keyword || applied.supplierName || applied.writeoffStatus,
  );
  const reset = () => {
    const clean = emptyPayableFilter();
    onDraftChange(clean);
    onAppliedChange(clean);
  };

  const handlePayableExecuteClick = (payable: Finance.PurchasePayable) => {
    const executable = (payable.executableSupplierPayments ?? []).filter(
      (item) => item.sourceType === 'PURCHASE' && item.executable,
    );
    if (executable.length === 1) {
      onExecute(executable[0].id);
    } else if (executable.length >= 2) {
      onPickPayments(executable);
    }
  };

  const payableBlockedReason = (payable: Finance.PurchasePayable) => {
    if (payable.status === 'VOIDED' || payable.writeoffStatus === 'VOIDED') {
      return p('writeoffVoided');
    }
    if (payable.writeoffStatus === 'SETTLED') {
      return p('writeoffPayableSettled');
    }
    if (payable.hasPendingChange) return p('payPaused');
    if (payable.hasUnknownPayment) return p('unknownBlockPayHint');
    return p('noExecutableSupplierPayment');
  };

  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <div className={styles.filters}>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('payableFilterKeyword')}
          </span>
          <Input
            style={{ width: 210, maxWidth: '100%' }}
            allowClear
            aria-label={p('payableFilterKeyword')}
            placeholder={p('payableFilterKeywordPlaceholder')}
            value={draft.keyword}
            onChange={(e) =>
              onDraftChange({ ...draft, keyword: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('payableFilterSupplier')}
          </span>
          <Input
            style={{ width: 180, maxWidth: '100%' }}
            allowClear
            aria-label={p('payableFilterSupplier')}
            placeholder={p('payableFilterSupplierPlaceholder')}
            value={draft.supplierName}
            onChange={(e) =>
              onDraftChange({ ...draft, supplierName: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('payableFilterStatus')}
          </span>
          <Select
            style={{ width: 150 }}
            allowClear
            aria-label={p('payableFilterStatus')}
            placeholder={p('reimbFilterStatusAll')}
            value={draft.writeoffStatus}
            options={[
              { value: 'UNPAID', label: p('writeoffPayableUnpaid') },
              { value: 'PARTIAL', label: p('writeoffPayablePartial') },
              { value: 'SETTLED', label: p('writeoffPayableSettled') },
            ]}
            onChange={(val) => onDraftChange({ ...draft, writeoffStatus: val })}
          />
        </div>
        <Button
          type="primary"
          onClick={() => onAppliedChange({ ...draft, page: 1 })}
        >
          {p('query')}
        </Button>
        <Button onClick={reset}>{p('reset')}</Button>
      </div>

      {!canPayableQuery ? (
        <div className="p-4">
          <Alert showIcon type="warning" title={p('noAccess')} />
        </div>
      ) : query.data?.records.length ? (
        <>
          <GridTable
            minimum={1175}
            widths={[180, 136, 128, 128, 128, 128, 96, 251]}
            alignRight={[2, 3, 4, 5]}
            headers={[
              p('payableColDoc'),
              p('payableColSupplier'),
              p('payableColTotal'),
              p('payableColPaid'),
              p('payableColUnpaid'),
              p('payableColPlanned'),
              p('status'),
              p('actions'),
            ]}
          >
            {query.data.records.map((row) => {
              const executable = (row.executableSupplierPayments ?? []).filter(
                (item) => item.sourceType === 'PURCHASE' && item.executable,
              );
              const unknownPay = (row.payments ?? []).find(
                (item) =>
                  item.sourceType === 'PURCHASE' && item.hasUnknownTransaction,
              );
              return (
                <tr key={String(row.purchaseOrderId)}>
                  <td className={styles.listTitle}>
                    <Link
                      className="whitespace-nowrap"
                      to={payableDetailPath(row.purchaseOrderId)}
                    >
                      {row.payableNumber}
                    </Link>
                  </td>
                  <td>
                    <div className="whitespace-nowrap">
                      {row.supplierName || '—'}
                    </div>
                  </td>
                  <td className="quote-right">
                    <strong>{cny(row.totalAmount)}</strong>
                  </td>
                  <td className="quote-right">{cny(row.paidAmount)}</td>
                  <td className="quote-right">{cny(row.unpaidAmount)}</td>
                  <td className="quote-right">
                    {cny(row.plannedWriteoffAmount)}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <WriteoffStatusTag
                        status={row.writeoffStatus}
                        mode="payable"
                      />
                      {row.hasPendingChange && (
                        <Tag color="orange">{p('revPendingChange')}</Tag>
                      )}
                      {row.hasUnknownPayment && (
                        <Tag color="orange">{p('payUnknown')}</Tag>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <Button
                        type="link"
                        size="small"
                        onClick={() =>
                          history.push(payableDetailPath(row.purchaseOrderId))
                        }
                      >
                        {p('viewWriteoffDetail')}
                      </Button>
                      {canExecutePay && unknownPay && (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => onResolve(unknownPay.id)}
                        >
                          {p('reimbActionResolveUnknown')}
                        </Button>
                      )}
                      {canExecutePay && !unknownPay && (
                        <Tooltip
                          title={
                            executable.length === 0
                              ? payableBlockedReason(row)
                              : undefined
                          }
                        >
                          <span>
                            <Button
                              type="link"
                              size="small"
                              disabled={executable.length === 0}
                              onClick={() => handlePayableExecuteClick(row)}
                            >
                              {p('reimbActionPay')}
                            </Button>
                          </span>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </GridTable>
          <footer className={styles.listPager}>
            <span className={styles.muted}>
              {p('recordCount', { count: query.data.total })}
            </span>
            <Paginator
              page={applied.page}
              total={query.data.total}
              onChange={(nextPage) =>
                onAppliedChange({ ...applied, page: nextPage })
              }
            />
          </footer>
        </>
      ) : query.data ? (
        <div className="grid justify-items-center gap-3 py-10">
          <p className={`${styles.muted} m-0 text-center`}>
            {p(hasFilter ? 'payableNoMatch' : 'payableEmptyTitle')}
          </p>
          <span className={`${styles.muted} text-center`}>
            {p(hasFilter ? 'payableNoMatchHint' : 'payableEmptyHint')}
          </span>
          {hasFilter ? (
            <Button onClick={reset}>{p('reset')}</Button>
          ) : canPurchaseQuery ? (
            <Button onClick={() => history.push(purchasePath)}>
              {p('payGoPurchases')}
            </Button>
          ) : null}
        </div>
      ) : (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
        />
      )}
    </div>
  );
}
