import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Button, Progress } from 'antd';
import { useEffect, useState } from 'react';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { payoutDetailPath } from '@/pages/finance-manager/payouts/path';
import {
  EmployeePayoutTable,
  PayoutChangeTimeline,
  PayoutTransactionsTable,
} from '@/pages/finance-manager/payouts/shared';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cny, toCents } from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import {
  ChangeTimeline,
  PaymentExecutionStatusTag,
  payableDetailPath,
  paymentPath,
  purchaseDetailPath,
  reimbursementDetailPath,
  stageLabelKey,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';
import {
  ProblemChangeTimeline,
  problemDetailPath,
} from '@/pages/sales-manager/problem-order/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import {
  getPaymentOrder,
  listPaymentOrderChanges,
} from '@/services/finance/paymentOrder';
import { getProblemPayments } from '@/services/sales/salesOrderProblem';
import { PaymentBanner } from '../components/PaymentBanner';
import ExecutePaymentModal from '../ExecutePaymentModal';
import { paymentBusinessTypeKey } from '../paymentOrderFilters';
import UnknownResolveModal from '../UnknownResolveModal';

export default function PaymentDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return (
    <PaymentDetailContent
      key={`${scopeKey}-${id}`}
      id={id}
      scopeKey={scopeKey}
    />
  );
}

function mapSnapshot(
  value?: Record<string, unknown> | null,
): Finance.PersonnelPayoutSnapshot | null {
  if (!value) return null;
  const numeric = (key: string) => {
    const raw = value[key];
    if (typeof raw === 'number') return raw;
    if (raw != null && Number.isFinite(Number(raw))) return Number(raw);
    return undefined;
  };
  return {
    amount: numeric('totalAmount'),
    paymentState: typeof value.status === 'string' ? value.status : undefined,
    reason: typeof value.reason === 'string' ? value.reason : undefined,
  };
}

function mapPersonnelChange(
  entry: Purchase.PurchaseChange,
): Finance.PersonnelPayoutChange {
  return {
    id: entry.id,
    gmtCreate: entry.gmtCreate,
    action: entry.action as Finance.PersonnelPayoutAction,
    operatorRoleCode: entry.operatorRoleCode,
    operatorName: entry.operatorName,
    beforeData: mapSnapshot(entry.beforeData),
    afterData: mapSnapshot(entry.afterData),
  };
}

