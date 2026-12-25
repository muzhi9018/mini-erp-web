import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { useAccess, useModel } from '@umijs/max';
import { Alert, Button } from 'antd';
import { type ReactNode, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import FundDetailModal from '@/pages/finance-manager/fund-transaction/FundDetailModal';
import { cny, cny6, financeRoleAllowed } from '@/pages/finance-manager/shared';
import {
  getCompletionEligibility,
  listCompletionRevisions,
  listPostingFailures,
} from '@/services/finance/salesOrderFinance';
import { useStyles as useOrderStyles } from '../shared/style';
import { dateText, money, Paginator, Panel, QueryStatus } from '../shared/ui';
import {
  CompletionBlockers,
  CompletionBreakdown,
  CompletionCostsTable,
  CompletionDiff,
  type DiffRow,
  PostingStatusTag,
  revisionTime,
  VoucherLinks,
} from './completionShared';
import SalesOrderCompletionModal from './SalesOrderCompletionModal';
import SalesOrderPostingModal from './SalesOrderPostingModal';
import SalesOrderRevisionModal from './SalesOrderRevisionModal';

export default function SalesOrderCompletionPanel({
  order,
  completion,
  completionPending,
  completionError,
  retryCompletion,
  costs,
  costsPending,
  costsError,
  retryCosts,
  refresh,
  onShowPayments,
}: {
  order: Sales.Order;
  completion?: Finance.SalesOrderCompletion | null;
  completionPending: boolean;
  completionError?: unknown;
  retryCompletion: () => void;
  costs?: Finance.SalesOrderCost[];
  costsPending: boolean;
  costsError?: unknown;
  retryCosts: () => void;
  refresh: () => void;
  onShowPayments: () => void;
}) {
  const t = useI18n();
  const { styles } = useOrderStyles();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const finance = financeRoleAllowed(initialState?.currentUser?.roleCode);
  const canCreate =
    finance && hasPermission('finance-manager:sales-order-completion:create');
  const canRevise =
    finance && hasPermission('finance-manager:sales-order-completion:revise');
  const canPost =
    finance && hasPermission('finance-manager:sales-order-completion:post');
  const canPostingQuery =
    finance &&
    hasPermission('finance-manager:sales-order-completion:posting-query');
  const canHistory =
    finance && hasPermission('finance-manager:sales-order-completion:history');
  const canFund = hasPermission('finance-manager:fund-transaction:query');
  const canBalance = hasPermission(
    'finance-manager:company-account:balance-query',
  );
  const canCorrect =
    finance && hasPermission('finance-manager:fund-transaction:correct');
  const canRefund =
    finance && hasPermission('finance-manager:fund-transaction:refund');

  const [completing, setCompleting] = useState(false);
  const [revising, setRevising] = useState(false);
  const [postingMode, setPostingMode] = useState<'post' | 'result'>();
  const [ledgerId, setLedgerId] = useState<Finance.Id>();
  const [revisionPage, setRevisionPage] = useState(1);
  const [failurePage, setFailurePage] = useState(1);

  const eligibilityQuery = useQuery({
    queryKey: ['order-completion-eligibility', order.id],
    queryFn: () => getCompletionEligibility(order.id),
    enabled:
      !completion &&
      order.status !== 'CANCELLED' &&
      order.status !== 'COMPLETED',
    retry: false,
  });
  const revisionsQuery = useQuery({
    queryKey: ['order-completion-revisions', order.id, revisionPage],
    queryFn: () => listCompletionRevisions(order.id, revisionPage, 15),
    enabled: Boolean(completion) && canHistory,
    retry: false,
  });
  const failuresQuery = useQuery({
    queryKey: ['posting-failures', order.id, failurePage],
    queryFn: () => listPostingFailures(order.id, failurePage, 15),
    enabled: Boolean(completion?.hasPostingFailure) && canPostingQuery,
    retry: false,
  });

  const receiptSummary = (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Fact
        label={t('order.completionOriginalAmount', '订单原币金额')}
        value={money(order.totalAmount, order.currency)}
      />
      <Fact
        label={t('order.completionTax', '订单税金')}
        value={money(order.taxAmount, order.currency)}
      />
      <Fact
        label={t('order.completionReceivable', '订单应收')}
        value={money(
          order.receivableAmount ?? order.totalAmount + order.taxAmount,
          order.currency,
        )}
      />
      <Fact
        label={t('order.completionEffective', '当前有效收款')}
        value={money(order.effectivePaymentAmount ?? 0, order.currency)}
      />
      <Fact
        label={t('order.completionPendingPayments', '待审核收款')}
        value={money(order.pendingPaymentAmount ?? 0, order.currency)}
      />
    </dl>
  );

  const identitySnapshot = (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Fact
        label={t('order.salesperson', '所属销售员')}
        value={order.salespersonName || '—'}
      />
      <Fact
        label={t('order.agent', '下单时代理')}
        value={order.agentName || t('order.noAgent', '无代理')}
      />
      <Fact
        label={t('order.snapshotSalesRate', '销售提成比例')}
        value={
          order.salespersonCommissionRate != null
            ? `${order.salespersonCommissionRate}%`
            : t('order.notApplicable', '不适用')
        }
      />
      <Fact
        label={t('order.snapshotAgentSalesRate', '代理销售分配比例')}
        value={
          order.agentId && order.agentCommissionShareRate != null
            ? `${order.agentCommissionShareRate}%`
            : t('order.notApplicable', '不适用')
        }
      />
      <Fact
        label={t('order.snapshotAgentProfitRate', '代理公司分配比例')}
        value={
          order.agentId && order.agentProfitShareRate != null
            ? `${order.agentProfitShareRate}%`
            : t('order.notApplicable', '不适用')
        }
      />
    </dl>
  );

  if (order.status === 'CANCELLED') {
    return (
      <Panel title={t('order.completionRecord', '完结记录')}>
        <div className={`${styles.stack} pt-4`}>
          <Alert
            showIcon
            type="info"
            title={t('order.completionNotYet', '尚未完结')}
            description={t(
              'order.completionNotYetHint',
              '订单尚未财务完结；此处不显示正式入账结果。',
            )}
          />
        </div>
      </Panel>
    );
  }

  if (!completion) {
    if (completionPending || completionError) {
      return (
        <Panel title={t('order.completionRecord', '完结记录')}>
          <div className="pt-4">
            <QueryStatus
              pending={completionPending}
              error={completionError}
              retry={retryCompletion}
            />
          </div>
        </Panel>
      );
    }
    return (
      <div className={styles.stack}>
        <Panel title={t('order.eligibilityTitle', '完结资格与阻断')}>
          <div className={`${styles.stack} pt-4`}>
            <Alert
              showIcon
              type="info"
              title={t('order.completionNotYet', '尚未完结')}
              description={t(
                'order.completionNotYetHint',
                '订单尚未财务完结；此处不显示正式入账结果。',
              )}
            />
            <p className={styles.muted}>
              {t(
                'order.completionReceiptNote',
                '客户收款仅作订单收款核对，审核通过不产生公司内部流水或余额变化。',
              )}
            </p>
            {receiptSummary}
            <CompletionBlockers
              orderId={order.id}
              eligibility={eligibilityQuery.data}
              pending={eligibilityQuery.isPending}
              error={eligibilityQuery.error}
              retry={() => void eligibilityQuery.refetch()}
              onShowPayments={onShowPayments}
            />
            <div>
              <h3 className="mb-3 font-semibold">
                {t('order.completionIdentityTitle', '业务身份与比例快照')}
              </h3>
              {identitySnapshot}
            </div>
            {order.status === 'PENDING_COMPLETION' &&
              canCreate &&
              eligibilityQuery.data?.completable && (
                <div>
                  <Button type="primary" onClick={() => setCompleting(true)}>
                    {t('order.completeOrder', '完结订单')}
                  </Button>
                </div>
              )}
          </div>
        </Panel>
        {completing && (
          <SalesOrderCompletionModal
            order={order}
            onCancel={() => setCompleting(false)}
            onSaved={() => {
              setCompleting(false);
              refresh();
            }}
          />
        )}
      </div>
    );
  }

  const postingStatus = completion.postingStatus;
  const isLegacy = postingStatus === 'LEGACY';
  const isPosted = postingStatus === 'POSTED';
  const isPending = postingStatus === 'PENDING_POSTING';
  const title = isLegacy
    ? t('order.completionLegacyTitle', '历史完结记录')
    : isPosted
      ? t('order.completionPostedTitle', '订单完结与已入账记录')
      : t('order.completionPendingTitle', '订单完结与待入账');
  const accountText = [
    completion.accountTitle,
    completion.accountName,
    completion.accountNo,
    [completion.bankName, completion.branchName].filter(Boolean).join(' / '),
  ]
    .filter(Boolean)
    .join(' · ');
  const rateText =
    completion.referenceRate == null
      ? t('order.rateNotApplicable', '不适用')
      : `${completion.referenceRate} · ${
          completion.referenceRateSource === 'MANUAL'
            ? t('order.rateManual', '手填')
            : completion.referenceRateSource === 'DERIVED'
              ? t('order.rateDerived', '推导')
              : t('order.rateNotApplicable', '不适用')
        }`;
  const costList = completion.costs ?? costs ?? [];
  const canRetry =
    isPending &&
    canPost &&
    completion.canPost &&
    Boolean(completion.hasPostingFailure);
  const revisionCount = completion.revisionCount ?? 0;

  const snapshotRows = (revision: Finance.OrderCompletionRevision) => {
    const before = revision.beforeData ?? {};
    const after = revision.afterData ?? {};
    const rows: DiffRow[] = [
      diffRow(
        'settlement',
        t('order.settlementAmount', '实际人民币结算金额（CNY）'),
        cny(before.settlementAmount),
        cny(after.settlementAmount),
      ),
      diffRow(
        'account',
        t('order.completionCompanyAccount', '公司入账账户'),
        before.accountId
          ? `${before.accountId} · V${before.accountVersion ?? '—'}`
          : '—',
        after.accountId
          ? `${after.accountId} · V${after.accountVersion ?? '—'}`
          : '—',
      ),
      diffRow(
        'settledAt',
        t('order.settledAt', '实际结算时间'),
        revisionTime(before.settledAt),
        revisionTime(after.settledAt),
      ),
      diffRow(
        'rate',
        t('order.referenceRateLabel', '结算参考汇率'),
        before.referenceRate == null
          ? t('order.rateNotApplicable', '不适用')
          : String(before.referenceRate),
        after.referenceRate == null
          ? t('order.rateNotApplicable', '不适用')
          : String(after.referenceRate),
      ),
      diffRow(
        'remark',
        t('order.settlementRemark', '结算说明'),
        before.settlementRemark || '—',
        after.settlementRemark || '—',
      ),
      diffRow(
        'purchaseCost',
        t('order.purchaseCost', '采购成本'),
        cny(before.purchaseCostAmount),
        cny(after.purchaseCostAmount),
      ),
      diffRow(
        'otherCost',
        t('order.otherCost', '其他成本'),
        cny(before.otherCostAmount),
        cny(after.otherCostAmount),
      ),
      diffRow(
        'totalCost',
        t('order.totalCost', '总成本'),
        cny(before.totalCostAmount),
        cny(after.totalCostAmount),
      ),
      diffRow(
        'profit',
        t('order.profit', '利润'),
        cny(before.profitAmount),
        cny(after.profitAmount),
      ),
      diffRow(
        'gross',
        t('order.grossCommission', '原始销售提成 S'),
        cny6(before.grossCommission),
        cny6(after.grossCommission),
      ),
      diffRow(
        'a1',
        t('order.agentCommissionShare', '代理销售分配 A1'),
        cny6(before.agentCommissionShare),
        cny6(after.agentCommissionShare),
      ),
      diffRow(
        'a2',
        t('order.agentProfitShare', '代理公司分配 A2'),
        cny6(before.agentProfitShare),
        cny6(after.agentProfitShare),
      ),
      diffRow(
        'sales',
        t('order.salesNetCommission', '销售净提成'),
        cny(before.salespersonAmount),
        cny(after.salespersonAmount),
      ),
      diffRow(
        'agent',
        t('order.agentCommission', '代理佣金'),
        cny(before.agentAmount),
        cny(after.agentAmount),
      ),
      diffRow(
        'final',
        t('order.finalProfit', '公司最终利润'),
        cny(before.finalProfitAmount),
        cny(after.finalProfitAmount),
      ),
    ];
    return rows;
  };

  return (
    <div className={styles.stack}>
      <Panel title={title}>
        <div className={`${styles.stack} pt-4`}>
          <Alert
            showIcon
            type={
              isPosted
                ? 'success'
                : isLegacy
                  ? 'info'
                  : completion.hasPostingFailure
                    ? 'warning'
                    : 'info'
            }
            title={
              isPosted
                ? t(
                    'order.postingPostedAlert',
                    '订单已入账，收入流水、销售提成、代理佣金与公司最终利润已冻结。',
                  )
                : isLegacy
                  ? t(
                      'order.postingLegacyAlert',
                      '历史完结记录只读；不参与自动入账和正式计提。',
                    )
                  : completion.hasPostingFailure
                    ? t(
                        'order.postingFailedAlert',
                        '最近一次入账失败，订单仍为待入账；余额、流水及计提未形成部分结果。',
                      )
                    : t(
                        'order.postingPendingAlert',
                        '订单已完结，当前为待入账状态；尚未增加公司账户余额，也未生成正式计提。',
                      )
            }
          />
          {isPending && completion.hasPostingFailure && (
            <Alert
              showIcon
              type="warning"
              title={t(
                'order.postingFailedRetry',
                '入账失败，请核对失败原因后重试。',
              )}
              description={
                completion.lastPostingFailure?.failureReason ||
                t(
                  'order.postingFailedHint',
                  '入账失败仍属于待入账，核对失败原因后可重试。',
                )
              }
            />
          )}
          <p className={styles.muted}>
            {t(
              'order.completionReceiptNote',
              '客户收款仅作订单收款核对，审核通过不产生公司内部流水或余额变化。',
            )}
          </p>
          {receiptSummary}
          <div>
            <h3 className="mb-3 font-semibold">
              {t('order.completionIdentityTitle', '业务身份与比例快照')}
            </h3>
            {identitySnapshot}
          </div>
        </div>
      </Panel>

      <Panel
        title={t(
          'order.completionSettlementTitle',
          '服务商人民币结算与入账进度',
        )}
      >
        <div className={`${styles.stack} pt-4`}>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Fact
              label={t('order.settlementAmount', '实际人民币结算金额（CNY）')}
              value={cny(completion.settlementAmount)}
            />
            <Fact
              label={t('order.postingStatusLabel', '入账状态')}
              value={
                <PostingStatusTag
                  status={completion.postingStatus}
                  failure={completion.hasPostingFailure}
                />
              }
            />
            <Fact
              label={t('order.postingCurrentVersion', '当前完结版本')}
              value={`V${completion.version}`}
            />
            <Fact
              label={t('order.settledAt', '实际结算时间')}
              value={
                completion.settledAt ? dateText(completion.settledAt) : '—'
              }
            />
            <Fact
              label={t('order.referenceRateLabel', '结算参考汇率')}
              value={rateText}
            />
            <Fact
              label={t('order.completedBy', '完结人 / 时间')}
              value={`${completion.creatorName || '—'} · ${dateText(completion.gmtCreate)}`}
            />
            <Fact
              label={t('order.completionRevisionCount', '修订次数')}
              value={String(revisionCount)}
            />
            <Fact
              label={t(
                'order.completionMonthPayout',
                '完结月份 / 计划发放月份',
              )}
              value={
                completion.completionMonth
                  ? `${completion.completionMonth}${completion.payoutMonth ? ` / ${completion.payoutMonth}` : ''}`
                  : '—'
              }
            />
            {!isLegacy && (
              <Fact
                label={t('order.postingPlanAt', '计划自动入账时间')}
                value={
                  completion.autoPostAt ? dateText(completion.autoPostAt) : '—'
                }
              />
            )}
            <Fact
              label={t('order.postingActualAt', '实际入账时间')}
              value={completion.postedAt ? dateText(completion.postedAt) : '—'}
            />
            <Fact
              label={t('order.postingSourceLabel', '入账方式')}
              value={
                completion.postingSource === 'AUTO'
                  ? t('order.postingSourceAuto', '自动入账')
                  : completion.postingSource === 'MANUAL'
                    ? t('order.postingSourceManual', '手动入账')
                    : '—'
              }
            />
            <Fact
              label={t('order.postingOperator', '入账操作人')}
              value={
                completion.postingSource === 'AUTO'
                  ? t('order.postingSystemTask', '系统任务')
                  : completion.postedByName || '—'
              }
            />
            {finance && (
              <>
                <Fact
                  label={t('order.completionCompanyAccount', '公司入账账户')}
                  value={accountText || '—'}
                />
                <Fact
                  label={t('order.settlementRemark', '结算说明')}
                  value={completion.settlementRemark || '—'}
                />
                <Fact
                  label={t('order.settlementVoucher', '结算凭证')}
                  value={
                    <VoucherLinks
                      attachments={completion.attachments}
                      empty={t('order.revisionNoVoucher', '无凭证')}
                    />
                  }
                />
              </>
            )}
          </dl>
          {!finance && (
            <p className={styles.muted}>
              {t(
                'order.completionNoLedger',
                '入账后生成唯一收入流水；需具备资金流水查询权限才可回查。',
              )}
            </p>
          )}
          {finance && (
            <div className="grid gap-2">
              <h4 className="font-semibold">
                {t('order.completionFundingSource', '资金来源回查')}
              </h4>
              {completion.fundTransactionId && canFund ? (
                <div>
                  <Button
                    type="link"
                    className="!p-0"
                    onClick={() =>
                      setLedgerId(String(completion.fundTransactionId))
                    }
                  >
                    {t('order.completionViewLedger', '查看收入流水')}
                  </Button>
                </div>
              ) : (
                <p className={styles.muted}>
                  {t(
                    'order.completionNoLedger',
                    '入账后生成唯一收入流水；需具备资金流水查询权限才可回查。',
                  )}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {isPending && canPost && completion.canPost && (
              <Button type="primary" onClick={() => setPostingMode('post')}>
                {canRetry
                  ? t('order.retryPosting', '重试手动入账')
                  : t('order.manualPost', '手动入账')}
              </Button>
            )}
            {isPending && canRevise && completion.canRevise && (
              <Button onClick={() => setRevising(true)}>
                {t('order.reviseBeforePosting', '修订入账前数据')}
              </Button>
            )}
            <Button onClick={() => setPostingMode('result')}>
              {t('order.postingResult', '查看入账结果')}
            </Button>
          </div>
          <p className={styles.muted}>
            {t(
              'order.postingFlowNotice',
              '入账由后端手动操作或到期自动任务执行；页面只展示真实状态与触发正式请求，不使用本地计时器判断自动入账。',
            )}
          </p>
        </div>
      </Panel>

      <Panel title={t('order.completionProfitTitle', '提成计算与公司最终利润')}>
        <div className="pt-4">
          <CompletionBreakdown
            data={completion}
            preview={isPending}
            legacy={isLegacy}
          />
        </div>
      </Panel>

      <Panel title={t('order.completionCostsTitle', '订单成本快照')}>
        <div className="pt-4">
          {completion.costs?.length || costs?.length ? (
            <CompletionCostsTable costs={costList} />
          ) : costsPending ? (
            <QueryStatus pending />
          ) : costsError ? (
            <QueryStatus error={costsError} retry={retryCosts} />
          ) : (
            <p className={styles.muted}>
              {t('order.settlementCostsEmpty', '暂无订单成本。')}
            </p>
          )}
        </div>
      </Panel>

      {canPostingQuery && completion.hasPostingFailure && (
        <Panel title={t('order.postingFailureHistory', '入账失败记录')}>
          <div className="pt-4">
            {failuresQuery.isPending || failuresQuery.isError ? (
              <QueryStatus
                pending={failuresQuery.isPending}
                error={failuresQuery.error}
                retry={() => void failuresQuery.refetch()}
              />
            ) : failuresQuery.data?.records.length ? (
              <ProTable<
                NonNullable<typeof failuresQuery.data>['records'][number]
              >
                rowKey={(failure) => String(failure.id)}
                columns={
                  [
                    {
                      title: t('order.postingActualAt', '实际入账时间'),
                      key: 'gmtCreate',
                      render: (_, failure) => (
                        <span className="whitespace-nowrap">
                          {dateText(failure.gmtCreate)}
                        </span>
                      ),
                    },
                    {
                      title: t('order.postingOperator', '入账操作人'),
                      key: 'operator',
                      render: (_, failure) => (
                        <>
                          {failure.createRoleCode === 'SYSTEM'
                            ? t('order.postingSystemTask', '系统任务')
                            : failure.operatorName || '—'}
                          {failure.createRoleCode &&
                            failure.createRoleCode !== 'SYSTEM' && (
                              <div className={styles.muted}>
                                {failure.createRoleCode}
                              </div>
                            )}
                        </>
                      ),
                    },
                    {
                      title: t('order.postingFailureVersion', '尝试版本'),
                      key: 'completionVersion',
                      render: (_, failure) =>
                        `V${failure.completionVersion ?? '—'}`,
                    },
                    {
                      title: t('order.postingFailureReason', '失败原因'),
                      key: 'failureReason',
                      render: (_, failure) => (
                        <span className="whitespace-pre-wrap break-words">
                          {failure.failureReason || '—'}
                        </span>
                      ),
                    },
                  ] satisfies ProColumns<
                    NonNullable<typeof failuresQuery.data>['records'][number]
                  >[]
                }
                dataSource={failuresQuery.data.records}
                loading={failuresQuery.isFetching}
                search={false}
                options={false}
                dateFormatter="string"
                toolBarRender={false}
                cardProps={false}
                pagination={{
                  current: failurePage,
                  pageSize: 15,
                  total: failuresQuery.data.total,
                  showSizeChanger: false,
                  onChange: setFailurePage,
                }}
                scroll={{ x: 760 }}
              />
            ) : (
              <p className={styles.muted}>
                {t('order.postingFailureEmpty', '暂无入账失败记录。')}
              </p>
            )}
          </div>
        </Panel>
      )}

      {canHistory && (
        <Panel title={t('order.completionRevisionsTitle', '入账前修订历史')}>
          <div className={`${styles.stack} pt-4`}>
            {revisionsQuery.isPending || revisionsQuery.isError ? (
              <QueryStatus
                pending={revisionsQuery.isPending}
                error={revisionsQuery.error}
                retry={() => void revisionsQuery.refetch()}
              />
            ) : revisionsQuery.data?.records.length ? (
              <>
                <div className="grid gap-4">
                  {revisionsQuery.data.records.map((revision) => (
                    <article
                      key={String(revision.id)}
                      className="grid min-w-0 gap-3 border-b border-current/10 pb-4"
                    >
                      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <strong>
                          {t('order.revisionVersionLabel', '版本 V{version}', {
                            version: revision.targetVersion,
                          })}
                        </strong>
                        <span>
                          {revision.creatorName || '—'} ·{' '}
                          {revision.operatorRoleCode || '—'} ·{' '}
                          {dateText(revision.gmtCreate)}
                        </span>
                      </header>
                      <p className="whitespace-pre-wrap break-words">
                        {t('order.revisionReason', '修订原因')}:{' '}
                        {revision.afterData?.revisionReason || '—'}
                      </p>
                      <CompletionDiff rows={snapshotRows(revision)} />
                      {(revision.beforeData?.costs?.length ?? 0) > 0 ||
                      (revision.afterData?.costs?.length ?? 0) > 0 ? (
                        <div className="grid gap-3 lg:grid-cols-2">
                          <div className="min-w-0">
                            <h4 className="mb-1 font-semibold">
                              {t('order.revisionCostsBefore', '修订前成本')}
                            </h4>
                            <CompletionCostsTable
                              costs={revision.beforeData?.costs ?? []}
                            />
                          </div>
                          <div className="min-w-0">
                            <h4 className="mb-1 font-semibold">
                              {t('order.revisionCostsAfter', '修订后成本')}
                            </h4>
                            <CompletionCostsTable
                              costs={revision.afterData?.costs ?? []}
                            />
                          </div>
                        </div>
                      ) : null}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <h4 className="mb-1 font-semibold">
                            {t('order.revisionBefore', '原值')} ·{' '}
                            {t('order.settlementVoucher', '结算凭证')}
                          </h4>
                          <VoucherLinks
                            attachments={revision.beforeAttachments}
                            empty={t('order.revisionNoVoucher', '无凭证')}
                          />
                        </div>
                        <div>
                          <h4 className="mb-1 font-semibold">
                            {t('order.revisionAfter', '新值')} ·{' '}
                            {t('order.settlementVoucher', '结算凭证')}
                          </h4>
                          <VoucherLinks
                            attachments={revision.afterAttachments}
                            empty={t('order.revisionNoVoucher', '无凭证')}
                          />
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                <Paginator
                  page={revisionPage}
                  total={revisionsQuery.data.total}
                  onChange={setRevisionPage}
                />
              </>
            ) : (
              <p className={styles.muted}>
                {t('order.completionRevisionsEmpty', '暂无入账前修订记录。')}
              </p>
            )}
          </div>
        </Panel>
      )}

      {completing && (
        <SalesOrderCompletionModal
          order={order}
          onCancel={() => setCompleting(false)}
          onSaved={() => {
            setCompleting(false);
            refresh();
          }}
        />
      )}
      {revising && (
        <SalesOrderRevisionModal
          order={order}
          completion={completion}
          onCancel={() => setRevising(false)}
          onSaved={() => {
            setRevising(false);
            refresh();
          }}
        />
      )}
      {postingMode && (
        <SalesOrderPostingModal
          orderId={order.id}
          orderNumber={order.orderNumber}
          customerName={order.customerName}
          readOnly={postingMode === 'result'}
          onClose={() => setPostingMode(undefined)}
          onSaved={() => {
            setPostingMode(undefined);
            refresh();
          }}
        />
      )}
      {ledgerId && (
        <FundDetailModal
          id={ledgerId}
          canBalance={canBalance}
          canCorrect={canCorrect}
          canRefund={canRefund}
          onClose={() => setLedgerId(undefined)}
        />
      )}
    </div>
  );
}

function diffRow(
  key: string,
  label: string,
  before: string,
  after: string,
): DiffRow {
  return { key, label, before, after, changed: before !== after };
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  const { styles } = useOrderStyles();
  return (
    <div className="min-w-0">
      <dt className={`${styles.muted} !text-[12px]`}>{label}</dt>
      <dd className="mt-1 break-words">{value}</dd>
    </div>
  );
}
