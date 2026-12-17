import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Progress } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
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
import ExecutePaymentModal from '../ExecutePaymentModal';
import UnknownResolveModal from '../UnknownResolveModal';

export default function PaymentDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return <PaymentDetailContent key={`${scopeKey}-${id}`} id={id} />;
}

function PaymentDetailContent({ id }: { id: string }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const refreshFinance = useFinanceRefresh();
  const fromTab = new URLSearchParams(window.location.search).get('from');

  const [paying, setPaying] = useState(false);
  const [resolving, setResolving] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['payment-order', id],
    queryFn: () => getPaymentOrder(id),
    enabled: Boolean(id),
    retry: false,
  });

  const changesQuery = useQuery({
    queryKey: ['payment-order-changes', id],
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
    queryKey: ['company-account-options', 'PAYMENT'],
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
    refreshFinance(['account', 'ledger', 'purchase']);
  };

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
          {canExecutePay && payment.hasUnknownTransaction && (
            <Button type="primary" onClick={() => setResolving(true)}>
              {p('reimbActionResolveUnknown')}
            </Button>
          )}
          {canExecutePay &&
            !payment.hasUnknownTransaction &&
            payment.executionStatus !== 'VOIDED' &&
            payment.executionStatus !== 'PAID' && (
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
          <Alert showIcon type="warning" title={p('payPaused')} />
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

          <div className="mt-4 rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
            <div className="mb-1 text-xs font-semibold text-[var(--ant-color-primary-text)]">
              {p('fixedPayeeCard')}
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

        {/* 底部双栏：核销明细 + 付款留痕 */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={p('writeoffDetailCard')}>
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
                  {p('plannedWriteoff')}
                </dt>
                <dd className="m-0 font-semibold">{cny(payment.amount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('actualWriteoff')}
                </dt>
                <dd className="m-0 font-semibold text-[var(--ant-color-success)]">
                  {cny(payment.netPaidAmount)}
                </dd>
              </div>
            </dl>
          </Panel>

          <Panel title={p('paymentAuditCard')}>
            <div className="mt-3">
              <ChangeTimeline changes={changesQuery.data?.records} />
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
