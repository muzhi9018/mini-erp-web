import { useQuery } from '@tanstack/react-query';
import { history, useAccess, useModel } from '@umijs/max';
import { Alert, Button, Tag } from 'antd';
import { type ReactNode, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { rememberOrderDetailReturn } from '@/models/orderFilters';
import FundDetailModal from '@/pages/finance-manager/fund-transaction/FundDetailModal';
import { payoutRoleLabel } from '@/pages/finance-manager/payouts/shared';
import { financeRoleAllowed } from '@/pages/finance-manager/shared';
import { getFundTransaction } from '@/services/finance/fundTransaction';
import {
  getCompletionEligibility,
  listCompletionRevisions,
  listPostingFailures,
} from '@/services/finance/salesOrderFinance';
import { listOrderPayments } from '@/services/finance/salesOrderPayment';
import { useStyles as useOrderStyles } from '../shared/style';
import { dateText, Paginator, Panel, QueryStatus } from '../shared/ui';
import {
  CompletionBlockers,
  CompletionBreakdown,
  CompletionCostsTable,
  CompletionDiff,
  cnyTrimmed,
  type DiffRow,
  PostingStatusTag,
  revisionTime,
  VoucherLinks,
} from './completionShared';
import { DetailEmpty, DetailPanel } from './detail/DetailPanel';
import SalesOrderCompletionModal from './SalesOrderCompletionModal';
import SalesOrderHistory from './SalesOrderHistory';
import SalesOrderPostingModal from './SalesOrderPostingModal';
import SalesOrderProblemPanel from './SalesOrderProblemPanel';
import SalesOrderRevisionModal from './SalesOrderRevisionModal';
import { orderCny, orderCny6, orderMoney, PaymentStatusTag } from './shared';
import { useOrderStyles as useDetailStyles } from './style';

export default function SalesOrderCompletionPanel({
  order,
  cancelActorText,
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
  purchaseNumbers,
  canReadPayments,
  knownUserNames,
}: {
  order: Sales.Order;
  cancelActorText?: string;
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
  purchaseNumbers: Map<string, string>;
  canReadPayments: boolean;
  knownUserNames: Record<string, string>;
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
  const [posting, setPosting] = useState(false);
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

  const { styles: ui } = useDetailStyles();
  const scope = useUserScopeKey();
  const fundId =
    finance && canFund && completion?.fundTransactionId
      ? String(completion.fundTransactionId)
      : undefined;
  const ledger = useQuery({
    queryKey: ['fund-transaction', scope, fundId],
    queryFn: () => getFundTransaction(String(fundId)),
    enabled: !!fundId,
    retry: false,
  });
  const receiptSummary = (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Fact
        label={t('order.completionOriginalAmount', '订单原币金额')}
        value={orderMoney(order.totalAmount, order.currency)}
      />
      <Fact
        label={t('order.completionTax', '订单税金')}
        value={orderMoney(order.taxAmount, order.currency)}
      />
      <Fact
        label={t('order.completionReceivable', '订单应收')}
        value={orderMoney(
          order.receivableAmount ?? order.totalAmount + order.taxAmount,
          order.currency,
        )}
      />
      <Fact
        label={t('order.completionEffective', '当前有效收款')}
        value={orderMoney(order.effectivePaymentAmount, order.currency)}
      />
      <Fact
        label={t('order.completionPendingPayments', '待审核收款')}
        value={orderMoney(order.pendingPaymentAmount, order.currency)}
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

  const relatedHistory = (
    <>
      <SalesOrderProblemPanel order={order} />
      <SalesOrderHistory order={order} knownUserNames={knownUserNames} />
    </>
  );
  if (order.status === 'CANCELLED') {
    const actor =
      cancelActorText ||
      (order.cancelledBy != null ? String(order.cancelledBy) : '—');
    return (
      <>
        <DetailPanel title={t('order.completionRecordTitle', '完结与入账记录')}>
          <DetailEmpty
            title={t(
              'order.cancelledCompletionEmptyTitle',
              '订单已取消，不可完结或入账',
            )}
            description={t(
              'order.cancelledCompletionEmptyDesc',
              '本单已于 {time} 由 {actor} 取消，永久不可恢复；不产生完结收入、公司账户入账或提成。',
              {
                time: order.cancelledAt ? dateText(order.cancelledAt) : '—',
                actor,
              },
            )}
          />
        </DetailPanel>
        {relatedHistory}
      </>
    );
  }

  if (!completion) {
    if (completionPending || completionError || order.status === 'COMPLETED') {
      return (
        <Panel title={t('order.completionRecord', '完结记录')}>
          <div className="pt-4">
            {!completionPending && !completionError ? (
              <DetailEmpty title={t('order.noSnapshot', '完结快照暂不可用')} />
            ) : (
              <QueryStatus
                pending={completionPending}
                error={completionError}
                retry={retryCompletion}
              />
            )}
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
        {relatedHistory}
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
  const isPosted = postingStatus === 'POSTED';
  const isPending = postingStatus === 'PENDING_POSTING';
  const title =
    !isPosted && !isPending
      ? t('order.completionLegacyTitle', '历史完结记录')
      : isPosted
        ? t('order.completionPostedTitle', '订单完结与已入账记录')
        : t('order.pendingPreview', '订单完结与待入账预览');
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
      : `${completion.referenceRate} CNY / ${order.currency} · ${
          completion.referenceRateSource === 'MANUAL'
            ? t('order.rateManual', '手填')
            : completion.referenceRateSource === 'DERIVED'
              ? t('order.rateDerived', '推导')
              : t('order.rateNotApplicable', '不适用')
        }`;
  const costList = completion.costs ?? costs ?? [];
  const canRetry = Boolean(
    completion.hasPostingFailure || completion.canRetryPosting,
  );
  const creator =
    [
      completion.creatorName,
      completion.createRoleCode &&
        payoutRoleLabel(t, completion.createRoleCode),
    ]
      .filter(Boolean)
      .join(' · ') || '—';

  const formatRevisionAccount = (
    accountTitle?: string | null,
    accountId?: Finance.Id | null,
    accountVersion?: number | null,
  ) => {
    if (accountTitle) {
      return accountVersion != null
        ? `${accountTitle} · V${accountVersion}`
        : accountTitle;
    }
    return accountId ? `${accountId} · V${accountVersion ?? '—'}` : '—';
  };

  const revisionRate = (data: Finance.CompletionSnapshot) =>
    [
      data.referenceRate,
      data.referenceRateSource === 'MANUAL'
        ? t('order.rateManual', '手填')
        : data.referenceRateSource === 'DERIVED'
          ? t('order.rateDerived', '推导')
          : data.referenceRateSource === 'NOT_APPLICABLE'
            ? t('order.rateNotApplicable', '不适用')
            : null,
    ]
      .filter((value) => value != null)
      .join(' · ') || '—';
  const snapshotRows = (revision: Finance.OrderCompletionRevision) => {
    const before = revision.beforeData ?? {};
    const after = revision.afterData ?? {};
    const rows: DiffRow[] = [
      diffRow(
        'settlement',
        t('order.settlementAmount', '实际人民币结算金额（CNY）'),
        orderCny(before.settlementAmount),
        orderCny(after.settlementAmount),
      ),
      diffRow(
        'account',
        t('order.completionCompanyAccount', '公司入账账户'),
        formatRevisionAccount(
          revision.beforeAccountTitle,
          before.accountId,
          before.accountVersion,
        ),
        formatRevisionAccount(
          revision.afterAccountTitle,
          after.accountId,
          after.accountVersion,
        ),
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
        revisionRate(before),
        revisionRate(after),
      ),
      diffRow(
        'base',
        t('order.commissionBase', '提成基数 B（CNY）'),
        orderCny(before.commissionBase),
        orderCny(after.commissionBase),
      ),
      diffRow(
        'plan',
        t('order.postingPlanAt', '计划自动入账时间'),
        revisionTime(before.autoPostAt),
        revisionTime(after.autoPostAt),
      ),
      diffRow(
        'proof',
        t('order.revisionVoucher', '结算凭证变化'),
        revision.beforeAttachments
          ?.map((file) => file.originalName)
          .join(' · ') || '—',
        revision.afterAttachments
          ?.map((file) => file.originalName)
          .join(' · ') || '—',
      ),
      diffRow(
        'remark',
        t('order.settlementRemark', '结算说明'),
        before.settlementRemark || '—',
        after.settlementRemark || '—',
      ),
      diffRow(
        'purchaseCost',
        t('order.purchaseCost', '采购成本（CNY）'),
        orderCny(before.purchaseCostAmount),
        orderCny(after.purchaseCostAmount),
      ),
      diffRow(
        'otherCost',
        t('order.otherCost', '其他成本（CNY）'),
        orderCny(before.otherCostAmount),
        orderCny(after.otherCostAmount),
      ),
      diffRow(
        'totalCost',
        t('order.totalCost', '总成本（CNY）'),
        orderCny(before.totalCostAmount),
        orderCny(after.totalCostAmount),
      ),
      diffRow(
        'profit',
        t('order.preCommissionProfit', '提成前利润（CNY）'),
        orderCny(before.profitAmount),
        orderCny(after.profitAmount),
      ),
      diffRow(
        'gross',
        t('order.grossCommission', '原始销售提成 S（CNY）'),
        cnyTrimmed(before.grossCommission),
        cnyTrimmed(after.grossCommission),
      ),
      diffRow(
        'a1',
        t('order.agentCommissionShare', '代理销售分配 A1（CNY）'),
        cnyTrimmed(before.agentCommissionShare),
        cnyTrimmed(after.agentCommissionShare),
      ),
      diffRow(
        'a2',
        t('order.agentProfitShare', '代理公司分配 A2（CNY）'),
        cnyTrimmed(before.agentProfitShare),
        cnyTrimmed(after.agentProfitShare),
      ),
      diffRow(
        'sales',
        t('order.salesNetCommission', '销售净提成（CNY）'),
        orderCny(before.salespersonAmount),
        orderCny(after.salespersonAmount),
      ),
      diffRow(
        'agent',
        t('order.agentCommission', '代理佣金（CNY）'),
        orderCny(before.agentAmount),
        orderCny(after.agentAmount),
      ),
      diffRow(
        'final',
        t('order.finalProfit', '公司最终利润（CNY）'),
        orderCny(before.finalProfitAmount),
        orderCny(after.finalProfitAmount),
      ),
    ];
    if (before.costs && after.costs) {
      const describe = (cost: Finance.CompletionCostSnapshot) =>
        [
          cost.costItemName,
          orderCny(cost.amount),
          cost.occurredAt && revisionTime(cost.occurredAt),
          cost.remark,
        ]
          .filter(Boolean)
          .join(' · ');
      const previous = before.costs.map(describe);
      const next = after.costs.map(describe);
      // 同名成本可重复，按条目逐一抵消未变化的记录。
      for (let i = previous.length - 1; i >= 0; i--) {
        const match = next.indexOf(previous[i]);
        if (match < 0) continue;
        previous.splice(i, 1);
        next.splice(match, 1);
      }
      if (previous.length || next.length)
        rows.push(
          diffRow(
            'costs',
            t('order.costDetailTitle', '成本明细'),
            previous.join(' / ') || '—',
            next.join(' / ') || '—',
          ),
        );
    }
    return rows;
  };

  const source =
    completion.postingSource === 'AUTO'
      ? t('order.postingSourceAuto', '自动入账')
      : completion.postingSource === 'MANUAL'
        ? t('order.postingSourceManual', '手动入账')
        : '—';
  const actor =
    completion.postingSource === 'AUTO'
      ? t('order.postingSystemTask', '系统任务')
      : completion.postedByName || ledger.data?.creatorName || '—';
  const operator = [
    actor,
    ledger.data?.createRoleCode &&
      payoutRoleLabel(t, ledger.data.createRoleCode),
  ]
    .filter(Boolean)
    .join(' · ');
  const result = (
    label: string,
    amount: number | null | undefined,
    subtract = false,
  ) => (
    <div>
      <dt>{label}</dt>
      <dd>
        {subtract && amount != null ? '− ' : ''}
        {orderCny(amount)}
      </dd>
    </div>
  );
  const settlement = t(
    'order.providerSettlement',
    '服务商人民币结算金额（CNY）',
  );
  const rate = (value?: number | null) => (value == null ? '—' : `${value}%`);
  const na = t('order.notApplicable', '不适用');
  const openLedger = () => setLedgerId(fundId);
  const ledgerLink = fundId && (
    <button type="button" className="record-link" onClick={openLedger}>
      {ledger.data?.ledgerNumber ||
        t('order.completionViewLedger', '查看收入流水')}
    </button>
  );
  const remember = () =>
    rememberOrderDetailReturn({ orderId: String(order.id), tab: 'closing' });
  const version = t('order.recordVersion', '版本');
  const payroll =
    initialState?.currentUser?.roleCode === 'SALES' &&
    hasPermission('finance-manager:sales-payroll:query');
  const historyPanel = (
    <details>
      <summary>{t('order.changeHistory', '变更与审核历史')}</summary>
      <SalesOrderHistory order={order} knownUserNames={knownUserNames} />
    </details>
  );
  const revisionHistory = canHistory && (
    <DetailPanel title={t('order.editHistory', '入账前财务修改历史')}>
      {revisionsQuery.isPending || revisionsQuery.isError ? (
        <QueryStatus
          pending={revisionsQuery.isPending}
          error={revisionsQuery.error}
          retry={() => void revisionsQuery.refetch()}
        />
      ) : revisionsQuery.data.records.length ? (
        <>
          <RecordTable
            labels={[
              version,
              t('order.editTime', '修改时间'),
              t('order.editActor', '操作人 / 角色'),
              t('order.editReason', '修改原因'),
              t('order.editChanges', '变更明细（前后值）'),
            ]}
          >
            {revisionsQuery.data.records.map((revision) => {
              const rows = snapshotRows(revision);
              const before = revision.beforeData;
              const after = revision.afterData;
              // 完结从 0 开始计版，入账也会递增数据库版本。修订标签展示从 V1 开始的快照序号。
              return (
                <tr key={revision.id}>
                  <td className="whitespace-nowrap">
                    {before?.version != null && after?.version != null
                      ? `V${before.version + 1} → V${after.version + 1}`
                      : '—'}
                  </td>
                  <td className="whitespace-nowrap">
                    {dateText(revision.gmtCreate)}
                  </td>
                  <td>
                    {revision.creatorName || '—'}
                    <small>
                      {revision.operatorRoleCode
                        ? payoutRoleLabel(t, revision.operatorRoleCode)
                        : '—'}
                    </small>
                  </td>
                  <td>{after?.revisionReason || '—'}</td>
                  <td>
                    {rows
                      .filter((row) => row.changed)
                      .map((row) => (
                        <div key={row.key}>
                          <strong>{row.label}</strong> {row.before} →{' '}
                          {row.after}
                        </div>
                      ))}
                    <details>
                      <summary>
                        {t('order.fullRevision', '完整快照及凭证')} (
                        {before?.version ?? '—'} → {after?.version ?? '—'})
                      </summary>
                      <CompletionDiff rows={rows} />
                      {(revision.beforeData?.costs?.length ?? 0) > 0 ||
                      (revision.afterData?.costs?.length ?? 0) > 0 ? (
                        <div className="grid min-w-0 gap-4 [&>*]:min-w-0">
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
                    </details>
                  </td>
                </tr>
              );
            })}
          </RecordTable>
          {revisionsQuery.data.total > 15 && (
            <Paginator
              page={revisionPage}
              total={revisionsQuery.data.total}
              onChange={setRevisionPage}
            />
          )}
        </>
      ) : (
        <DetailEmpty
          title={t('order.noEdits', '暂无入账前修改记录')}
          description={t(
            'order.noEditsHint',
            '入账前如修订结算金额、账户、依据或人工成本，将在此保留每次修改的原因、前后值、人员、角色、时间和版本。',
          )}
        />
      )}
    </DetailPanel>
  );
  if (!isPosted && !isPending) {
    return (
      <div className={styles.stack}>
        <DetailPanel padded title={title}>
          {receiptSummary}
          {identitySnapshot}
          <dl className={ui.detailMetadata}>
            <Fact
              label={settlement}
              value={orderCny(completion.settlementAmount)}
            />
            <Fact
              label={t('order.referenceRateLabel', '结算参考汇率')}
              value={rateText}
            />
            <Fact
              label={t('order.completedBy', '完结人 / 时间')}
              value={`${completion.creatorName || '—'} · ${dateText(completion.gmtCreate)}`}
            />
            <Fact label={version} value={`V${completion.version}`} />
            <Fact
              label={t('order.settledAt', '实际结算时间')}
              value={
                completion.settledAt ? dateText(completion.settledAt) : '—'
              }
            />
            <Fact
              label={t(
                'order.completionMonthPayout',
                '完结月份 / 计划发放月份',
              )}
              value={
                [completion.completionMonth, completion.payoutMonth]
                  .filter(Boolean)
                  .join(' / ') || '—'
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
                  value={<VoucherLinks attachments={completion.attachments} />}
                />
              </>
            )}
          </dl>
          <CompletionBreakdown data={completion} legacy />
          {costsError && !completion.costs ? (
            <QueryStatus error={costsError} retry={retryCosts} />
          ) : (
            <CompletionCostsTable costs={costList} />
          )}
        </DetailPanel>
        {revisionHistory}
        <SalesOrderProblemPanel order={order} />
        {historyPanel}
      </div>
    );
  }
  return (
    <DetailPanel title={title} padded>
      <div className={ui.record}>
        {isPending && completion.hasPostingFailure && (
          <Alert
            type="warning"
            showIcon
            title={t(
              'order.postingFailedRetry',
              '入账失败，请核对失败原因后重试。',
            )}
            description={
              canPostingQuery
                ? completion.lastPostingFailure?.failureReason
                : undefined
            }
          />
        )}
        <div className={ui.profitResult} data-preview={isPending}>
          <div>
            <span>
              {isPosted
                ? t('order.lockedProfit', '公司最终利润（已入账锁定）（CNY）')
                : t(
                    'order.previewVersionProfit',
                    '公司最终利润预览（待入账 · V{version}）（CNY）',
                    { version: completion.version },
                  )}
            </span>
            <strong>{orderCny(completion.finalProfitAmount)}</strong>
            <small>
              {t(
                'order.profitFormula',
                '服务商人民币结算金额 − 全部订单成本 − 销售实际应得 − 代理实际应得',
              )}
              {isPending &&
                t(
                  'order.previewOnly',
                  ' · 入账前仅供预览，不增加余额或生成正式提成',
                )}
            </small>
          </div>
          <dl>
            {result(settlement, completion.settlementAmount)}
            {result(
              t('order.allCosts', '全部订单成本（CNY）'),
              completion.totalCostAmount,
              true,
            )}
            {result(
              t('order.salesDue', '销售实际应得（CNY）'),
              completion.salespersonAmount,
              true,
            )}
            {result(
              t('order.agentDue', '代理实际应得（CNY）'),
              completion.agentAmount,
              true,
            )}
          </dl>
        </div>
        <SalesOrderProblemPanel order={order} />
        <DetailPanel
          title={t(
            'order.completionSettlementTitle',
            '服务商人民币结算与入账进度',
          )}
          padded
          action={
            isPending && (
              <>
                {canRevise && completion.canRevise && (
                  <Button onClick={() => setRevising(true)}>
                    {t('order.reviseBeforePosting', '修订入账前数据')}
                  </Button>
                )}
                {canPost && completion.canPost && (
                  <Button onClick={() => setPosting(true)}>
                    {canRetry
                      ? t('order.retryPosting', '重试手动入账')
                      : t('order.manualPost', '手动入账')}
                  </Button>
                )}
              </>
            )
          }
        >
          <dl className={ui.detailMetadata}>
            <Fact
              label={t('order.closeState', '订单完结状态')}
              value={t('order.completed', '已完结')}
            />
            <Fact
              label={t('order.postingStatusLabel', '入账状态')}
              value={
                isPosted ? (
                  t('order.bookedLocked', '已入账（财务结果已锁定）')
                ) : (
                  <PostingStatusTag
                    status={completion.postingStatus}
                    failure={completion.hasPostingFailure}
                  />
                )
              }
            />
            {isPosted && (
              <Fact label={t('order.bookSource', '入账来源')} value={source} />
            )}
            <Fact
              label={
                isPending
                  ? t('order.revisionCurrentVersion', '当前版本')
                  : t('order.completionFrozenVersion', '入账版本')
              }
              value={`V${completion.version}`}
            />
            {isPending && (
              <Fact
                label={t('order.closeActor', '完结人 / 角色')}
                value={creator}
              />
            )}
            <Fact
              label={t('order.closeTime', '完结时间')}
              value={
                <>
                  {dateText(completion.gmtCreate)}
                  {isPosted && <small className="block">{creator}</small>}
                </>
              }
            />
            <Fact
              label={t('order.postingPlanAt', '计划自动入账时间')}
              value={
                completion.autoPostAt ? dateText(completion.autoPostAt) : '—'
              }
            />
            {isPosted && (
              <>
                <Fact
                  label={t('order.postingActualAt', '实际入账时间')}
                  value={
                    completion.postedAt ? dateText(completion.postedAt) : '—'
                  }
                />
                {finance && (
                  <Fact
                    label={t('order.bookActor', '入账执行人')}
                    value={operator}
                  />
                )}
              </>
            )}
            <Fact
              label={t('order.closePayout', '完结月份与发放')}
              value={
                completion.completionMonth && completion.payoutMonth
                  ? t(
                      'order.planPayout',
                      '{month} 完结 · 次月 15 日（{date}）发放',
                      {
                        month: completion.completionMonth,
                        date: `${completion.payoutMonth}-15`,
                      },
                    )
                  : completion.completionMonth || '—'
              }
            />
            <Fact
              label={settlement}
              value={orderCny(completion.settlementAmount)}
            />
            {finance && (
              <Fact
                label={
                  isPending
                    ? t('order.plannedAccount', '计划入账公司账户')
                    : t('order.completionCompanyAccount', '公司入账账户')
                }
                value={
                  <details>
                    <summary>{completion.accountTitle || '—'}</summary>
                    {accountText}
                  </details>
                }
              />
            )}
            <Fact
              label={t('order.arrivalTime', '结算到账时间')}
              value={
                completion.settledAt ? dateText(completion.settledAt) : '—'
              }
            />
            {finance && (
              <Fact
                label={t('order.settlementRemark', '结算说明')}
                value={completion.settlementRemark || '—'}
              />
            )}
            {fundId && (
              <Fact
                label={t('order.laterChanges', '后续入账更正')}
                value={
                  <button
                    className="record-link"
                    type="button"
                    onClick={openLedger}
                  >
                    {t('order.checkLedger', '查看流水更正链')}
                  </button>
                }
              />
            )}
          </dl>
          {finance && (
            <div className="proof">
              {(fundId || isPending) && (
                <>
                  {t('order.incomeRecord', '收入流水')}{' '}
                  {isPending
                    ? t('order.incomePending', '待入账后唯一生成')
                    : ledgerLink}{' '}
                  ·{' '}
                </>
              )}
              {t('order.proofs', '凭证')}{' '}
              <VoucherLinks
                attachments={completion.attachments}
                empty={t('order.revisionNoVoucher', '无凭证')}
              />
            </div>
          )}
        </DetailPanel>
        {canReadPayments && <PaymentCheck order={order} />}
        <DetailPanel
          title={
            isPosted
              ? t('order.costFrozen', '成本与提成最终快照（已入账锁定）')
              : t('order.costPreview', '成本与提成快照预览（待入账）')
          }
        >
          <div className={ui.detailPanelBody}>
            <dl className={ui.detailMetadata}>
              <Fact
                label={t('order.preCommissionProfit', '提成前利润（CNY）')}
                value={orderCny(completion.profitAmount)}
              />
              <Fact
                label={t('order.rateForCheck', '参考汇率')}
                value={rateText}
              />
              <Fact
                label={t('order.snapshotSeller', '销售员')}
                value={order.salespersonName || '—'}
              />
              <Fact
                label={t('order.frozenAgent', '下单代理（冻结）')}
                value={
                  order.agentName ||
                  (order.agentId ? '—' : t('order.noAgent', '无代理'))
                }
              />
              <Fact
                label={t('order.salesRatio', '销售比例')}
                value={rate(order.salespersonCommissionRate)}
              />
              <Fact
                label={t('order.agentSalesRatio', '代理销售分配')}
                value={
                  order.agentId ? rate(order.agentCommissionShareRate) : na
                }
              />
              <Fact
                label={t('order.agentCompanyRatio', '代理公司分配')}
                value={order.agentId ? rate(order.agentProfitShareRate) : na}
              />
              <Fact
                label={t('order.sixS', '原销售提成 S（中间六位）（CNY）')}
                value={orderCny6(completion.grossCommission)}
              />
              <Fact
                label={t('order.sixA1', '代理销售分配 A1（中间六位）（CNY）')}
                value={orderCny6(completion.agentCommissionShare)}
              />
              <Fact
                label={t('order.sixA2', '代理公司分配 A2（中间六位）（CNY）')}
                value={orderCny6(completion.agentProfitShare)}
              />
              <Fact label={t('order.ratioBasis', '比例确认依据')} value="—" />
              <Fact
                label={t('order.commissionBase', '提成基数 B（CNY）')}
                value={orderCny(completion.commissionBase)}
              />
            </dl>
          </div>
          {costList.length ? (
            <RecordTable
              labels={[
                t('order.costItem', '成本项'),
                t('order.cnyValue', '金额（CNY）'),
                t('order.costSource', '来源'),
                t('order.costDay', '发生日期'),
                t('order.recordNote', '备注'),
              ]}
            >
              {costList.map((cost) => (
                <tr key={cost.id}>
                  <td>{cost.costItemName}</td>
                  <td className="cost-value whitespace-nowrap">
                    {orderCny(cost.amount)}
                  </td>
                  <td className="whitespace-nowrap">
                    {cost.source === 'MANUAL'
                      ? t('order.costSourceManual', '人工录入')
                      : purchaseNumbers.get(String(cost.purchaseOrderId)) ||
                        t('order.costSourcePurchase', '采购归集')}
                  </td>
                  <td className="whitespace-nowrap">
                    {cost.occurredAt
                      ? dateText(cost.occurredAt).slice(0, 10)
                      : '—'}
                  </td>
                  <td>{cost.remark || '—'}</td>
                </tr>
              ))}
            </RecordTable>
          ) : !completion.costs && (costsPending || costsError) ? (
            <QueryStatus
              pending={costsPending}
              error={costsError}
              retry={retryCosts}
            />
          ) : (
            <DetailEmpty
              title={t('order.settlementCostsEmpty', '暂无订单成本。')}
            />
          )}
        </DetailPanel>
        {revisionHistory}
        {canPostingQuery && (
          <DetailPanel title={t('order.attempts', '入账执行与重试记录')}>
            {isPosted || failuresQuery.data?.records.length ? (
              <RecordTable
                labels={[
                  t('order.runTime', '执行时间'),
                  t('order.bookSource', '入账来源'),
                  t('order.runActor', '执行人 / 角色'),
                  version,
                  t('order.runResult', '结果'),
                  t('order.ledgerInfo', '流水号 / 说明'),
                ]}
              >
                {isPosted && failurePage === 1 && (
                  <tr>
                    <td className="whitespace-nowrap">
                      {completion.postedAt
                        ? dateText(completion.postedAt)
                        : '—'}
                    </td>
                    <td>{source}</td>
                    <td>{operator}</td>
                    <td>V{completion.version}</td>
                    <td>
                      <Tag color="success">{t('order.runSuccess', '成功')}</Tag>
                    </td>
                    <td>
                      {ledgerLink}{' '}
                      {fundId ? orderCny(ledger.data?.amount) : '—'}
                    </td>
                  </tr>
                )}
                {failuresQuery.data?.records.map((f) => (
                  <tr key={f.id}>
                    <td className="whitespace-nowrap">
                      {dateText(f.gmtCreate)}
                    </td>
                    <td>
                      {f.createRoleCode === 'SYSTEM'
                        ? t('order.postingSourceAuto', '自动入账')
                        : f.createUser
                          ? t('order.postingSourceManual', '手动入账')
                          : '—'}
                    </td>
                    <td>
                      {f.createRoleCode === 'SYSTEM'
                        ? t('order.postingSystemTask', '系统任务')
                        : f.operatorName || '—'}
                      <small>
                        {f.createRoleCode &&
                          payoutRoleLabel(t, f.createRoleCode)}
                      </small>
                    </td>
                    <td>V{f.completionVersion ?? '—'}</td>
                    <td>
                      <Tag color="error">{t('order.runFailure', '失败')}</Tag>
                    </td>
                    <td>{f.failureReason || '—'}</td>
                  </tr>
                ))}
              </RecordTable>
            ) : (
              !completion.hasPostingFailure && (
                <DetailEmpty
                  title={t('order.noAttempts', '尚未执行入账')}
                  description={t(
                    'order.postingFlowNotice',
                    '完结后满 10 个自然日自动入账，财务或管理员可提前手动入账。',
                  )}
                />
              )
            )}
            {completion.hasPostingFailure && (
              <QueryStatus
                pending={failuresQuery.isPending}
                error={failuresQuery.error}
                retry={() => void failuresQuery.refetch()}
              />
            )}
            {failuresQuery.data && failuresQuery.data.total > 15 && (
              <Paginator
                page={failurePage}
                total={failuresQuery.data.total}
                onChange={setFailurePage}
              />
            )}
          </DetailPanel>
        )}
        <div className={ui.detailNotice}>
          {isPosted
            ? t(
                'order.lockNotice',
                '已入账财务结果已锁定，不可覆盖或解锁；订单发生客诉、损失或赔付时，请通过“销售管理 › 问题订单”独立处理。',
              )
            : t(
                'order.pendingNotice',
                '待入账期间可按权限修订结算金额、账户、依据及人工成本，采购成本须回原采购处理。修订不重置完结时间与 10 天自动入账计划。',
              )}
        </div>
        <div className="my-4 flex flex-wrap gap-[10px]">
          {fundId && (
            <Button onClick={openLedger}>
              {t('order.fundLookup', '查看资金流水')}
            </Button>
          )}
          {finance &&
            hasPermission('finance-manager:sales-commission:query') && (
              <Button
                onClick={() => {
                  remember();
                  history.push('/finance-manager/sales-commission');
                }}
              >
                {t('order.salesLookup', '查看销售提成')}
              </Button>
            )}
          {finance &&
            hasPermission('finance-manager:agent-commission:query') && (
              <Button
                onClick={() => {
                  remember();
                  history.push('/finance-manager/agent-commission');
                }}
              >
                {t('order.agentLookup', '查看代理佣金')}
              </Button>
            )}
          {payroll && (
            <Button
              onClick={() => {
                remember();
                history.push('/finance-manager/sales-payroll');
              }}
            >
              {t('order.payLookup', '查看本人工资')}
            </Button>
          )}
        </div>
        {historyPanel}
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
        {posting && (
          <SalesOrderPostingModal
            orderId={order.id}
            orderNumber={order.orderNumber}
            customerName={order.customerName}
            readOnly={false}
            onClose={() => setPosting(false)}
            onSaved={() => {
              setPosting(false);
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
    </DetailPanel>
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
function RecordTable({
  labels,
  children,
}: {
  labels: string[];
  children: ReactNode;
}) {
  const { styles } = useDetailStyles();
  return (
    <section
      className={styles.recordTable}
      aria-label={labels.join(' / ')}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: 窄屏表格需要支持键盘横向滚动。
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            {labels.map((label) => (
              <th scope="col" key={label}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </section>
  );
}

function PaymentCheck({ order }: { order: Sales.Order }) {
  const t = useI18n();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['order-payments', order.id, page],
    queryFn: () => listOrderPayments(order.id, page, 15),
    retry: false,
  });
  return (
    <DetailPanel
      title={t('order.receiptCheck', '客户付款核对')}
      description={t(
        'order.receiptCheckNote',
        '只作服务商付款核对，不形成公司内部流水。',
      )}
    >
      {query.isPending || query.isError ? (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
        />
      ) : query.data.records.length ? (
        <>
          <RecordTable
            labels={[
              t('order.providerAccount', '服务商收款账户'),
              t('order.customerPaid', '客户付款金额'),
              t('order.reviewResult', '审核结果'),
            ]}
          >
            {query.data.records.map((payment) => (
              <tr key={payment.id}>
                <td>
                  <span
                    title={[
                      payment.accountName,
                      payment.accountNo,
                      payment.bankName,
                      payment.branchName,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  >
                    {payment.accountTitle}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {orderMoney(
                    payment.amount,
                    payment.orderCurrency || order.currency,
                  )}
                </td>
                <td>
                  <PaymentStatusTag status={payment.status} />
                  {!!payment.attachments?.length && (
                    <details className="payment-proof">
                      <summary>{t('order.proofs', '凭证')}</summary>
                      <VoucherLinks attachments={payment.attachments} />
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </RecordTable>
          {query.data.total > 15 && (
            <Paginator
              page={page}
              total={query.data.total}
              onChange={setPage}
            />
          )}
        </>
      ) : (
        <DetailEmpty title={t('order.paymentsEmptyTitle', '暂无收款')} />
      )}
    </DetailPanel>
  );
}