function PaymentDetailContent({
  id,
  scopeKey,
}: {
  id: string;
  scopeKey: string;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const refreshFinance = useFinanceRefresh();
  const client = useQueryClient();
  const fromTab = new URLSearchParams(window.location.search).get('from');

  const [paying, setPaying] = useState(false);
  const [resolving, setResolving] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['payment-order', scopeKey, id],
    queryFn: () => getPaymentOrder(id),
    enabled: Boolean(id),
    retry: false,
  });

  const changesQuery = useQuery({
    queryKey: ['payment-order-changes', scopeKey, id],
    queryFn: () => listPaymentOrderChanges(id, 1, 50),
    enabled: Boolean(id),
    retry: false,
  });

  const canAccountOptions =
    financeWriter &&
    (hasPermission('finance-manager:company-account:query') ||
      hasPermission('finance-manager:company-account:balance-query') ||
      hasPermission('finance-manager:fund-transaction:query'));
  const canBalance =
    financeWriter &&
    hasPermission('finance-manager:company-account:balance-query');

  const accountsQuery = useCompanyAccountOptions('PAYMENT', {
    scopeKey,
    enabled: canAccountOptions,
  });
  const accountTitleById = new Map(
    (canAccountOptions ? (accountsQuery.data ?? []) : []).map((a) => [
      String(a.id),
      a.title,
    ]),
  );

  const backUrl = fromTab ? `${paymentPath}?tab=${fromTab}` : paymentPath;
  const payment = detailQuery.data;

  const onActionDone = () => {
    setPaying(false);
    setResolving(false);
    refreshFinance(['account', 'ledger', 'purchase', 'problem']);
  };

  const canProblemQuery = hasPermission(
    'sales-manager:sales-order-problem:query',
  );
  const canOrderQuery =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const isCompensation = payment?.sourceType === 'COMPENSATION';
  const problemPaymentsQuery = useQuery({
    queryKey: ['sales-order-problem-payments', scopeKey, payment?.sourceId],
    queryFn: () => getProblemPayments(payment?.sourceId as Sales.Id),
    enabled: isCompensation && canProblemQuery && Boolean(payment?.sourceId),
    retry: false,
  });
  useEffect(() => {
    if (canProblemQuery || !isCompensation || !payment?.sourceId) return;
    const queryKey = [
      'sales-order-problem-payments',
      scopeKey,
      payment.sourceId,
    ];
    void client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
  }, [canProblemQuery, client, isCompensation, payment?.sourceId, scopeKey]);

  if (!payment) {
    return (
      <WorkspacePage
        title={p('paymentDetailTitle')}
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
  const canReimbQuery = hasPermission(
    'finance-manager:reimbursement-order:query',
  );
  const canPayableQuery = hasPermission('finance-manager:payment-order:query');
  const personnel =
    payment.sourceType === 'PAYROLL' || payment.sourceType === 'COMMISSION';
  const compensation = payment.sourceType === 'COMPENSATION';
  const canReadPayrollSource =
    financeWriter && hasPermission('finance-manager:sales-payroll:query');
  const canReadCommissionSource =
    financeWriter && hasPermission('finance-manager:agent-payout:query');
  const canReadSource =
    payment.sourceType === 'PAYROLL'
      ? canReadPayrollSource
      : payment.sourceType === 'COMMISSION'
        ? canReadCommissionSource
        : false;

  const stage = payment.paymentStage;
  const reimbursementId =
    payment.sourceType === 'REIMBURSEMENT' ? payment.sourceId : null;
  const reimbursementNumber =
    payment.sourceType === 'REIMBURSEMENT'
      ? (payment.reimbursementNumber ?? payment.sourceNumber ?? null)
      : null;
  const purchaseOrderId = payment.purchaseOrderId ?? null;
  const payableNumber =
    payment.payableNumber ??
    payment.purchaseNumber ??
    (payment.sourceType === 'PURCHASE' ? payment.sourceNumber : null);
  const purchaseNumber = payment.purchaseNumber;

  const lockedCents = toCents(payment.amount) ?? 0n;
  const paidCents = toCents(payment.netPaidAmount) ?? 0n;
  const percent =
    lockedCents > 0n
      ? Math.min(100, Number((paidCents * 100n) / lockedCents))
      : 0;
  const transactions = payment.transactions ?? [];
  const sourceDocText =
    payment.sourceType === 'PURCHASE'
      ? payableNumber || purchaseNumber || '—'
      : payment.sourceType === 'REIMBURSEMENT'
        ? reimbursementNumber || '—'
        : payment.problemNumber || payment.sourceNumber || '—';
  const subtitle = compensation
    ? p('payDetailSubtitleCompensation', {
        source: payment.problemNumber || payment.sourceNumber || '—',
        order: payment.orderNumber || '—',
        payee: payment.payeeName || '—',
      })
    : payment.sourceType === 'REIMBURSEMENT'
      ? p('payDetailSubtitleEmployee', {
          source: sourceDocText,
          payee: payment.payeeName || '—',
        })
      : payment.sourceType === 'PURCHASE'
        ? p('payDetailSubtitleSupplier', {
            stage: stage ? p(stageLabelKey(stage)) : p('stageFull'),
            purchase: purchaseNumber || '—',
            payee: payment.payeeName || '—',
          })
        : p('payDetailSubtitlePersonnel', {
            source: payment.sourceNumber || '—',
            payee: payment.payeeName || '—',
          });

  return (
    <WorkspacePage
      title={payment.paymentNumber}
      subtitle={subtitle}
      badge={<PaymentExecutionStatusTag status={payment.executionStatus} />}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(backUrl)}>{p('back')}</Button>
          {canPurchaseQuery && purchaseOrderId && (
            <Button
              onClick={() => history.push(purchaseDetailPath(purchaseOrderId))}
            >
              {p('payBackToPurchase')}
            </Button>
          )}
          {canReimbQuery && reimbursementId && (
            <Button
              onClick={() =>
                history.push(reimbursementDetailPath(reimbursementId))
              }
            >
              {p('payViewSourceReimb')}
            </Button>
          )}
          {canReadSource &&
            payment.sourceId != null &&
            (payment.sourceType === 'PAYROLL' ||
              payment.sourceType === 'COMMISSION') && (
              <Button
                onClick={() =>
                  history.push(
                    payoutDetailPath(
                      payment.sourceType === 'PAYROLL'
                        ? 'PAYROLL'
                        : 'COMMISSION',
                      payment.sourceId as Finance.Id,
                    ),
                  )
                }
              >
                {p('payRollbackBackToSource')}
              </Button>
            )}
          {compensation && canProblemQuery && payment.sourceId != null && (
            <Button
              onClick={() =>
                history.push(problemDetailPath(payment.sourceId as Sales.Id))
              }
            >
              {p('compBackToProblem')}
            </Button>
          )}
          {compensation && canOrderQuery && payment.orderId != null && (
            <Button
              onClick={() =>
                history.push(orderDetailPath(payment.orderId as Sales.Id))
              }
            >
              {p('compViewOrder')}
            </Button>
          )}
          {canExecutePay && payment.hasUnknownTransaction && (
            <Button type="primary" onClick={() => setResolving(true)}>
              {p('reimbActionResolveUnknown')}
            </Button>
          )}
          {canExecutePay &&
            !payment.hasUnknownTransaction &&
            payment.executionStatus !== 'VOIDED' &&
            payment.executionStatus !== 'PAID' &&
            (toCents(payment.remainingAmount) ?? 0n) > 0n && (
              <Button
                type="primary"
                disabled={!payment.executable}
                onClick={() => setPaying(true)}
              >
                {p('reimbActionPay')}
              </Button>
            )}
        </div>
      }
    >
      <div className={styles.stack}>
        {/* 顶部 3 指标卡 */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payCardLockedTitle')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(payment.amount)}
            </div>
            <div className="mt-2">
              <Progress percent={percent} size="small" />
            </div>
            <div className={`${styles.muted} mt-2`}>
              {p('payCardLockedHint', { percent })}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payCardPaidTitle')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {cny(payment.netPaidAmount)}
            </div>
            <div className={`${styles.muted} mt-2`}>
              {transactions.length > 0
                ? p('payCardPaidCount', { count: transactions.length })
                : (toCents(payment.netPaidAmount) ?? 0n) > 0n
                  ? p('payCardPaidWait')
                  : p('payCardPaidNotDeducted')}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payCardRemainingTitle')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {cny(payment.remainingAmount)}
            </div>
            <div className={`${styles.muted} mt-2`}>
              {p(
                (toCents(payment.remainingAmount) ?? 0n) <= 0n
                  ? 'payCardRemainingDone'
                  : 'payCardRemainingHint',
              )}
            </div>
          </div>
        </div>

        {/* 语义横幅 */}
        {payment.hasUnknownTransaction && (
          <PaymentBanner tone="warn" label={p('payUnknown')}>
            {p(
              compensation
                ? 'payBannerCompUnknownDesc'
                : 'payBannerUnknownDesc',
            )}
          </PaymentBanner>
        )}
        {payment.hasPendingChange && (
          <PaymentBanner
            tone="warn"
            label={p(
              compensation ? 'payChangeConfirmLabel' : 'payChangePausedLabel',
            )}
          >
            {p(
              compensation ? 'payBannerCompPausedDesc' : 'payBannerPausedDesc',
              {
                purchase: purchaseNumber || '',
                problem: payment.problemNumber || payment.sourceNumber || '',
              },
            )}
          </PaymentBanner>
        )}
        {payment.executionStatus === 'VOIDED' && (
          <PaymentBanner tone="err" label={p('payVoided')}>
            {p(
              compensation ? 'payBannerCompVoidedDesc' : 'payBannerVoidedDesc',
            )}
          </PaymentBanner>
        )}
        {!payment.hasUnknownTransaction &&
          !payment.hasPendingChange &&
          payment.executionStatus !== 'VOIDED' &&
          payment.executionStatus !== 'PAID' &&
          !payment.executable &&
          payment.blockReason && (
            <PaymentBanner tone="warn" label={p('payBannerBlocked')}>
              {payment.blockReason}
            </PaymentBanner>
          )}
        {payment.executionStatus === 'PAID' && (
          <PaymentBanner tone="ok" label={p('payPaid')}>
            {p(compensation ? 'payBannerCompPaidDesc' : 'payBannerPaidDesc')}
          </PaymentBanner>
        )}

        {/* 锁定付款信息 + 固定收款资料卡 */}
        <Panel title={p('paymentLockedInfoCard')}>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('status')}
              </dt>
              <dd className="m-0">
                <PaymentExecutionStatusTag status={payment.executionStatus} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('payLockedTypeStage')}
              </dt>
              <dd className="m-0 inline-flex items-center gap-1.5 font-medium">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    payment.sourceType === 'REIMBURSEMENT'
                      ? 'bg-emerald-500'
                      : payment.sourceType === 'COMPENSATION'
                        ? 'bg-amber-500'
                        : payment.sourceType === 'PURCHASE'
                          ? 'bg-blue-500'
                          : 'bg-violet-500'
                  }`}
                />
                {p(paymentBusinessTypeKey(payment.sourceType))}
                {stage ? ` · ${p(stageLabelKey(stage))}` : ''}
              </dd>
            </div>
            {reimbursementId ? (
              <>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payLockedSourceReimb')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canReimbQuery ? (
                      <Link to={reimbursementDetailPath(reimbursementId)}>
                        {reimbursementNumber || reimbursementId}
                      </Link>
                    ) : (
                      reimbursementNumber || reimbursementId
                    )}
                  </dd>
                </div>
                {purchaseNumber && (
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {p('payLockedSourcePurchaseReimb')}
                    </dt>
                    <dd className="m-0 font-semibold">
                      {purchaseOrderId && canPurchaseQuery ? (
                        <Link to={purchaseDetailPath(purchaseOrderId)}>
                          {purchaseNumber}
                        </Link>
                      ) : (
                        purchaseNumber
                      )}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payLockedEmployee')}
                  </dt>
                  <dd className="m-0 font-medium">{payment.payeeName}</dd>
                </div>
              </>
            ) : payment.sourceType === 'PURCHASE' ? (
              <>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payLockedSourcePurchase')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {purchaseOrderId && canPurchaseQuery ? (
                      <Link to={purchaseDetailPath(purchaseOrderId)}>
                        {purchaseNumber || purchaseOrderId}
                      </Link>
                    ) : (
                      purchaseNumber || '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payLockedRelatedOrder')}
                  </dt>
                  <dd className="m-0 font-medium tabular-nums">
                    {payment.orderNumber ? (
                      payment.orderId && canOrderQuery ? (
                        <Link to={orderDetailPath(payment.orderId)}>
                          {payment.orderNumber}
                        </Link>
                      ) : (
                        payment.orderNumber
                      )
                    ) : (
                      p('payNoLinkedOrder')
                    )}
                  </dd>
                </div>
              </>
            ) : compensation ? (
              <>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('compColProblem')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canProblemQuery && payment.sourceId != null ? (
                      <Link to={problemDetailPath(payment.sourceId)}>
                        {payment.problemNumber ||
                          payment.sourceNumber ||
                          String(payment.sourceId)}
                      </Link>
                    ) : (
                      payment.problemNumber || payment.sourceNumber || '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payLockedRelatedSourceOrder')}
                  </dt>
                  <dd className="m-0 font-medium tabular-nums">
                    {payment.orderNumber ? (
                      canOrderQuery && payment.orderId != null ? (
                        <Link to={orderDetailPath(payment.orderId)}>
                          {payment.orderNumber}
                        </Link>
                      ) : (
                        payment.orderNumber
                      )
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payLockedRecipient')}
                  </dt>
                  <dd className="m-0 font-medium">{payment.payeeName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payLockedBusinessScope')}
                  </dt>
                  <dd className="m-0 text-[13px]">{p('payScopeComp')}</dd>
                </div>
              </>
            ) : (
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('paySourcePayout')}
                </dt>
                <dd className="m-0 font-semibold">
                  {canReadSource && payment.sourceId != null ? (
                    <Link
                      to={payoutDetailPath(
                        payment.sourceType === 'PAYROLL'
                          ? 'PAYROLL'
                          : 'COMMISSION',
                        payment.sourceId,
                      )}
                    >
                      {payment.sourceNumber || String(payment.sourceId)}
                    </Link>
                  ) : (
                    payment.sourceNumber || '—'
                  )}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-4 grid gap-3 rounded-[10px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13px] font-semibold">
                {p('fixedPayeeCard')}
              </span>
              <small className={`${styles.muted} text-xs`}>
                {p(
                  compensation
                    ? 'payRecipientLockNoteComp'
                    : 'payRecipientLockNote',
                )}
              </small>
            </div>
            <dl className="m-0 grid gap-3 sm:grid-cols-3">
              <div>
                <dt className={`${styles.muted} text-xs`}>
                  {p('accountName')}
                </dt>
                <dd className="m-0 mt-1 font-medium">
                  {payment.accountName || payment.payeeName || '—'}
                </dd>
              </div>
              <div>
                <dt className={`${styles.muted} text-xs`}>
                  {p('payRecipientBankLabel')}
                </dt>
                <dd className="m-0 mt-1 font-medium">
                  {payment.bankName || '—'}
                </dd>
              </div>
              <div>
                <dt className={`${styles.muted} text-xs`}>{p('accountNo')}</dt>
                <dd className="m-0 mt-1 font-mono font-semibold tracking-wide">
                  {payment.accountNo || '—'}
                </dd>
              </div>
            </dl>
          </div>
        </Panel>

        {/* 实际执行记录 */}
        <Panel title={p('actualExecutionCard')}>
          <div className="mt-3">
            {transactions.length ? (
              financeWriter ? (
                <PayoutTransactionsTable
                  transactions={transactions}
                  canBalance={canBalance}
                  accountTitleById={accountTitleById}
                  minimum={760}
                  accountFallback=""
                />
              ) : (
                <EmployeePayoutTable transactions={transactions} />
              )
            ) : (
              <div className="grid justify-items-center gap-2 py-6 text-center">
                <strong className="text-sm font-medium">
                  {p('payNotPaidYet')}
                </strong>
                <span className={`${styles.muted} text-xs`}>
                  {p(
                    compensation
                      ? 'payExecEmptyComp'
                      : personnel
                        ? 'payDisbursementRecordHint'
                        : 'payExecEmptyPending',
                  )}
                </span>
              </div>
            )}
          </div>
        </Panel>

        {/* 底部双栏：核销/回写说明 + 付款留痕 */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel
            title={
              compensation
                ? p('compSourceCardTitle')
                : personnel
                  ? p('payoutSourceCard')
                  : p('writeoffDetailCard')
            }
          >
            <dl className="mt-3 grid gap-3 rounded-[10px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-4 sm:grid-cols-2">
              {payment.sourceType === 'REIMBURSEMENT' && reimbursementId ? (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('reimbColDoc')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canReimbQuery ? (
                      <Link to={reimbursementDetailPath(reimbursementId)}>
                        {reimbursementNumber || reimbursementId}
                      </Link>
                    ) : (
                      reimbursementNumber || reimbursementId
                    )}
                  </dd>
                </div>
              ) : payment.sourceType === 'PURCHASE' && purchaseOrderId ? (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payableColDoc')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canPayableQuery ? (
                      <Link to={payableDetailPath(purchaseOrderId)}>
                        {payableNumber || purchaseOrderId}
                      </Link>
                    ) : (
                      payableNumber || purchaseOrderId
                    )}
                  </dd>
                </div>
              ) : personnel ? (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('paySourcePayout')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canReadSource && payment.sourceId != null ? (
                      <Link
                        to={payoutDetailPath(
                          payment.sourceType === 'PAYROLL'
                            ? 'PAYROLL'
                            : 'COMMISSION',
                          payment.sourceId,
                        )}
                      >
                        {payment.sourceNumber || String(payment.sourceId)}
                      </Link>
                    ) : (
                      payment.sourceNumber || '—'
                    )}
                  </dd>
                </div>
              ) : compensation ? (
                <>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {p('compColProblem')}
                    </dt>
                    <dd className="m-0 font-mono font-semibold">
                      {canProblemQuery && payment.sourceId != null ? (
                        <Link to={problemDetailPath(payment.sourceId)}>
                          {payment.problemNumber ||
                            payment.sourceNumber ||
                            String(payment.sourceId)}
                        </Link>
                      ) : (
                        payment.problemNumber || payment.sourceNumber || '—'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {p('compColOrder')}
                    </dt>
                    <dd className="m-0 font-mono font-semibold">
                      {canOrderQuery && payment.orderId != null ? (
                        <Link to={orderDetailPath(payment.orderId)}>
                          {payment.orderNumber || String(payment.orderId)}
                        </Link>
                      ) : (
                        payment.orderNumber || '—'
                      )}
                    </dd>
                  </div>
                </>
              ) : (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('payColSource')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {payment.sourceNumber || '—'}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('status')}
                </dt>
                <dd className="m-0">
                  <PaymentExecutionStatusTag status={payment.executionStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p(
                    personnel || compensation
                      ? 'payColLocked'
                      : 'plannedWriteoff',
                  )}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(payment.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p(
                    personnel || compensation ? 'payColPaid' : 'actualWriteoff',
                  )}
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-success)]">
                  {cny(payment.netPaidAmount)}
                </dd>
              </div>
              {compensation && canProblemQuery && problemPaymentsQuery.data && (
                <>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {p('compProblemConfirmedTotal')}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(
                        problemPaymentsQuery.data.confirmedCompensationAmount,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {p('compProblemPaidTotal')} /{' '}
                      {p('compProblemRemainingTotal')}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(problemPaymentsQuery.data.paidCompensationAmount)} /{' '}
                      {cny(
                        problemPaymentsQuery.data.remainingCompensationAmount,
                      )}
                    </dd>
                  </div>
                </>
              )}
            </dl>
            {!compensation && !personnel && (
              <p className={`${styles.muted} mt-2 text-xs`}>
                {p('payWriteoffOffsetHint')}
              </p>
            )}
            {personnel && (
              <p className="mt-3 text-xs text-[var(--ant-color-text-secondary)]">
                {p('payoutSourceCardHint')}
              </p>
            )}
            {compensation && (
              <p className="mt-3 text-xs text-[var(--ant-color-text-secondary)]">
                {p('compSourceCardHint')}
              </p>
            )}
          </Panel>

          <Panel title={p('paymentAuditCard')}>
            <div className="mt-3">
              {personnel ? (
                <PayoutChangeTimeline
                  changes={(changesQuery.data?.records ?? []).map((entry) =>
                    mapPersonnelChange(entry),
                  )}
                />
              ) : compensation ? (
                <ProblemChangeTimeline
                  changes={(changesQuery.data?.records ?? []).map((entry) => {
                    const mapCompSnap = (
                      raw?: Record<string, unknown> | null,
                    ): Sales.ProblemChangeSnapshot | null => {
                      if (!raw) return null;
                      const num = (k: string) =>
                        typeof raw[k] === 'number'
                          ? (raw[k] as number)
                          : raw[k] != null && Number.isFinite(Number(raw[k]))
                            ? Number(raw[k])
                            : null;
                      const str = (k: string) =>
                        typeof raw[k] === 'string' ? (raw[k] as string) : null;
                      return {
                        ...(raw as Sales.ProblemChangeSnapshot),
                        paymentNumber:
                          str('paymentNumber') ?? str('documentNumber'),
                        paymentAmount:
                          num('paymentAmount') ?? num('totalAmount'),
                        paymentNetPaid:
                          num('paymentNetPaid') ?? num('paidAmount'),
                        problemNetPaid:
                          num('problemNetPaid') ?? num('paidAmount'),
                        actionAmount: num('actionAmount'),
                        reason: str('reason'),
                        remark: str('remark'),
                      };
                    };
                    const beforeSnap = mapCompSnap(entry.beforeData);
                    const afterSnap = mapCompSnap(entry.afterData);
                    if (
                      entry.action === 'RECONFIRM' &&
                      beforeSnap?.paymentAmount != null &&
                      afterSnap?.paymentAmount != null &&
                      beforeSnap.paymentAmount !== afterSnap.paymentAmount &&
                      !afterSnap.adjustedPayments?.length
                    ) {
                      afterSnap.adjustedPayments = [
                        {
                          paymentOrderId: payment.id,
                          paymentNumber:
                            afterSnap.paymentNumber ?? payment.paymentNumber,
                          beforeAmount: beforeSnap.paymentAmount,
                          afterAmount: afterSnap.paymentAmount,
                          paymentNetPaid: afterSnap.paymentNetPaid,
                        },
                      ];
                    }
                    return {
                      id: entry.id,
                      problemId: String(payment.sourceId ?? entry.targetId),
                      problemVersion: entry.targetVersion,
                      action: entry.action as Sales.ProblemChangeAction,
                      operatorRoleCode: entry.operatorRoleCode,
                      operatorName: entry.operatorName,
                      beforeData: beforeSnap,
                      afterData: afterSnap,
                      gmtCreate: entry.gmtCreate,
                    };
                  })}
                  canViewPayment={canPayableQuery}
                />
              ) : (
                <ChangeTimeline changes={changesQuery.data?.records} />
              )}
            </div>
          </Panel>
        </div>
      </div>

      {paying && (
        <ExecutePaymentModal
          paymentId={payment.id}
          onCancel={() => setPaying(false)}
          onSaved={onActionDone}
        />
      )}
      {resolving && (
        <UnknownResolveModal
          paymentId={payment.id}
          onCancel={() => setResolving(false)}
          onSaved={onActionDone}
        />
      )}
    </WorkspacePage>
  );
}
