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
  paymentDetailPath,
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
  paymentBusinessTypeKey,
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
    canReadPayrollSource,
    canReadCommissionSource,
    canProblemQuery,
    canOrderQuery,
  } = permissions;
  const sourceTypeOptions = paymentSourceTypes.map((value) => ({
    value,
    label: p(paymentBusinessTypeKey(value)),
  }));
  const hasFilter = Boolean(
    applied.keyword ||
      applied.payeeName ||
      applied.sourceType ||
      applied.executionStatus,
  );
  const partyRoleKey = (sourceType: Finance.PaymentSourceType) => {
    if (sourceType === 'PURCHASE') return p('payPartySupplier');
    if (sourceType === 'REIMBURSEMENT') return p('payPartyEmployee');
    if (sourceType === 'COMPENSATION') return p('payPartyCompensation');
    if (sourceType === 'PAYROLL') return p('payPartyPayroll');
    return p('payPartyCommission');
  };
  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <div className={styles.filters}>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p(
              tabKey === 'EMPLOYEE'
                ? 'payEmpFilterKeyword'
                : 'payFilterKeyword',
            )}
          </span>
          <Input
            style={{ width: 210, maxWidth: '100%' }}
            allowClear
            placeholder={p(
              tabKey === 'EMPLOYEE'
                ? 'payEmpFilterKeyword'
                : 'payFilterKeywordPlaceholder',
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
            {p(tabKey === 'EMPLOYEE' ? 'payEmpFilterPayee' : 'payFilterPayee')}
          </span>
          <Input
            style={{ width: 170, maxWidth: '100%' }}
            allowClear
            placeholder={p(
              tabKey === 'EMPLOYEE'
                ? 'payEmpFilterPayee'
                : 'payFilterPayeePlaceholder',
            )}
            value={draft.payeeName}
            onChange={(e) =>
              onDraftChange({ ...draft, payeeName: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        {tabKey === 'ALL' && (
          <div className="grid gap-1.5">
            <span className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('payFilterType')}
            </span>
            <Select
              style={{ width: 160 }}
              allowClear
              aria-label={p('payFilterType')}
              placeholder={p('payFilterType')}
              value={draft.sourceType}
              options={sourceTypeOptions}
              onChange={(val) => onDraftChange({ ...draft, sourceType: val })}
            />
          </div>
        )}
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
            minimum={tabKey === 'EMPLOYEE' ? 1239 : 1328}
            widths={
              tabKey === 'EMPLOYEE'
                ? [211, 192, 157, 80, 115, 115, 115, 132, 122]
                : [212, 196, 192, 128, 128, 128, 132, 212]
            }
            alignRight={tabKey === 'EMPLOYEE' ? [4, 5, 6] : [3, 4, 5]}
            headers={
              tabKey === 'EMPLOYEE'
                ? [
                    p('payColDocNo'),
                    p('payColSourceReimb'),
                    p('payColSourcePurchase'),
                    p('payEmpFilterPayee'),
                    p('payColLocked'),
                    p('payColPaidShort'),
                    p('payColRemainingShort'),
                    p('payFilterStatus'),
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
                    {tabKey === 'ALL' && (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-[var(--ant-color-text-secondary)]">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            row.sourceType === 'REIMBURSEMENT'
                              ? 'bg-emerald-500'
                              : row.sourceType === 'COMPENSATION'
                                ? 'bg-amber-500'
                                : row.sourceType === 'PURCHASE'
                                  ? 'bg-blue-500'
                                  : 'bg-violet-500'
                          }`}
                        />
                        {p(paymentBusinessTypeKey(row.sourceType))}
                        {stage
                          ? ` · ${p(stageLabelKey(stage))}`
                          : row.sourceType === 'PAYROLL' ||
                              row.sourceType === 'COMMISSION'
                            ? ` · ${p('payActionFullPay')}`
                            : ''}
                      </span>
                    )}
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
                      <td className="whitespace-nowrap">{row.payeeName}</td>
                    </>
                  ) : (
                    <>
                      <td>
                        <div className="break-words">{row.payeeName}</div>
                        <div className={`${styles.muted} text-xs`}>
                          {partyRoleKey(row.sourceType)}
                        </div>
                      </td>
                      <td>
                        <div className="grid gap-0.5 whitespace-nowrap">
                          {row.sourceType === 'REIMBURSEMENT' ? (
                            <>
                              <div>
                                {reimbursementId && canReimbQuery ? (
                                  <Link
                                    to={reimbursementDetailPath(
                                      reimbursementId,
                                    )}
                                  >
                                    {reimbursementNumber || reimbursementId}
                                  </Link>
                                ) : (
                                  reimbursementNumber || '—'
                                )}
                              </div>
                              {purchaseNumber && (
                                <div className={styles.muted}>
                                  {p('paySourcePurchaseLabel')}{' '}
                                  {purchaseOrderId && canPurchaseQuery ? (
                                    <Link
                                      to={purchaseDetailPath(purchaseOrderId)}
                                    >
                                      {purchaseNumber}
                                    </Link>
                                  ) : (
                                    purchaseNumber
                                  )}
                                </div>
                              )}
                            </>
                          ) : row.sourceType === 'PURCHASE' ? (
                            <>
                              <div>
                                {purchaseOrderId && canPurchaseQuery ? (
                                  <Link
                                    to={purchaseDetailPath(purchaseOrderId)}
                                  >
                                    {purchaseNumber ||
                                      payableNumber ||
                                      purchaseOrderId}
                                  </Link>
                                ) : (
                                  purchaseNumber || payableNumber || '—'
                                )}
                              </div>
                              <div className={styles.muted}>
                                {row.orderNumber ? (
                                  <>
                                    {p('paySourceOrderLabel')}{' '}
                                    {row.orderId && canOrderQuery ? (
                                      <Link to={orderDetailPath(row.orderId)}>
                                        {row.orderNumber}
                                      </Link>
                                    ) : (
                                      row.orderNumber
                                    )}
                                  </>
                                ) : (
                                  p('payNoLinkedOrder')
                                )}
                              </div>
                            </>
                          ) : row.sourceType === 'PAYROLL' ||
                            row.sourceType === 'COMMISSION' ? (
                            <>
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
                              <div className={styles.muted}>
                                {p(
                                  row.sourceType === 'PAYROLL'
                                    ? 'payTabPayroll'
                                    : 'payTabCommission',
                                )}
                              </div>
                            </>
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
                                  {p('paySourceProblemOrderLabel')}{' '}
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
                        </div>
                      </td>
                    </>
                  )}

                  <td className="quote-right whitespace-nowrap">
                    <strong>{cny(row.amount)}</strong>
                  </td>
                  <td className="quote-right whitespace-nowrap">
                    {cny(row.netPaidAmount)}
                  </td>
                  <td className="quote-right whitespace-nowrap">
                    {cny(row.remainingAmount)}
                  </td>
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
            description={p(
              tabKey === 'EMPLOYEE'
                ? hasFilter
                  ? 'payEmpNoMatch'
                  : 'payEmpEmpty'
                : hasFilter
                  ? 'payAllNoMatch'
                  : 'payAllEmptyTitle',
            )}
          />
          {hasFilter ? (
            <Button
              onClick={() => {
                const clean = emptyPaymentFilter();
                onDraftChange(clean);
                onAppliedChange(clean);
              }}
            >
              {p('reset')}
            </Button>
          ) : tabKey === 'EMPLOYEE' ? (
            <>
              <span className={`${styles.muted} text-center`}>
                {p('payEmpEmptyHint')}
              </span>
              {canReimbQuery && (
                <Button onClick={() => history.push(reimbursementPath)}>
                  {p('goReimbursements')}
                </Button>
              )}
            </>
          ) : (
            <span className={`${styles.muted} text-center`}>
              {p('payAllEmptyHint')}
            </span>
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
