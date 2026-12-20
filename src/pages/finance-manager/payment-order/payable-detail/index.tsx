import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Progress, Tooltip } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cny, toCents } from '@/pages/finance-manager/shared';
import {
  InvoiceStatusTag,
  PaymentExecutionStatusTag,
  paymentDetailPath,
  paymentKindLabelKey,
  paymentPath,
  purchaseDetailPath,
  termLabelKey,
  usePurchaseText,
  WriteoffStatusTag,
} from '@/pages/purchase-manager/shared/ui';
import { getPurchasePayable } from '@/services/finance/paymentOrder';
import ExecutePaymentModal from '../ExecutePaymentModal';
import SelectSupplierPaymentModal from '../SelectSupplierPaymentModal';
import UnknownResolveModal from '../UnknownResolveModal';

export default function PayableDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return <PayableDetailContent key={`${scopeKey}-${id}`} id={id} />;
}

function PayableDetailContent({ id }: { id: string }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const refreshFinance = useFinanceRefresh();

  const [execPaymentId, setExecPaymentId] = useState<Purchase.Id>();
  const [resolvePaymentId, setResolvePaymentId] = useState<Purchase.Id>();
  const [pickingPayments, setPickingPayments] =
    useState<Finance.PaymentOrder[]>();

  const detailQuery = useQuery({
    queryKey: ['purchase-payable', id],
    queryFn: () => getPurchasePayable(id),
    enabled: Boolean(id),
    retry: false,
  });

  const payable = detailQuery.data;
  const backUrl = `${paymentPath}?tab=SUPPLIER`;

  const onActionDone = () => {
    setExecPaymentId(undefined);
    setResolvePaymentId(undefined);
    setPickingPayments(undefined);
    refreshFinance(['account', 'ledger', 'purchase']);
  };

  if (!payable) {
    return (
      <WorkspacePage
        title={p('payableDetailTitle')}
        actions={
          <Button onClick={() => history.push(backUrl)}>{p('back')}</Button>
        }
      >
        <QueryStatus
          pending={detailQuery.isPending}
          error={detailQuery.error}
          retry={() => detailQuery.refetch()}
        />
      </WorkspacePage>
    );
  }

  const canExecutePay =
    financeWriter && hasPermission('finance-manager:payment-order:execute');
  const canPurchaseQuery = hasPermission(
    'purchase-manager:purchase-order:query',
  );

  const executableSupplier = (payable.executableSupplierPayments ?? []).filter(
    (item) => item.sourceType === 'PURCHASE' && item.executable,
  );
  const unknownSupplier = (payable.payments ?? []).find(
    (item) => item.sourceType === 'PURCHASE' && item.hasUnknownTransaction,
  );

  const totalCents = toCents(payable.totalAmount) ?? 0n;
  const paidCents = toCents(payable.paidAmount) ?? 0n;
  const percent =
    totalCents > 0n
      ? Math.min(100, Number((paidCents * 100n) / totalCents))
      : 0;
  const advCents = toCents(payable.advanceAmount) ?? 0n;
  const advPercent =
    totalCents > 0n ? Math.min(100, Number((advCents * 100n) / totalCents)) : 0;
  const dirPercent = totalCents > 0n ? Math.max(0, 100 - advPercent) : 0;

  return (
    <WorkspacePage
      title={payable.payableNumber}
      subtitle={`${payable.supplierName || '—'} · ${payable.purchaseNumber || ''}`}
      badge={
        <WriteoffStatusTag status={payable.writeoffStatus} mode="payable" />
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(backUrl)}>{p('back')}</Button>
          {canPurchaseQuery && (
            <Button
              onClick={() =>
                history.push(purchaseDetailPath(payable.purchaseOrderId))
              }
            >
              {p('filterPurchaseNumber')}：{payable.purchaseNumber}
            </Button>
          )}
          {canExecutePay && unknownSupplier && (
            <Button
              type="primary"
              onClick={() => setResolvePaymentId(unknownSupplier.id)}
            >
              {p('reimbActionResolveUnknown')}
            </Button>
          )}
          {canExecutePay && !unknownSupplier && (
            <Tooltip
              title={
                executableSupplier.length === 0
                  ? payable.hasPendingChange
                    ? p('payPaused')
                    : p('noExecutableSupplierPayment')
                  : undefined
              }
            >
              <Button
                type="primary"
                disabled={executableSupplier.length === 0}
                onClick={() => {
                  if (executableSupplier.length === 1) {
                    setExecPaymentId(executableSupplier[0].id);
                  } else if (executableSupplier.length >= 2) {
                    setPickingPayments(executableSupplier);
                  }
                }}
              >
                {p('reimbActionPay')}
              </Button>
            </Tooltip>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payableColTotal')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(payable.totalAmount)}
            </div>
            <div className="mt-2">
              <Progress percent={percent} size="small" />
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payableColPaid')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {cny(payable.paidAmount)}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payableColUnpaid')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {cny(payable.unpaidAmount)}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payableColPlanned')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(payable.plannedWriteoffAmount)}
            </div>
          </div>
        </div>

        {payable.hasPendingChange && (
          <Alert showIcon type="warning" title={p('payPaused')} />
        )}
        {payable.hasUnknownPayment && (
          <Alert showIcon type="warning" title={p('unknownBlockPayHint')} />
        )}
        {payable.writeoffStatus === 'SETTLED' && (
          <Alert showIcon type="success" title={p('writeoffPayableSettled')} />
        )}

        <Panel title={p('payableCompositionCard')}>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('filterPurchaseNumber')}
              </dt>
              <dd className="m-0">
                {canPurchaseQuery ? (
                  <Link to={purchaseDetailPath(payable.purchaseOrderId)}>
                    {payable.purchaseNumber || payable.purchaseOrderId}
                  </Link>
                ) : (
                  payable.purchaseNumber || '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('payableColSupplier')}
              </dt>
              <dd className="m-0 font-medium">{payable.supplierName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('supplierPaymentTerm')}
              </dt>
              <dd className="m-0">
                {payable.directAmount > 0
                  ? p(termLabelKey(payable.paymentTerm))
                  : p('advanceFull')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('progressInvoice')}
              </dt>
              <dd className="m-0">
                <InvoiceStatusTag status={payable.invoiceStatus} />
              </dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-[var(--ant-color-border-secondary)] pt-3">
            <div className="mb-2 flex h-2.5 overflow-hidden rounded-full bg-black/5">
              {advPercent > 0 && (
                <div
                  className="bg-emerald-500"
                  style={{ width: `${advPercent}%` }}
                />
              )}
              {dirPercent > 0 && (
                <div
                  className="bg-blue-500"
                  style={{ width: `${dirPercent}%` }}
                />
              )}
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span>
                {p('splitSummaryEmployee')}：{cny(payable.advanceAmount)}（
                {p('kpiPaidEmployee')} {cny(payable.companyReimbursedAmount)}）
              </span>
              <span>
                {p('splitSummaryDirect')}：{cny(payable.directAmount)}（
                {p('kpiPaidSupplier')} {cny(payable.companyDirectPaidAmount)}）
              </span>
              <span>
                {p('supplierCumulativeReceived')}：
                <strong>{cny(payable.supplierCumulativeReceived)}</strong>
              </span>
            </div>
          </div>
        </Panel>

        <Panel title={p('payableLinkedPaymentsCard')}>
          <div className="mt-3">
            {payable.payments?.length ? (
              <GridTable
                minimum={880}
                alignRight={[3, 4, 5]}
                headers={[
                  p('payColDoc'),
                  p('scheduleStage'),
                  p('payColPayee'),
                  p('plannedWriteoff'),
                  p('actualWriteoff'),
                  p('payColRemaining'),
                  p('status'),
                  p('actions'),
                ]}
              >
                {payable.payments.map((pay) => (
                  <tr key={String(pay.id)}>
                    <td className={styles.listTitle}>
                      <Link to={`${paymentDetailPath(pay.id)}?from=SUPPLIER`}>
                        {pay.paymentNumber}
                      </Link>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            pay.sourceType === 'REIMBURSEMENT'
                              ? 'bg-emerald-500'
                              : 'bg-blue-500'
                          }`}
                        />
                        {p(paymentKindLabelKey(pay))}
                      </span>
                    </td>
                    <td>{pay.payeeName}</td>
                    <td className="quote-right">{cny(pay.amount)}</td>
                    <td className="quote-right">{cny(pay.netPaidAmount)}</td>
                    <td className="quote-right">{cny(pay.remainingAmount)}</td>
                    <td>
                      <PaymentExecutionStatusTag status={pay.executionStatus} />
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <Button
                          type="link"
                          size="small"
                          onClick={() =>
                            history.push(
                              `${paymentDetailPath(pay.id)}?from=SUPPLIER`,
                            )
                          }
                        >
                          {p('detail')}
                        </Button>
                        {canExecutePay &&
                          pay.sourceType === 'PURCHASE' &&
                          pay.hasUnknownTransaction && (
                            <Button
                              type="link"
                              size="small"
                              onClick={() => setResolvePaymentId(pay.id)}
                            >
                              {p('reimbActionResolveUnknown')}
                            </Button>
                          )}
                        {canExecutePay &&
                          pay.sourceType === 'PURCHASE' &&
                          !pay.hasUnknownTransaction &&
                          pay.executable && (
                            <Button
                              type="link"
                              size="small"
                              onClick={() => setExecPaymentId(pay.id)}
                            >
                              {p('reimbActionPay')}
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </GridTable>
            ) : (
              <p className={styles.muted}>{p('empty')}</p>
            )}
          </div>
        </Panel>
      </div>

      {pickingPayments && (
        <SelectSupplierPaymentModal
          payments={pickingPayments}
          onCancel={() => setPickingPayments(undefined)}
          onConfirm={(pid) => {
            setPickingPayments(undefined);
            setExecPaymentId(pid);
          }}
        />
      )}
      {execPaymentId && (
        <ExecutePaymentModal
          paymentId={execPaymentId}
          onCancel={() => setExecPaymentId(undefined)}
          onSaved={onActionDone}
        />
      )}
      {resolvePaymentId && (
        <UnknownResolveModal
          paymentId={resolvePaymentId}
          onCancel={() => setResolvePaymentId(undefined)}
          onSaved={onActionDone}
        />
      )}
    </WorkspacePage>
  );
}
