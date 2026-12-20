import { useMutation, useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Alert, App, Button, Progress, Tag } from 'antd';
import { useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import FundDetailModal from '@/pages/finance-manager/fund-transaction/FundDetailModal';
import { transactionTypeKey } from '@/pages/finance-manager/fund-transaction/shared';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import UnknownResolveModal from '@/pages/finance-manager/payment-order/UnknownResolveModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceWriter } from '@/pages/finance-manager/role';
import {
  absAmount,
  centsText,
  cny,
  type IdempotentSubmission,
  nextSubmissionSafely,
  toCents,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import {
  PaymentExecutionStatusTag,
  paymentDetailPath,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  getProblemDetail,
  listProblemChanges,
  listProblemRevisions,
  startProblemProcessing,
} from '@/services/sales/salesOrderProblem';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { useOrderLossSources } from '../lossSources';
import {
  ArrangeCompensationModal,
  CloseProblemModal,
  FinanceConfirmModal,
  ReconfirmModal,
  SupplementModal,
  VoidProblemModal,
} from '../ProblemModals';
import {
  CompensationProgressTag,
  computeRevisionDiff,
  DeductionStatusTag,
  FinanceConfirmStatusTag,
  lossSourceTypeKey,
  ProblemChangeTimeline,
  ProblemDiffTable,
  ProblemStatusTag,
  problemEditPath,
  problemPath,
  revisionStatusKey,
  useProblemText,
} from '../shared';
import { ProblemBasicInfoSection } from './ProblemBasicInfoSection';
import { ProblemDeductionSection } from './ProblemDeductionSection';
import { ProblemLossSection } from './ProblemLossSection';

export default function ProblemDetailPage() {
  const scopeKey = useUserScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return (
    <ProblemDetailContent
      key={`${scopeKey}-${id}`}
      id={id}
      scopeKey={scopeKey}
    />
  );
}

function ProblemDetailContent({
  id,
  scopeKey,
}: {
  id: string;
  scopeKey: string;
}) {
  const t = useProblemText();
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();

  const [changesPage, setChangesPage] = useState(1);
  const [confirmMode, setConfirmMode] = useState<'confirm' | 'change'>();
  const [reconfirming, setReconfirming] = useState(false);
  const [supplementing, setSupplementing] = useState(false);
  const [closing, setClosing] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [execPaymentId, setExecPaymentId] = useState<Finance.Id>();
  const [resolvePaymentId, setResolvePaymentId] = useState<Finance.Id>();
  const [viewingTxnId, setViewingTxnId] = useState<Finance.Id>();
  const startSubRef = useRef<IdempotentSubmission | undefined>(undefined);

  const detailQuery = useQuery({
    queryKey: ['sales-order-problem', scopeKey, id],
    queryFn: () => getProblemDetail(id),
    enabled: Boolean(id),
    retry: false,
  });

  const revisionsQuery = useQuery({
    queryKey: ['sales-order-problem-revisions', scopeKey, id],
    queryFn: () => listProblemRevisions(id),
    enabled: Boolean(id),
    retry: false,
  });

  const changesQuery = useQuery({
    queryKey: ['sales-order-problem-changes', scopeKey, id, changesPage],
    queryFn: () => listProblemChanges(id, changesPage, 15),
    enabled: Boolean(id),
    retry: false,
  });

  const canReadAccounts =
    financeWriter &&
    (hasPermission('finance-manager:company-account:query') ||
      hasPermission('finance-manager:company-account:balance-query') ||
      hasPermission('finance-manager:fund-transaction:query'));
  const accountsQuery = useCompanyAccountOptions('PAYMENT', {
    scopeKey,
    enabled: canReadAccounts,
  });
  const accountTitleById = new Map(
    (accountsQuery.data ?? []).map((acc) => [String(acc.id), acc.title]),
  );

  const startMutation = useMutation({
    mutationFn: (problem: Sales.Problem) => {
      const core = { id: problem.id, version: problem.version };
      const sub = nextSubmissionSafely(startSubRef.current, core);
      if (!sub) throw new Error(t('valRandomUnavailable'));
      startSubRef.current = sub;
      return startProblemProcessing({ ...core, requestId: sub.requestId });
    },
    onSuccess: () => {
      message.success(t('msgStarted'));
      refreshFinance(['problem']);
    },
    onError: (cause) => {
      message.error(errorMessage(cause, t('actionFailed')));
    },
  });

  const problem = detailQuery.data;

  const lossSources = useOrderLossSources({
    orderId: problem?.orderId,
    currentProblemId: problem?.id,
    confirmedRevision: problem?.confirmedRevision,
    disabled: !problem?.confirmedRevision,
    includeNonProblemSources: false,
  });

  if (!problem) {
    return (
      <WorkspacePage
        title={t('detailTitle')}
        actions={
          <Button onClick={() => history.push(problemPath)}>
            {t('backToList')}
          </Button>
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

  const canViewOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canViewPayment =
    financeWriter && hasPermission('finance-manager:payment-order:query');
  const canExecutePay =
    financeWriter && hasPermission('finance-manager:payment-order:execute');
  const canFundQuery =
    financeWriter || hasPermission('finance-manager:fund-transaction:query');
  const canBalance =
    financeWriter &&
    hasPermission('finance-manager:company-account:balance-query');
  const canFundCorrect =
    financeWriter && hasPermission('finance-manager:fund-transaction:correct');
  const canFundRefund =
    financeWriter && hasPermission('finance-manager:fund-transaction:refund');

  const payments = problem.payments ?? [];
  const transactions = problem.transactions ?? [];
  const executablePayment = payments.find(
    (item) =>
      item.executable &&
      !item.hasUnknownTransaction &&
      item.executionStatus !== 'PAID' &&
      item.executionStatus !== 'VOIDED' &&
      (toCents(item.remainingAmount) ?? 0n) > 0n,
  );
  const unknownPayment = payments.find((item) => item.hasUnknownTransaction);

  // P1-04：从操作历史中识别最近一次“从已关闭恢复为处理中”及原关闭记录
  const changeRecords = changesQuery.data?.records ?? [];
  const latestReopenChange = changeRecords.find(
    (item) => item.afterData?.reopenedFromClosed,
  );
  const latestCloseChange = changeRecords.find(
    (item) => item.action === 'CLOSE',
  );
  const showReopenedBanner =
    problem.status === 'PROCESSING' && Boolean(latestReopenChange);

  // P1-04：区分原始实付支出、累计真实退款、有效已付净额与剩余赔付责任
  let grossOutflowCents = 0n;
  let totalRefundCents = 0n;
  let hasCorrectionTxn = false;
  for (const txn of transactions) {
    if (txn.status !== 'POSTED') continue;
    const rawCents = toCents(txn.amount ?? 0) ?? 0n;
    if (txn.transactionType === 'REFUND') {
      totalRefundCents += rawCents < 0n ? -rawCents : rawCents;
    } else if (
      txn.transactionType === 'REVERSAL' ||
      txn.transactionType === 'REPLACEMENT'
    ) {
      hasCorrectionTxn = true;
      grossOutflowCents += -rawCents;
    } else if (txn.transactionType === 'PAYMENT') {
      grossOutflowCents += -rawCents;
    }
  }
  const hasFundAdjustmentSummary = totalRefundCents > 0n || hasCorrectionTxn;

  const compTotalCents =
    toCents(problem.confirmedCompensationAmount ?? 0) ?? 0n;
  const compPaidCents = toCents(problem.paidCompensationAmount ?? 0) ?? 0n;
  const compRemainingCents =
    toCents(problem.remainingCompensationAmount ?? 0) ?? 0n;
  const compPercent =
    compTotalCents > 0n
      ? Math.min(100, Number((compPaidCents * 100n) / compTotalCents))
      : 0;

  const pendingDiffs =
    problem.financeConfirmStatus === 'CHANGE_PENDING'
      ? computeRevisionDiff(problem.confirmedRevision, problem.draftRevision)
      : [];

  const refreshAll = () => {
    refreshFinance(['account', 'ledger', 'purchase', 'problem']);
  };

  return (
    <WorkspacePage
      title={problem.problemNumber}
      subtitle={`${problem.title} · ${problem.orderNumber || problem.orderId} · ${problem.customerName || '—'}`}
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          <ProblemStatusTag status={problem.status} />
          <FinanceConfirmStatusTag status={problem.financeConfirmStatus} />
          <CompensationProgressTag
            progress={problem.compensationProgress}
            financeConfirmStatus={problem.financeConfirmStatus}
          />
          <DeductionStatusTag status={problem.deductionStatus} />
        </div>
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(problemPath)}>
            {t('backToList')}
          </Button>
          {canViewOrder && (
            <Button
              onClick={() => history.push(orderDetailPath(problem.orderId))}
            >
              {t('viewOriginalOrder')}
            </Button>
          )}
          {problem.canEdit && (
            <Button onClick={() => history.push(problemEditPath(problem.id))}>
              {t('actionEdit')}
            </Button>
          )}
          {problem.canStartProcessing && (
            <Button
              loading={startMutation.isPending}
              onClick={() => startMutation.mutate(problem)}
            >
              {t('actionStart')}
            </Button>
          )}
          {problem.canSupplement && (
            <Button onClick={() => setSupplementing(true)}>
              {t('actionSupplement')}
            </Button>
          )}
          {problem.canConfirm && (
            <Button type="primary" onClick={() => setConfirmMode('confirm')}>
              {t('actionConfirm')}
            </Button>
          )}
          {problem.canSubmitChange && (
            <Button onClick={() => setConfirmMode('change')}>
              {t('actionSubmitChange')}
            </Button>
          )}
          {problem.canReconfirm && (
            <Button type="primary" onClick={() => setReconfirming(true)}>
              {t('actionReconfirm')}
            </Button>
          )}
          {canExecutePay && unknownPayment && (
            <Button
              type="primary"
              danger
              onClick={() => setResolvePaymentId(unknownPayment.id)}
            >
              {t('actionResolveUnknown')}
            </Button>
          )}
          {canExecutePay && problem.canArrangePayment && (
            <Button type="primary" onClick={() => setArranging(true)}>
              {t('actionArrangePay')}
            </Button>
          )}
          {canExecutePay && !unknownPayment && executablePayment && (
            <Button
              type={problem.canArrangePayment ? 'default' : 'primary'}
              onClick={() => setExecPaymentId(executablePayment.id)}
            >
              {t('actionExecutePay')}
            </Button>
          )}
          {problem.status !== 'CLOSED' &&
            problem.status !== 'VOIDED' &&
            hasPermission('sales-manager:sales-order-problem:close') && (
              <Button onClick={() => setClosing(true)}>
                {t('actionClose')}
              </Button>
            )}
          {problem.status !== 'CLOSED' &&
            problem.status !== 'VOIDED' &&
            hasPermission('sales-manager:sales-order-problem:void') && (
              <Button
                danger
                disabled={problem.canVoid === false}
                title={problem.voidBlockReason ?? undefined}
                onClick={() => setVoiding(true)}
              >
                {t('actionVoid')}
              </Button>
            )}
        </div>
      }
    >
      <div className={styles.stack}>
        {/* 语义状态横幅 */}
        {problem.status === 'VOIDED' && (
          <Alert
            showIcon
            type="error"
            title={t('detailVoidedBanner')}
            description={
              problem.voidReason
                ? `${t('detailVoidReason')}：${problem.voidReason}`
                : undefined
            }
          />
        )}
        {problem.status === 'CLOSED' && (
          <Alert
            showIcon
            type={compRemainingCents > 0n ? 'error' : 'success'}
            title={
              compRemainingCents > 0n
                ? t('detailClosedUnsettledAnomaly', {
                    remaining: cny(centsText(compRemainingCents)),
                  })
                : t('detailClosedBanner')
            }
          />
        )}
        {showReopenedBanner && latestReopenChange && (
          <Alert
            showIcon
            type="warning"
            title={t('detailReopenedBannerTitle')}
            description={
              <div className="grid gap-1 text-xs">
                <div>
                  {latestReopenChange.afterData?.reopenReason ||
                    t('reopenDefaultReason')}
                </div>
                <div className="text-[var(--ant-color-text-secondary)]">
                  {t('detailReopenedMeta', {
                    operator: latestReopenChange.operatorName || '—',
                    time: dateText(latestReopenChange.gmtCreate),
                  })}
                  {latestCloseChange
                    ? ` · ${t('detailOriginalCloseMeta', {
                        operator: latestCloseChange.operatorName || '—',
                        time: dateText(latestCloseChange.gmtCreate),
                      })}`
                    : ''}
                </div>
                <div>{t('detailReopenedNextStep')}</div>
              </div>
            }
          />
        )}
        {problem.hasUnknownTransaction && (
          <Alert showIcon type="warning" title={t('detailUnknownBanner')} />
        )}
        {problem.financeConfirmStatus === 'CHANGE_PENDING' && (
          <Alert
            showIcon
            type="warning"
            title={t('detailPendingChangeTitle')}
            description={
              problem.draftRevision?.changeReason
                ? `${t('detailPendingChangeReason')}：${problem.draftRevision.changeReason}`
                : undefined
            }
            action={
              problem.canReconfirm ? (
                <Button
                  size="small"
                  type="primary"
                  onClick={() => setReconfirming(true)}
                >
                  {t('actionReconfirm')}
                </Button>
              ) : undefined
            }
          />
        )}
        {problem.deductionStatus === 'PENDING' && (
          <Alert showIcon type="info" title={t('detailDeductionBanner')} />
        )}
        {problem.financeConfirmStatus === 'UNCONFIRMED' &&
          problem.status !== 'VOIDED' && (
            <Alert showIcon type="info" title={t('detailUnconfirmedBanner')} />
          )}

        {/* 顶部 4 张核心财务指标卡 */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('statConfirmedLoss')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {problem.confirmedLossAmount != null
                ? cny(problem.confirmedLossAmount)
                : t('unconfirmedLossInline')}
            </div>
            <div className={`mt-1 ${styles.muted}`}>
              {problem.confirmedNewLossAmount != null
                ? t('newLossInline', {
                    amount: cny(problem.confirmedNewLossAmount),
                  })
                : t('confirmUnconfirmed')}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('statConfirmedCompensation')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(problem.confirmedCompensationAmount ?? 0)}
            </div>
            {compTotalCents > 0n && (
              <div className="mt-2">
                <Progress percent={compPercent} size="small" />
              </div>
            )}
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('detailCompSixPaid')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {cny(problem.paidCompensationAmount ?? 0)}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('detailCompSixRemaining')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {cny(problem.remainingCompensationAmount ?? 0)}
            </div>
            <div className={`mt-1 ${styles.muted}`}>
              {t('detailCompSixSchedulable')}{' '}
              {cny(problem.schedulableCompensationAmount ?? 0)}
            </div>
          </div>
        </div>

        {/* 待确认变更对比（清楚区分当前有效结果与待确认变更） */}
        {pendingDiffs.length > 0 && (
          <Panel title={t('detailPendingChangeTitle')}>
            <div className="mt-3 grid gap-3">
              {problem.draftRevision?.changeReason && (
                <div className="rounded bg-[var(--ant-color-warning-bg)] px-3 py-2 text-xs">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {t('detailPendingChangeReason')}：
                  </span>
                  <strong>{problem.draftRevision.changeReason}</strong>
                </div>
              )}
              <ProblemDiffTable rows={pendingDiffs} minimum={540} />
            </div>
          </Panel>
        )}

        {/* 一、问题说明与原订单溯源 */}
        <ProblemBasicInfoSection
          problem={problem}
          canViewOrder={canViewOrder}
        />

        {/* 二、双币种损失与计损组成 */}
        <ProblemLossSection
          problem={problem}
          protectedOwnItems={lossSources.analysis.protectedOwnItems}
        />

        {/* 三、公司承担与例外扣成 */}
        <ProblemDeductionSection problem={problem} />

        {/* 四、赔付进度、关联付款单与实际流水 */}
        <Panel
          title={t('detailSectionCompensation')}
          action={
            canExecutePay && problem.canArrangePayment ? (
              <Button type="primary" onClick={() => setArranging(true)}>
                {t('actionArrangePay')}
              </Button>
            ) : undefined
          }
        >
          <div className="mt-3 grid gap-4">
            <dl className="grid gap-3 rounded-lg bg-[var(--ant-color-fill-quaternary)] p-3 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <dt className={styles.muted}>{t('detailCompSixConfirmed')}</dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.confirmedCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('detailCompSixScheduled')}</dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.scheduledCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('detailCompSixUnexecuted')}</dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.unexecutedScheduledAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('detailCompSixPaid')}</dt>
                <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-success)]">
                  {cny(problem.paidCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('detailCompSixRemaining')}</dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.remainingCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('detailCompSixSchedulable')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                  {cny(problem.schedulableCompensationAmount ?? 0)}
                </dd>
              </div>
            </dl>

            {/* 关联付款单 */}
            {payments.length > 0 ? (
              <GridTable
                minimum={860}
                alignRight={[2, 3, 4]}
                headers={[
                  t('detailPayColDoc'),
                  t('detailPayColPayee'),
                  t('detailPayColLocked'),
                  t('detailPayColPaid'),
                  t('detailPayColRemaining'),
                  t('detailPayColStatus'),
                  t('detailPayColAction'),
                ]}
              >
                {payments.map((pay) => {
                  const hasBankInfo = Boolean(
                    pay.accountName || pay.bankName || pay.accountNo,
                  );
                  return (
                    <tr key={String(pay.id)}>
                      <td className="font-mono text-xs">
                        {canViewPayment ? (
                          <Link
                            to={`${paymentDetailPath(pay.id)}?from=COMPENSATION`}
                          >
                            {pay.paymentNumber}
                          </Link>
                        ) : (
                          pay.paymentNumber
                        )}
                      </td>
                      <td>
                        <div>{pay.payeeName}</div>
                        <div className={`${styles.muted} font-mono text-xs`}>
                          {hasBankInfo
                            ? `${pay.accountName || '—'} · ${pay.bankName || '—'} · ${pay.accountNo || '—'}`
                            : t('detailBankMasked')}
                        </div>
                      </td>
                      <td className="quote-right tabular-nums">
                        {cny(pay.amount)}
                      </td>
                      <td className="quote-right tabular-nums text-[var(--ant-color-success)]">
                        {cny(pay.netPaidAmount)}
                      </td>
                      <td className="quote-right tabular-nums">
                        {cny(pay.remainingAmount)}
                      </td>
                      <td>
                        <PaymentExecutionStatusTag
                          status={pay.executionStatus}
                        />
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          {canViewPayment ? (
                            <Button
                              type="link"
                              size="small"
                              onClick={() =>
                                history.push(
                                  `${paymentDetailPath(pay.id)}?from=COMPENSATION`,
                                )
                              }
                            >
                              {t('actionDetail')}
                            </Button>
                          ) : (
                            <span className={styles.muted}>
                              {t('readOnly')}
                            </span>
                          )}
                          {canExecutePay && pay.hasUnknownTransaction && (
                            <Button
                              type="link"
                              size="small"
                              danger
                              onClick={() => setResolvePaymentId(pay.id)}
                            >
                              {t('actionResolveUnknown')}
                            </Button>
                          )}
                          {canExecutePay &&
                            !pay.hasUnknownTransaction &&
                            pay.executable &&
                            pay.executionStatus !== 'PAID' &&
                            pay.executionStatus !== 'VOIDED' &&
                            (toCents(pay.remainingAmount) ?? 0n) > 0n && (
                              <Button
                                type="link"
                                size="small"
                                onClick={() => setExecPaymentId(pay.id)}
                              >
                                {t('actionExecutePay')}
                              </Button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </GridTable>
            ) : (
              <p className={styles.muted}>{t('detailNoPayments')}</p>
            )}

            {/* 资金退款/冲正净额拆解（当存在退款或更正流水时清晰区分原始实付、累计退款、有效已付净额与剩余责任） */}
            {canFundQuery && hasFundAdjustmentSummary && (
              <dl className="grid gap-3 rounded-lg border border-[var(--ant-color-warning-border)] bg-[var(--ant-color-warning-bg)] p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className={styles.muted}>{t('detailRefundGrossPaid')}</dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {cny(centsText(grossOutflowCents))}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('detailRefundTotal')}</dt>
                  <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-warning-text-active)]">
                    {cny(centsText(totalRefundCents))}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('detailCompSixPaid')}</dt>
                  <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-success)]">
                    {cny(problem.paidCompensationAmount ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('detailRefundRemainingLiability')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                    {cny(problem.remainingCompensationAmount ?? 0)}
                  </dd>
                </div>
              </dl>
            )}

            {/* 实际资金流水（按权限裁剪） */}
            {!canFundQuery ? (
              <Alert
                showIcon
                type="info"
                title={t('detailTransactionsTrimmed')}
              />
            ) : transactions.length > 0 ? (
              <GridTable
                minimum={860}
                alignRight={canBalance ? [3, 4] : [3]}
                headers={[
                  t('detailTxnColNo'),
                  t('detailTxnColType'),
                  t('detailTxnColAccount'),
                  t('detailTxnColAmount'),
                  ...(canBalance ? [t('detailTxnColBalance')] : []),
                  t('detailTxnColTime'),
                  t('detailTxnColVoucher'),
                ]}
              >
                {transactions.map((txn) => (
                  <tr key={String(txn.id)}>
                    <td className="font-mono text-xs">
                      <Button
                        type="link"
                        size="small"
                        className="!h-auto !p-0 font-mono text-xs"
                        onClick={() => setViewingTxnId(txn.id)}
                      >
                        {txn.ledgerNumber || txn.id}
                      </Button>
                      <div className={styles.muted}>{txn.status}</div>
                    </td>
                    <td className="text-xs">
                      <Tag
                        color={
                          txn.transactionType === 'REFUND'
                            ? 'orange'
                            : txn.transactionType === 'REVERSAL' ||
                                txn.transactionType === 'REPLACEMENT'
                              ? 'purple'
                              : 'default'
                        }
                      >
                        {f(transactionTypeKey(txn.transactionType))}
                      </Tag>
                      {txn.originalTransactionId && (
                        <div>
                          <Button
                            type="link"
                            size="small"
                            className="!h-auto !p-0 text-xs"
                            onClick={() =>
                              setViewingTxnId(
                                txn.originalTransactionId as Finance.Id,
                              )
                            }
                          >
                            {t('detailTxnViewOrigin')}
                          </Button>
                        </div>
                      )}
                    </td>
                    <td className="text-xs">
                      {txn.accountTitle ||
                        accountTitleById.get(String(txn.accountId)) ||
                        txn.accountId ||
                        '—'}
                    </td>
                    <td className="quote-right tabular-nums">
                      {cny(absAmount(txn.amount))}
                    </td>
                    {canBalance && (
                      <td className="quote-right tabular-nums">
                        {txn.balanceAfter != null ? cny(txn.balanceAfter) : '—'}
                      </td>
                    )}
                    <td className="text-xs">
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
              <p className={styles.muted}>{t('detailNoTransactions')}</p>
            )}
          </div>
        </Panel>

        {/* 五、财务确认版本历史 & 操作历史 */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={t('detailSectionRevisions')}>
            <div className="mt-3">
              {revisionsQuery.isPending ? (
                <QueryStatus pending />
              ) : revisionsQuery.data?.length ? (
                <div className="grid gap-2">
                  {revisionsQuery.data.map((rev) => (
                    <div
                      key={String(rev.id)}
                      className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Tag
                            color={
                              rev.status === 'CONFIRMED'
                                ? 'green'
                                : rev.status === 'DRAFT'
                                  ? 'orange'
                                  : rev.status === 'VOIDED'
                                    ? 'red'
                                    : 'default'
                            }
                          >
                            {t(revisionStatusKey(rev.status))}
                          </Tag>
                          <span className="font-mono">
                            {t('detailVersionTag', { version: rev.version })}
                          </span>
                        </div>
                        <span className={styles.muted}>
                          {rev.confirmedAt
                            ? `${rev.confirmerName || '—'}${rev.confirmRoleCode ? ` (${rev.confirmRoleCode})` : ''} · ${dateText(rev.confirmedAt)}`
                            : rev.gmtCreate
                              ? dateText(rev.gmtCreate)
                              : '—'}
                        </span>
                      </div>
                      <dl className="mt-2 grid gap-2 tabular-nums sm:grid-cols-4">
                        <div>
                          <dt className={styles.muted}>
                            {t('fieldLossAmount')}
                          </dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.lossAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={styles.muted}>{t('statNewLoss')}</dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.newLossAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={styles.muted}>
                            {t('fieldCompensationAmount')}
                          </dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.compensationAmount ?? 0)}
                          </dd>
                        </div>
                        <div>
                          <dt className={styles.muted}>
                            {t('fieldDeductionAmount')}
                          </dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.deductionAmount ?? 0)}
                          </dd>
                        </div>
                      </dl>
                      {rev.changeReason && (
                        <div className="mt-1.5 text-[var(--ant-color-text-secondary)]">
                          {t('detailPendingChangeReason')}：{rev.changeReason}
                        </div>
                      )}
                      {rev.lossItems && rev.lossItems.length > 0 && (
                        <div className="mt-2 grid gap-1 border-t border-[var(--ant-color-border-secondary)] pt-2">
                          {rev.lossItems.map((li, liIdx) => (
                            <div
                              key={String(li.id ?? liIdx)}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span>
                                {li.description}
                                <span className={`ml-1.5 ${styles.muted}`}>
                                  ({t(lossSourceTypeKey(li.sourceType))}
                                  {li.sourceLabel || li.sourceId
                                    ? ` · ${li.sourceLabel || li.sourceId}`
                                    : ''}
                                  )
                                </span>
                              </span>
                              <span className="font-medium tabular-nums">
                                {cny(li.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className={styles.muted}>{t('detailNoRevisions')}</p>
              )}
            </div>
          </Panel>

          <Panel title={t('detailSectionHistory')}>
            <div className="mt-3">
              {changesQuery.isPending ? (
                <QueryStatus pending />
              ) : (
                <>
                  <ProblemChangeTimeline
                    changes={changesQuery.data?.records}
                    canViewPayment={canViewPayment}
                  />
                  {changesQuery.data && changesQuery.data.total > 15 && (
                    <div className="mt-2 flex justify-end">
                      <Paginator
                        page={changesPage}
                        total={changesQuery.data.total}
                        onChange={setChangesPage}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {/* 业务弹窗 */}
      {confirmMode && (
        <FinanceConfirmModal
          problem={problem}
          mode={confirmMode}
          onCancel={() => setConfirmMode(undefined)}
          onSaved={() => {
            setConfirmMode(undefined);
            refreshAll();
          }}
          onReload={() => void detailQuery.refetch()}
        />
      )}
      {reconfirming && (
        <ReconfirmModal
          problem={problem}
          onCancel={() => setReconfirming(false)}
          onSaved={() => {
            setReconfirming(false);
            refreshAll();
          }}
          onReload={() => void detailQuery.refetch()}
          onEditChange={() => {
            setReconfirming(false);
            setConfirmMode('change');
          }}
        />
      )}
      {supplementing && (
        <SupplementModal
          problem={problem}
          onCancel={() => setSupplementing(false)}
          onSaved={() => {
            setSupplementing(false);
            refreshAll();
          }}
        />
      )}
      {closing && (
        <CloseProblemModal
          problem={problem}
          onCancel={() => setClosing(false)}
          onSaved={() => {
            setClosing(false);
            refreshAll();
          }}
        />
      )}
      {voiding && (
        <VoidProblemModal
          problem={problem}
          onCancel={() => setVoiding(false)}
          onSaved={() => {
            setVoiding(false);
            refreshAll();
          }}
        />
      )}
      {arranging && (
        <ArrangeCompensationModal
          problem={problem}
          onCancel={() => setArranging(false)}
          onSaved={() => {
            setArranging(false);
            refreshAll();
          }}
          onExecutePayment={(payId) => {
            setArranging(false);
            setExecPaymentId(payId);
          }}
        />
      )}
      {execPaymentId && (
        <ExecutePaymentModal
          paymentId={execPaymentId}
          onCancel={() => setExecPaymentId(undefined)}
          onSaved={() => {
            setExecPaymentId(undefined);
            refreshAll();
          }}
        />
      )}
      {resolvePaymentId && (
        <UnknownResolveModal
          paymentId={resolvePaymentId}
          onCancel={() => setResolvePaymentId(undefined)}
          onSaved={() => {
            setResolvePaymentId(undefined);
            refreshAll();
          }}
        />
      )}
      {viewingTxnId && (
        <FundDetailModal
          id={viewingTxnId}
          canBalance={canBalance}
          canCorrect={canFundCorrect}
          canRefund={canFundRefund}
          onClose={() => {
            setViewingTxnId(undefined);
            refreshAll();
          }}
        />
      )}
    </WorkspacePage>
  );
}
