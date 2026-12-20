import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input, Select } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  payableDetailPath,
  paymentDetailPath,
  paymentTypeLabelKey,
  purchaseDetailPath,
  reimbursementDetailPath,
  reimbursementPath,
  stageLabelKey,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';
import { problemDetailPath } from '@/pages/sales-manager/problem-order/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { payoutDetailPath } from '../../payouts/path';
import {
  emptyPaymentFilter,
  type PaymentTabFilter,
  paymentSourceTypes,
  uniquePaymentOrders,
} from '../paymentOrderFilters';
import {
  PaymentFilterButtons,
  PaymentOrderActions,
  PaymentStatusSelect,
} from './PaymentOrderParts';

export function PaymentOrderTable({
  query,
  tabKey,
  draft,
  applied,
  onDraftChange,
  onAppliedChange,
  permissions,
  onExecute,
  onResolve,
}: {
  query: UseQueryResult<Common.Page<Finance.PaymentOrder>>;
  tabKey: 'ALL' | 'EMPLOYEE';
  draft: PaymentTabFilter;
  applied: PaymentTabFilter;
  onDraftChange: (next: PaymentTabFilter) => void;
  onAppliedChange: (next: PaymentTabFilter) => void;
  permissions: {
    canPaymentList: boolean;
    canPaymentQuery: boolean;
    canExecutePay: boolean;
    canReimbQuery: boolean;
    canPurchaseQuery: boolean;
    canPayableQuery: boolean;
    canReadPayrollSource: boolean;
    canReadCommissionSource: boolean;
    canProblemQuery: boolean;
    canOrderQuery: boolean;
  };
  onExecute: (id: Finance.Id) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const {
    canPaymentList,
    canPaymentQuery,
    canExecutePay,
    canReimbQuery,
    canPurchaseQuery,
    canPayableQuery,
    canReadPayrollSource,
    canReadCommissionSource,
    canProblemQuery,
    canOrderQuery,
  } = permissions;
  const sourceTypeOptions = paymentSourceTypes.map((value) => ({
    value,
    label: p(paymentTypeLabelKey(value)),
  }));
  return (
    <div className={styles.listRows}>
      <div className={styles.filters}>
        <Input
          className="w-[210px] max-w-full"
          allowClear
          placeholder={p('payFilterKeyword')}
          value={draft.keyword}
          onChange={(e) => onDraftChange({ ...draft, keyword: e.target.value })}
          onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
        />
        <Input
          className="w-[170px] max-w-full"
          allowClear
          placeholder={p('payFilterPayee')}
          value={draft.payeeName}
          onChange={(e) =>
            onDraftChange({ ...draft, payeeName: e.target.value })
          }
          onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
        />
        {tabKey === 'ALL' && (
          <Select
            className="w-[160px]"
            allowClear
            placeholder={p('payFilterType')}
            value={draft.sourceType}
            options={sourceTypeOptions}
            onChange={(val) => onDraftChange({ ...draft, sourceType: val })}
          />
        )}
        <PaymentStatusSelect
          value={draft.executionStatus}
          onChange={(val) => onDraftChange({ ...draft, executionStatus: val })}
        />
        <PaymentFilterButtons
          onQuery={() => onAppliedChange({ ...draft, page: 1 })}
          onReset={() => {
            const clean = emptyPaymentFilter();
            onDraftChange(clean);
            onAppliedChange(clean);
          }}
        />
      </div>

      {!(tabKey === 'EMPLOYEE' ? canPaymentList : canPaymentQuery) ? (
        <div className="p-4">
          <Alert showIcon type="warning" title={p('noAccess')} />
        </div>
      ) : query.data?.records.length ? (
        <>
          <GridTable
            minimum={1020}
            alignRight={tabKey === 'EMPLOYEE' ? [4, 5, 6] : [3, 4, 5]}
            headers={
              tabKey === 'EMPLOYEE'
                ? [
                    p('payColDoc'),
                    p('reimbColDoc'),
                    p('filterPurchaseNumber'),
                    p('payColPayee'),
                    p('payColLocked'),
                    p('payColPaid'),
                    p('payColRemaining'),
                    p('status'),
                    p('actions'),
                  ]
                : [
                    p('payColDoc'),
                    p('payColPayee'),
                    p('payColSource'),
                    p('payColLocked'),
                    p('payColPaid'),
                    p('payColRemaining'),
                    p('status'),
                    p('actions'),
                  ]
            }
          >
            {uniquePaymentOrders(query.data.records).map((row) => {
              const reimbursementId =
                row.sourceType === 'REIMBURSEMENT' ? row.sourceId : null;
              const reimbursementNumber =
                row.sourceType === 'REIMBURSEMENT'
                  ? (row.reimbursementNumber ?? row.sourceNumber ?? null)
                  : null;
              const purchaseOrderId = row.purchaseOrderId;
              const payableNumber =
                row.payableNumber ??
                (row.sourceType === 'PURCHASE'
                  ? (row.purchaseNumber ?? row.sourceNumber)
                  : null);
              const purchaseNumber = row.purchaseNumber;
              const stage = row.paymentStage;
              return (
                <tr key={String(row.id)}>
                  <td className={styles.listTitle}>
                    <Link to={`${paymentDetailPath(row.id)}?from=${tabKey}`}>
                      {row.paymentNumber}
                    </Link>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          row.sourceType === 'REIMBURSEMENT'
                            ? 'bg-emerald-500'
                            : row.sourceType === 'COMPENSATION'
                              ? 'bg-amber-500'
                              : 'bg-blue-500'
                        }`}
                      />
                      {p(paymentTypeLabelKey(row.sourceType))}
                      {stage ? ` · ${p(stageLabelKey(stage))}` : ''}
                    </span>
                  </td>

                  {tabKey === 'EMPLOYEE' ? (
                    <>
                      <td>
                        {reimbursementId && canReimbQuery ? (
                          <Link to={reimbursementDetailPath(reimbursementId)}>
                            {reimbursementNumber || reimbursementId}
                          </Link>
                        ) : (
                          reimbursementNumber || '—'
                        )}
                      </td>
                      <td>
                        {purchaseOrderId && canPurchaseQuery ? (
                          <Link to={purchaseDetailPath(purchaseOrderId)}>
                            {purchaseNumber || purchaseOrderId}
                          </Link>
                        ) : (
                          purchaseNumber || '—'
                        )}
                      </td>
                      <td>{row.payeeName}</td>
                    </>
                  ) : (
                    <>
                      <td>{row.payeeName}</td>
                      <td>
                        <div className="grid gap-0.5">
                          {row.sourceType === 'REIMBURSEMENT' ? (
                            <div>
                              {reimbursementId && canReimbQuery ? (
                                <Link
                                  to={reimbursementDetailPath(reimbursementId)}
                                >
                                  {reimbursementNumber || reimbursementId}
                                </Link>
                              ) : (
                                reimbursementNumber || '—'
                              )}
                            </div>
                          ) : row.sourceType === 'PURCHASE' ? (
                            <div>
                              {purchaseOrderId && canPayableQuery ? (
                                <Link to={payableDetailPath(purchaseOrderId)}>
                                  {payableNumber ||
                                    purchaseNumber ||
                                    purchaseOrderId}
                                </Link>
                              ) : (
                                payableNumber || '—'
                              )}
                            </div>
                          ) : row.sourceType === 'PAYROLL' ||
                            row.sourceType === 'COMMISSION' ? (
                            <div>
                              {row.sourceId != null &&
                              ((row.sourceType === 'PAYROLL' &&
                                canReadPayrollSource) ||
                                (row.sourceType === 'COMMISSION' &&
                                  canReadCommissionSource)) ? (
                                <Link
                                  to={payoutDetailPath(
                                    row.sourceType,
                                    row.sourceId,
                                  )}
                                >
                                  {row.sourceNumber || String(row.sourceId)}
                                </Link>
                              ) : (
                                row.sourceNumber || '—'
                              )}
                            </div>
                          ) : row.sourceType === 'COMPENSATION' ? (
                            <>
                              <div>
                                {row.sourceId != null && canProblemQuery ? (
                                  <Link to={problemDetailPath(row.sourceId)}>
                                    {row.problemNumber ||
                                      row.sourceNumber ||
                                      String(row.sourceId)}
                                  </Link>
                                ) : (
                                  row.problemNumber || row.sourceNumber || '—'
                                )}
                              </div>
                              {row.orderNumber && (
                                <div className={styles.muted}>
                                  {row.orderId && canOrderQuery ? (
                                    <Link to={orderDetailPath(row.orderId)}>
                                      {row.orderNumber}
                                    </Link>
                                  ) : (
                                    row.orderNumber
                                  )}
                                </div>
                              )}
                            </>
                          ) : (
                            <div>{row.sourceNumber || '—'}</div>
                          )}
                          {purchaseNumber && (
                            <div className={styles.muted}>
                              {purchaseOrderId && canPurchaseQuery ? (
                                <Link to={purchaseDetailPath(purchaseOrderId)}>
                                  {purchaseNumber}
                                </Link>
                              ) : (
                                purchaseNumber
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </>
                  )}

                  <td className="quote-right">
                    <strong>{cny(row.amount)}</strong>
                  </td>
                  <td className="quote-right">{cny(row.netPaidAmount)}</td>
                  <td className="quote-right">{cny(row.remainingAmount)}</td>
                  <td>
                    <PaymentExecutionStatusTag status={row.executionStatus} />
                  </td>
                  <td>
                    <PaymentOrderActions
                      row={row}
                      fromTab={tabKey}
                      canExecutePay={canExecutePay}
                      requirePositiveRemaining
                      blockedFallback={p('payPaused')}
                      onExecute={onExecute}
                      onResolve={onResolve}
                    />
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
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={tabKey === 'EMPLOYEE' ? p('payEmpEmpty') : p('empty')}
          />
          {tabKey === 'EMPLOYEE' && canReimbQuery && (
            <Button onClick={() => history.push(reimbursementPath)}>
              {p('goReimbursements')}
            </Button>
          )}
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
