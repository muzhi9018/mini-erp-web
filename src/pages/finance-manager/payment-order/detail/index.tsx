import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Progress } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { payoutDetailPath } from '@/pages/finance-manager/payouts/path';
import { PayoutChangeTimeline } from '@/pages/finance-manager/payouts/shared';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { absAmount, cny, toCents } from '@/pages/finance-manager/shared';
import {
  ChangeTimeline,
  PaymentExecutionStatusTag,
  payableDetailPath,
  paymentPath,
  paymentTypeLabelKey,
  purchaseDetailPath,
  reimbursementDetailPath,
  stageLabelKey,
  usePurchaseText,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import {
  ProblemChangeTimeline,
  problemDetailPath,
} from '@/pages/sales-manager/problem-order/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  GridTable,
  Panel,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import { listCompanyAccountOptions } from '@/services/finance/companyAccount';
import {
  getPaymentOrder,
  listPaymentOrderChanges,
} from '@/services/finance/paymentOrder';
import { getProblemPayments } from '@/services/sales/salesOrderProblem';
import ExecutePaymentModal from '../ExecutePaymentModal';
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

  const accountsQuery = useQuery({
    queryKey: ['company-account-options', 'PAYMENT', scopeKey],
    queryFn: () => listCompanyAccountOptions('PAYMENT'),
    enabled: canAccountOptions,
    retry: false,
  });
  const accountTitleById = new Map(
    (accountsQuery.data ?? []).map((a) => [String(a.id), a.title]),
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

  return (
    <WorkspacePage
      title={payment.paymentNumber}
      subtitle={`${p(paymentTypeLabelKey(payment.sourceType))}${stage ? ` · ${p(stageLabelKey(stage))}` : ''} · ${payment.payeeName}`}
      badge={<PaymentExecutionStatusTag status={payment.executionStatus} />}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(backUrl)}>{p('back')}</Button>
          {canPurchaseQuery && purchaseOrderId && (
            <Button
              onClick={() => history.push(purchaseDetailPath(purchaseOrderId))}
            >
              {p('filterPurchaseNumber')}：{purchaseNumber || purchaseOrderId}
            </Button>
          )}
          {canReimbQuery && reimbursementId && (
            <Button
              onClick={() =>
                history.push(reimbursementDetailPath(reimbursementId))
              }
            >
              {p('reimbDetailTitle')}
            </Button>
          )}
          {canPayableQuery && purchaseOrderId && (
            <Button
              onClick={() => history.push(payableDetailPath(purchaseOrderId))}
            >
              {p('payableDetailTitle')}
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
            <div className={styles.muted}>{p('payColLocked')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(payment.amount)}
            </div>
            <div className="mt-2">
              <Progress percent={percent} size="small" />
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payColPaid')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {cny(payment.netPaidAmount)}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payColRemaining')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {cny(payment.remainingAmount)}
            </div>
          </div>
        </div>

        {/* 语义横幅 */}
        {payment.hasUnknownTransaction && (
          <Alert showIcon type="warning" title={p('unknownBlockPayHint')} />
        )}
        {payment.hasPendingChange && (
          <Alert
            showIcon
            type="warning"
            title={p(compensation ? 'compPausedHint' : 'payPaused')}
          />
        )}
        {payment.executionStatus === 'VOIDED' && (
          <Alert showIcon type="error" title={p('payVoided')} />
        )}
        {!payment.hasUnknownTransaction &&
          !payment.hasPendingChange &&
          payment.executionStatus !== 'VOIDED' &&
          payment.executionStatus !== 'PAID' &&
          !payment.executable &&
          payment.blockReason && (
            <Alert showIcon type="warning" title={payment.blockReason} />
          )}
        {payment.executionStatus === 'PAID' && (
          <Alert showIcon type="success" title={p('payPaid')} />
        )}

        {/* 锁定付款信息 + 固定收款资料卡 */}
        <Panel title={p('paymentLockedInfoCard')}>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('payTypeLabel')}
              </dt>
              <dd className="m-0 font-medium">
                {p(paymentTypeLabelKey(payment.sourceType))}
              </dd>
            </div>
            {stage && (
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('scheduleStage')}
                </dt>
                <dd className="m-0 font-medium">{p(stageLabelKey(stage))}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('payColPayee')}
              </dt>
              <dd className="m-0 font-medium">{payment.payeeName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('payColSource')}
              </dt>
              <dd className="m-0 grid gap-0.5">
                {reimbursementId ? (
                  canReimbQuery ? (
                    <Link to={reimbursementDetailPath(reimbursementId)}>
                      {reimbursementNumber || reimbursementId}
                    </Link>
                  ) : (
                    reimbursementNumber || reimbursementId
                  )
                ) : purchaseOrderId && payment.sourceType === 'PURCHASE' ? (
                  canPayableQuery ? (
                    <Link to={payableDetailPath(purchaseOrderId)}>
                      {payableNumber || purchaseOrderId}
                    </Link>
                  ) : (
                    payableNumber || purchaseOrderId
                  )
                ) : payment.sourceType === 'PAYROLL' ||
                  payment.sourceType === 'COMMISSION' ? (
                  canReadSource && payment.sourceId != null ? (
                    <Link
                      to={payoutDetailPath(
                        payment.sourceType,
                        payment.sourceId,
                      )}
                    >
                      {payment.sourceNumber || String(payment.sourceId)}
                    </Link>
                  ) : (
                    payment.sourceNumber || '—'
                  )
                ) : compensation ? (
                  <>
                    <div>
                      {canProblemQuery && payment.sourceId != null ? (
                        <Link to={problemDetailPath(payment.sourceId)}>
                          {payment.problemNumber ||
                            payment.sourceNumber ||
                            String(payment.sourceId)}
                        </Link>
                      ) : (
                        payment.problemNumber || payment.sourceNumber || '—'
                      )}
                    </div>
                    {payment.orderNumber && (
                      <span className={styles.muted}>
                        {canOrderQuery && payment.orderId != null ? (
                          <Link to={orderDetailPath(payment.orderId)}>
                            {payment.orderNumber}
                          </Link>
                        ) : (
                          payment.orderNumber
                        )}
                      </span>
                    )}
                  </>
                ) : (
                  payment.sourceNumber || '—'
                )}
                {purchaseNumber && (
                  <span className={styles.muted}>
                    {purchaseOrderId && canPurchaseQuery ? (
                      <Link to={purchaseDetailPath(purchaseOrderId)}>
                        {purchaseNumber}
                      </Link>
                    ) : (
                      purchaseNumber
                    )}
                  </span>
                )}
              </dd>
            </div>
          </dl>
          {compensation && (
            <div className="mt-2 text-xs text-[var(--ant-color-text-secondary)]">
              {p('compScopeLabel')}
            </div>
          )}

          <div className="mt-4 rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
            <div className="mb-1 text-xs font-semibold text-[var(--ant-color-primary-text)]">
              {p(compensation ? 'compFixedPayeeCard' : 'fixedPayeeCard')}
            </div>
            <div className="font-medium">
              {payment.accountName || payment.payeeName || '—'}
            </div>
            <div className="text-xs text-[var(--ant-color-text-secondary)]">
              {payment.bankName || '—'} ·{' '}
              <span className="font-mono">{payment.accountNo || '—'}</span>
            </div>
          </div>
        </Panel>

        {/* 实际执行记录 */}
        <Panel title={p('actualExecutionCard')}>
          <div className="mt-3">
            {transactions.length ? (
              financeWriter ? (
                <GridTable
                  minimum={760}
                  alignRight={canBalance ? [2, 3] : [2]}
                  headers={[
                    p('colTxnNumber'),
                    p('colAccount'),
                    p('colTxnAmount'),
                    ...(canBalance ? [p('colBalanceAfter')] : []),
                    p('colOccurredAt'),
                    p('colVoucherRemark'),
                  ]}
                >
                  {transactions.map((txn) => (
                    <tr key={String(txn.id)}>
                      <td className="font-mono text-xs">
                        {txn.ledgerNumber || txn.id}
                        <div className={styles.muted}>{txn.status}</div>
                      </td>
                      <td>
                        {txn.accountTitle ||
                          accountTitleById.get(String(txn.accountId)) ||
                          txn.accountId}
                      </td>
                      <td className="quote-right">
                        {cny(absAmount(txn.amount))}
                      </td>
                      {canBalance && (
                        <td className="quote-right">{cny(txn.balanceAfter)}</td>
                      )}
                      <td>
                        <div>
                          {txn.occurredAt ? dateText(txn.occurredAt) : '—'}
                        </div>
                        {txn.postedAt && (
                          <div className={styles.muted}>
                            {dateText(txn.postedAt)}
                          </div>
                        )}
                      </td>
                      <td>
                        <VoucherPreviewTrigger attachments={txn.attachments} />
                        {(txn.remark || txn.reason) && (
                          <div className={styles.muted}>
                            {txn.remark || txn.reason}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </GridTable>
              ) : (
                <GridTable
                  minimum={460}
                  alignRight={[1]}
                  headers={[
                    p('colEmployeePayoutTime'),
                    p('colEmployeePayoutAmount'),
                    p('colEmployeePayoutReceipt'),
                  ]}
                >
                  {transactions.map((txn) => (
                    <tr key={String(txn.id)}>
                      <td>{txn.occurredAt ? dateText(txn.occurredAt) : '—'}</td>
                      <td className="quote-right">
                        {cny(absAmount(txn.amount))}
                      </td>
                      <td>
                        <VoucherPreviewTrigger attachments={txn.attachments} />
                      </td>
                    </tr>
                  ))}
                </GridTable>
              )
            ) : (
              <p className={styles.muted}>{p('empty')}</p>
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
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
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
              {compensation && problemPaymentsQuery.data && (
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
