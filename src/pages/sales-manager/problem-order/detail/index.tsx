import { useMutation, useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Alert, App, Button, Progress, Tag } from 'antd';
import { useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import financeZh from '@/locales/zh-CN/finance';
import problemZh from '@/locales/zh-CN/problem';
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
  const t = useI18n();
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
      if (!sub)
        throw new Error(
          t(
            'problem.valRandomUnavailable',
            '当前浏览器不支持安全随机生成，无法创建幂等请求键',
          ),
        );
      startSubRef.current = sub;
      return startProblemProcessing({ ...core, requestId: sub.requestId });
    },
    onSuccess: () => {
      message.success(t('problem.msgStarted', '问题单已进入处理中'));
      refreshFinance(['problem']);
    },
    onError: (cause) => {
      message.error(
        errorMessage(cause, t('problem.actionFailed', '操作失败，请稍后重试')),
      );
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
        title={t('problem.detailTitle', '问题单详情')}
        actions={
          <Button onClick={() => history.push(problemPath)}>
            {t('problem.backToList', '返回列表')}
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
            {t('problem.backToList', '返回列表')}
          </Button>
          {canViewOrder && (
            <Button
              onClick={() => history.push(orderDetailPath(problem.orderId))}
            >
              {t('problem.viewOriginalOrder', '查看原订单')}
            </Button>
          )}
          {problem.canEdit && (
            <Button onClick={() => history.push(problemEditPath(problem.id))}>
              {t('problem.actionEdit', '编辑')}
            </Button>
          )}
          {problem.canStartProcessing && (
            <Button
              loading={startMutation.isPending}
              onClick={() => startMutation.mutate(problem)}
            >
              {t('problem.actionStart', '开始处理')}
            </Button>
          )}
          {problem.canSupplement && (
            <Button onClick={() => setSupplementing(true)}>
              {t('problem.actionSupplement', '补充说明')}
            </Button>
          )}
          {problem.canConfirm && (
            <Button type="primary" onClick={() => setConfirmMode('confirm')}>
              {t('problem.actionConfirm', '财务确认方案')}
            </Button>
          )}
          {problem.canSubmitChange && (
            <Button onClick={() => setConfirmMode('change')}>
              {t('problem.actionSubmitChange', '变更财务方案')}
            </Button>
          )}
          {problem.canReconfirm && (
            <Button type="primary" onClick={() => setReconfirming(true)}>
              {t('problem.actionReconfirm', '重新确认方案')}
            </Button>
          )}
          {canExecutePay && unknownPayment && (
            <Button
              type="primary"
              danger
              onClick={() => setResolvePaymentId(unknownPayment.id)}
            >
              {t('problem.actionResolveUnknown', '核对原结果')}
            </Button>
          )}
          {canExecutePay && problem.canArrangePayment && (
            <Button type="primary" onClick={() => setArranging(true)}>
              {t('problem.actionArrangePay', '安排 / 补记赔付')}
            </Button>
          )}
          {canExecutePay && !unknownPayment && executablePayment && (
            <Button
              type={problem.canArrangePayment ? 'default' : 'primary'}
              onClick={() => setExecPaymentId(executablePayment.id)}
            >
              {t('problem.actionExecutePay', '执行赔付')}
            </Button>
          )}
          {problem.status !== 'CLOSED' &&
            problem.status !== 'VOIDED' &&
            hasPermission('sales-manager:sales-order-problem:close') && (
              <Button onClick={() => setClosing(true)}>
                {t('problem.actionClose', '关闭问题单')}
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
                {t('problem.actionVoid', '作废')}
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
            title={t(
              'problem.detailVoidedBanner',
              '该问题单已作废，已退出有效计损统计，且关联未执行赔付付款单已联动释放。',
            )}
            description={
              problem.voidReason
                ? `${t('problem.detailVoidReason', '作废原因')}：${problem.voidReason}`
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
                ? t(
                    'problem.detailClosedUnsettledAnomaly',
                    '当前问题单状态为已关闭，但仍存在剩余未结清赔付 {remaining}，请联系管理员核对资金与单据状态。',
                    {
                      remaining: cny(centsText(compRemainingCents)),
                    },
                  )
                : t(
                    'problem.detailClosedBanner',
                    '该问题单已关闭，记录永久留存只读。',
                  )
            }
          />
        )}
        {showReopenedBanner && latestReopenChange && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'problem.detailReopenedBannerTitle',
              '原已关闭问题单已因赔付退款/更正恢复为处理中',
            )}
            description={
              <div className="grid gap-1 text-xs">
                <div>
                  {latestReopenChange.afterData?.reopenReason ||
                    t(
                      'problem.reopenDefaultReason',
                      '赔付资金发生退款、冲正或更正后有效已付净额低于确认赔付总额，问题单已自动恢复为处理中',
                    )}
                </div>
                <div className="text-[var(--ant-color-text-secondary)]">
                  {t(
                    'problem.detailReopenedMeta',
                    '恢复操作人：{operator} · {time}',
                    {
                      operator: latestReopenChange.operatorName || '—',
                      time: dateText(latestReopenChange.gmtCreate),
                    },
                  )}
                  {latestCloseChange
                    ? ` · ${t(
                        'problem.detailOriginalCloseMeta',
                        '原关闭记录：{operator} · {time}',
                        {
                          operator: latestCloseChange.operatorName || '—',
                          time: dateText(latestCloseChange.gmtCreate),
                        },
                      )}`
                    : ''}
                </div>
                <div>
                  {t(
                    'problem.detailReopenedNextStep',
                    '退款不会自动发起重新支付，也不会自动修改人民币确认损失；请核对后继续补付剩余金额，或通过「变更财务方案」调整赔付总额，重新结清后方可再次关闭。',
                  )}
                </div>
              </div>
            }
          />
        )}
        {problem.hasUnknownTransaction && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'problem.detailUnknownBanner',
              '当前存在结果待核对的赔付交易，核实完成前禁止重复付款、财务变更、关闭或作废。',
            )}
          />
        )}
        {problem.financeConfirmStatus === 'CHANGE_PENDING' && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'problem.detailPendingChangeTitle',
              '存在待确认财务变更（原生效版本仍有效，待确认变更尚未生效）',
            )}
            description={
              problem.draftRevision?.changeReason
                ? `${t('problem.detailPendingChangeReason', '变更原因')}：${problem.draftRevision.changeReason}`
                : undefined
            }
            action={
              problem.canReconfirm ? (
                <Button
                  size="small"
                  type="primary"
                  onClick={() => setReconfirming(true)}
                >
                  {t('problem.actionReconfirm', '重新确认方案')}
                </Button>
              ) : undefined
            }
          />
        )}
        {problem.deductionStatus === 'PENDING' && (
          <Alert
            showIcon
            type="info"
            title={t(
              'problem.detailDeductionBanner',
              '当前包含待处理的例外扣销售提成决定（仅登记责任，未执行扣薪），处理完成前无法关闭问题单。',
            )}
          />
        )}
        {problem.financeConfirmStatus === 'UNCONFIRMED' &&
          problem.status !== 'VOIDED' && (
            <Alert
              showIcon
              type="info"
              title={t(
                'problem.detailUnconfirmedBanner',
                '当前尚未完成财务确认，填写的金额仅为草稿参考，尚未计入经营结果且不可安排赔付。',
              )}
            />
          )}

        {/* 顶部 4 张核心财务指标卡 */}
        <section
          className={styles.stats}
          aria-label={t('problem.detailTitle', '问题单详情')}
        >
          <div className={styles.stat}>
            <span>{t('problem.statConfirmedLoss', '人民币确认损失')}</span>
            <strong>
              {problem.confirmedLossAmount != null
                ? cny(problem.confirmedLossAmount)
                : t('problem.unconfirmedLossInline', '待财务确认')}
            </strong>
            <small>
              {problem.confirmedNewLossAmount != null
                ? t('problem.newLossInline', '新增计损 {amount}', {
                    amount: cny(problem.confirmedNewLossAmount),
                  })
                : t('problem.confirmUnconfirmed', '未确认')}
            </small>
          </div>
          <div className={styles.stat}>
            <span>
              {t('problem.statConfirmedCompensation', '确认赔付总额')}
            </span>
            <strong>{cny(problem.confirmedCompensationAmount ?? 0)}</strong>
            {compTotalCents > 0n ? (
              <div className="mt-1">
                <Progress percent={compPercent} size="small" />
              </div>
            ) : (
              <small>{t('problem.compNoCompensation', '无需赔付')}</small>
            )}
          </div>
          <div className={styles.stat}>
            <span>{t('problem.detailCompSixPaid', '有效已付净额')}</span>
            <strong className="text-[var(--ant-color-success)]">
              {cny(problem.paidCompensationAmount ?? 0)}
            </strong>
            <small>
              {transactions.length > 0
                ? t('problem.recordCount', '共 {count} 条', {
                    count: transactions.length,
                  })
                : t('problem.detailNoTransactions', '暂无已登记的赔付资金流水')}
            </small>
          </div>
          <div className={styles.stat}>
            <span>{t('problem.detailCompSixRemaining', '剩余待付金额')}</span>
            <strong className="text-[var(--ant-color-primary-text)]">
              {cny(problem.remainingCompensationAmount ?? 0)}
            </strong>
            <small>
              {t('problem.detailCompSixSchedulable', '尚可新安排额度')}{' '}
              {cny(problem.schedulableCompensationAmount ?? 0)}
            </small>
          </div>
        </section>

        {/* 待确认变更对比（清楚区分当前有效结果与待确认变更） */}
        {pendingDiffs.length > 0 && (
          <Panel
            title={t(
              'problem.detailPendingChangeTitle',
              '存在待确认财务变更（原生效版本仍有效，待确认变更尚未生效）',
            )}
          >
            <div className="mt-3 grid gap-3">
              {problem.draftRevision?.changeReason && (
                <div className="rounded bg-[var(--ant-color-warning-bg)] px-3 py-2 text-xs">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {t('problem.detailPendingChangeReason', '变更原因')}：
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
          title={t('problem.detailSectionCompensation', '赔付进度与关联付款单')}
          action={
            canExecutePay && problem.canArrangePayment ? (
              <Button type="primary" onClick={() => setArranging(true)}>
                {t('problem.actionArrangePay', '安排 / 补记赔付')}
              </Button>
            ) : undefined
          }
        >
          <div className="mt-3 grid gap-4">
            <dl className="grid gap-3 rounded-lg bg-[var(--ant-color-fill-quaternary)] p-3 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailCompSixConfirmed', '确认赔付总额')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.confirmedCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailCompSixScheduled', '已安排付款总额')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.scheduledCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailCompSixUnexecuted', '已安排未执行占用')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.unexecutedScheduledAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailCompSixPaid', '有效已付净额')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-success)]">
                  {cny(problem.paidCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailCompSixRemaining', '剩余待付金额')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(problem.remainingCompensationAmount ?? 0)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailCompSixSchedulable', '尚可新安排额度')}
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
                  t('problem.detailPayColDoc', '付款单号'),
                  t('problem.detailPayColPayee', '收款资料快照（保留前导零）'),
                  t('problem.detailPayColLocked', '锁定金额'),
                  t('problem.detailPayColPaid', '已付净额'),
                  t('problem.detailPayColRemaining', '剩余可付'),
                  t('problem.detailPayColStatus', '状态'),
                  t('problem.detailPayColAction', '操作'),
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
                            : t('problem.detailBankMasked', '已按权限脱敏')}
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
                              {t('problem.actionDetail', '详情')}
                            </Button>
                          ) : (
                            <span className={styles.muted}>
                              {t('problem.readOnly', '只读')}
                            </span>
                          )}
                          {canExecutePay && pay.hasUnknownTransaction && (
                            <Button
                              type="link"
                              size="small"
                              danger
                              onClick={() => setResolvePaymentId(pay.id)}
                            >
                              {t('problem.actionResolveUnknown', '核对原结果')}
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
                                {t('problem.actionExecutePay', '执行赔付')}
                              </Button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </GridTable>
            ) : (
              <p className={styles.muted}>
                {t('problem.detailNoPayments', '尚未安排赔付付款单')}
              </p>
            )}

            {/* 资金退款/冲正净额拆解（当存在退款或更正流水时清晰区分原始实付、累计退款、有效已付净额与剩余责任） */}
            {canFundQuery && hasFundAdjustmentSummary && (
              <dl className="grid gap-3 rounded-lg border border-[var(--ant-color-warning-border)] bg-[var(--ant-color-warning-bg)] p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className={styles.muted}>
                    {t('problem.detailRefundGrossPaid', '原始有效实付支出')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {cny(centsText(grossOutflowCents))}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('problem.detailRefundTotal', '累计真实退款')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-warning-text-active)]">
                    {cny(centsText(totalRefundCents))}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('problem.detailCompSixPaid', '有效已付净额')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-success)]">
                    {cny(problem.paidCompensationAmount ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t(
                      'problem.detailRefundRemainingLiability',
                      '剩余赔付责任',
                    )}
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
                title={t(
                  'problem.detailTransactionsTrimmed',
                  '当前角色无资金流水查看权限，资金流水及银行收款敏感信息已按权限裁剪。',
                )}
              />
            ) : transactions.length > 0 ? (
              <GridTable
                minimum={860}
                alignRight={canBalance ? [3, 4] : [3]}
                headers={[
                  t('problem.detailTxnColNo', '流水号 / 状态'),
                  t('problem.detailTxnColType', '类型'),
                  t('problem.detailTxnColAccount', '公司账户'),
                  t('problem.detailTxnColAmount', '金额（CNY）'),
                  ...(canBalance
                    ? [t('problem.detailTxnColBalance', '入账后余额')]
                    : []),
                  t('problem.detailTxnColTime', '实际发生 / 入账时间'),
                  t('problem.detailTxnColVoucher', '回单 / 备注'),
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
                        {t(
                          `finance.${transactionTypeKey(txn.transactionType)}`,
                          (financeZh as Record<string, string>)[
                            transactionTypeKey(txn.transactionType)
                          ],
                        )}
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
                            {t('problem.detailTxnViewOrigin', '查看原流水')}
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
              <p className={styles.muted}>
                {t('problem.detailNoTransactions', '暂无已登记的赔付资金流水')}
              </p>
            )}
          </div>
        </Panel>

        {/* 五、财务确认版本历史 & 操作历史 */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel
            title={t('problem.detailSectionRevisions', '财务确认版本历史')}
          >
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
                            {t(
                              `problem.${revisionStatusKey(rev.status)}`,
                              (problemZh as Record<string, string>)[
                                revisionStatusKey(rev.status)
                              ],
                            )}
                          </Tag>
                          <span className="font-mono">
                            {t('problem.detailVersionTag', '版本 V{version}', {
                              version: rev.version,
                            })}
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
                            {t(
                              'problem.fieldLossAmount',
                              '人民币确认损失（CNY）',
                            )}
                          </dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.lossAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={styles.muted}>
                            {t('problem.statNewLoss', '本次新增计损')}
                          </dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.newLossAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className={styles.muted}>
                            {t(
                              'problem.fieldCompensationAmount',
                              '确认人民币赔付总额（CNY）',
                            )}
                          </dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.compensationAmount ?? 0)}
                          </dd>
                        </div>
                        <div>
                          <dt className={styles.muted}>
                            {t(
                              'problem.fieldDeductionAmount',
                              '本次拟扣人民币金额（CNY）',
                            )}
                          </dt>
                          <dd className="m-0 font-semibold">
                            {cny(rev.deductionAmount ?? 0)}
                          </dd>
                        </div>
                      </dl>
                      {rev.changeReason && (
                        <div className="mt-1.5 text-[var(--ant-color-text-secondary)]">
                          {t('problem.detailPendingChangeReason', '变更原因')}：
                          {rev.changeReason}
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
                                  (
                                  {t(
                                    `problem.${lossSourceTypeKey(li.sourceType)}`,
                                    (problemZh as Record<string, string>)[
                                      lossSourceTypeKey(li.sourceType)
                                    ],
                                  )}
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
                <p className={styles.muted}>
                  {t('problem.detailNoRevisions', '暂无财务版本记录')}
                </p>
              )}
            </div>
          </Panel>

          <Panel title={t('problem.detailSectionHistory', '操作历史')}>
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
