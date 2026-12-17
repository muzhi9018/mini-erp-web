import { useQuery } from '@tanstack/react-query';
import { useAccess, useModel } from '@umijs/max';
import { Alert, Button } from 'antd';
import { type ReactNode, useState } from 'react';
import FundDetailModal from '@/pages/finance-manager/fund-transaction/FundDetailModal';
import { cny, cny6, financeRoleAllowed } from '@/pages/finance-manager/shared';
import {
  getCompletionEligibility,
  listCompletionRevisions,
  listPostingFailures,
} from '@/services/finance/salesOrderFinance';
import { useStyles as useOrderStyles } from '../shared/style';
import {
  dateText,
  GridTable,
  money,
  Paginator,
  Panel,
  QueryStatus,
} from '../shared/ui';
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
import { useOrderText } from './shared';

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
  const t = useOrderText();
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
        label={t('completionOriginalAmount')}
        value={money(order.totalAmount, order.currency)}
      />
      <Fact
        label={t('completionTax')}
        value={money(order.taxAmount, order.currency)}
      />
      <Fact
        label={t('completionReceivable')}
        value={money(
          order.receivableAmount ?? order.totalAmount + order.taxAmount,
          order.currency,
        )}
      />
      <Fact
        label={t('completionEffective')}
        value={money(order.effectivePaymentAmount ?? 0, order.currency)}
      />
      <Fact
        label={t('completionPendingPayments')}
        value={money(order.pendingPaymentAmount ?? 0, order.currency)}
      />
    </dl>
  );

  const identitySnapshot = (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Fact label={t('salesperson')} value={order.salespersonName || '—'} />
      <Fact label={t('agent')} value={order.agentName || t('noAgent')} />
      <Fact
        label={t('snapshotSalesRate')}
        value={
          order.salespersonCommissionRate != null
            ? `${order.salespersonCommissionRate}%`
            : t('notApplicable')
        }
      />
      <Fact
        label={t('snapshotAgentSalesRate')}
        value={
          order.agentId && order.agentCommissionShareRate != null
            ? `${order.agentCommissionShareRate}%`
            : t('notApplicable')
        }
      />
      <Fact
        label={t('snapshotAgentProfitRate')}
        value={
          order.agentId && order.agentProfitShareRate != null
            ? `${order.agentProfitShareRate}%`
            : t('notApplicable')
        }
      />
    </dl>
  );

  if (order.status === 'CANCELLED') {
    return (
      <Panel title={t('completionRecord')}>
        <div className={`${styles.stack} pt-4`}>
          <Alert
            showIcon
            type="info"
            title={t('completionNotYet')}
            description={t('completionNotYetHint')}
          />
        </div>
      </Panel>
    );
  }

  if (!completion) {
    if (completionPending || completionError) {
      return (
        <Panel title={t('completionRecord')}>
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
        <Panel title={t('eligibilityTitle')}>
          <div className={`${styles.stack} pt-4`}>
            <Alert
              showIcon
              type="info"
              title={t('completionNotYet')}
              description={t('completionNotYetHint')}
            />
            <p className={styles.muted}>{t('completionReceiptNote')}</p>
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
                {t('completionIdentityTitle')}
              </h3>
              {identitySnapshot}
            </div>
            {order.status === 'PENDING_COMPLETION' &&
              canCreate &&
              eligibilityQuery.data?.completable && (
                <div>
                  <Button type="primary" onClick={() => setCompleting(true)}>
                    {t('completeOrder')}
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
    ? t('completionLegacyTitle')
    : isPosted
      ? t('completionPostedTitle')
      : t('completionPendingTitle');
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
      ? t('rateNotApplicable')
      : `${completion.referenceRate} · ${
          completion.referenceRateSource === 'MANUAL'
            ? t('rateManual')
            : completion.referenceRateSource === 'DERIVED'
              ? t('rateDerived')
              : t('rateNotApplicable')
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
        t('settlementAmount'),
        cny(before.settlementAmount),
        cny(after.settlementAmount),
      ),
      diffRow(
        'account',
        t('completionCompanyAccount'),
        before.accountId
          ? `${before.accountId} · V${before.accountVersion ?? '—'}`
          : '—',
        after.accountId
          ? `${after.accountId} · V${after.accountVersion ?? '—'}`
          : '—',
      ),
      diffRow(
        'settledAt',
        t('settledAt'),
        revisionTime(before.settledAt),
        revisionTime(after.settledAt),
      ),
      diffRow(
        'rate',
        t('referenceRateLabel'),
        before.referenceRate == null
          ? t('rateNotApplicable')
          : String(before.referenceRate),
        after.referenceRate == null
          ? t('rateNotApplicable')
          : String(after.referenceRate),
      ),
      diffRow(
        'remark',
        t('settlementRemark'),
        before.settlementRemark || '—',
        after.settlementRemark || '—',
      ),
      diffRow(
        'purchaseCost',
        t('purchaseCost'),
        cny(before.purchaseCostAmount),
        cny(after.purchaseCostAmount),
      ),
      diffRow(
        'otherCost',
        t('otherCost'),
        cny(before.otherCostAmount),
        cny(after.otherCostAmount),
      ),
      diffRow(
        'totalCost',
        t('totalCost'),
        cny(before.totalCostAmount),
        cny(after.totalCostAmount),
      ),
      diffRow(
        'profit',
        t('profit'),
        cny(before.profitAmount),
        cny(after.profitAmount),
      ),
      diffRow(
        'gross',
        t('grossCommission'),
        cny6(before.grossCommission),
        cny6(after.grossCommission),
      ),
      diffRow(
        'a1',
        t('agentCommissionShare'),
        cny6(before.agentCommissionShare),
        cny6(after.agentCommissionShare),
      ),
      diffRow(
        'a2',
        t('agentProfitShare'),
        cny6(before.agentProfitShare),
        cny6(after.agentProfitShare),
      ),
      diffRow(
        'sales',
        t('salesNetCommission'),
        cny(before.salespersonAmount),
        cny(after.salespersonAmount),
      ),
      diffRow(
        'agent',
        t('agentCommission'),
        cny(before.agentAmount),
        cny(after.agentAmount),
      ),
      diffRow(
        'final',
        t('finalProfit'),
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
                ? t('postingPostedAlert')
                : isLegacy
                  ? t('postingLegacyAlert')
                  : completion.hasPostingFailure
                    ? t('postingFailedAlert')
                    : t('postingPendingAlert')
            }
          />
          {isPending && completion.hasPostingFailure && (
            <Alert
              showIcon
              type="warning"
              title={t('postingFailedRetry')}
              description={
                completion.lastPostingFailure?.failureReason ||
                t('postingFailedHint')
              }
            />
          )}
          <p className={styles.muted}>{t('completionReceiptNote')}</p>
          {receiptSummary}
          <div>
            <h3 className="mb-3 font-semibold">
              {t('completionIdentityTitle')}
            </h3>
            {identitySnapshot}
          </div>
        </div>
      </Panel>

      <Panel title={t('completionSettlementTitle')}>
        <div className={`${styles.stack} pt-4`}>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Fact
              label={t('settlementAmount')}
              value={cny(completion.settlementAmount)}
            />
            <Fact
              label={t('postingStatusLabel')}
              value={
                <PostingStatusTag
                  status={completion.postingStatus}
                  failure={completion.hasPostingFailure}
                />
              }
            />
            <Fact
              label={t('postingCurrentVersion')}
              value={`V${completion.version}`}
            />
            <Fact
              label={t('settledAt')}
              value={
                completion.settledAt ? dateText(completion.settledAt) : '—'
              }
            />
            <Fact label={t('referenceRateLabel')} value={rateText} />
            <Fact
              label={t('completedBy')}
              value={`${completion.creatorName || '—'} · ${dateText(completion.gmtCreate)}`}
            />
            <Fact
              label={t('completionRevisionCount')}
              value={String(revisionCount)}
            />
            <Fact
              label={t('completionMonthPayout')}
              value={
                completion.completionMonth
                  ? `${completion.completionMonth}${completion.payoutMonth ? ` / ${completion.payoutMonth}` : ''}`
                  : '—'
              }
            />
            {!isLegacy && (
              <Fact
                label={t('postingPlanAt')}
                value={
                  completion.autoPostAt ? dateText(completion.autoPostAt) : '—'
                }
              />
            )}
            <Fact
              label={t('postingActualAt')}
              value={completion.postedAt ? dateText(completion.postedAt) : '—'}
            />
            <Fact
              label={t('postingSourceLabel')}
              value={
                completion.postingSource === 'AUTO'
                  ? t('postingSourceAuto')
                  : completion.postingSource === 'MANUAL'
                    ? t('postingSourceManual')
                    : '—'
              }
            />
            <Fact
              label={t('postingOperator')}
              value={
                completion.postingSource === 'AUTO'
                  ? t('postingSystemTask')
                  : completion.postedByName || '—'
              }
            />
            {finance && (
              <>
                <Fact
                  label={t('completionCompanyAccount')}
                  value={accountText || '—'}
                />
                <Fact
                  label={t('settlementRemark')}
                  value={completion.settlementRemark || '—'}
                />
                <Fact
                  label={t('settlementVoucher')}
                  value={
                    <VoucherLinks
                      attachments={completion.attachments}
                      empty={t('revisionNoVoucher')}
                    />
                  }
                />
              </>
            )}
          </dl>
          {!finance && (
            <p className={styles.muted}>{t('completionNoLedger')}</p>
          )}
          {finance && (
            <div className="grid gap-2">
              <h4 className="font-semibold">{t('completionFundingSource')}</h4>
              {completion.fundTransactionId && canFund ? (
                <div>
                  <Button
                    type="link"
                    className="!p-0"
                    onClick={() =>
                      setLedgerId(String(completion.fundTransactionId))
                    }
                  >
                    {t('completionViewLedger')}
                  </Button>
                </div>
              ) : (
                <p className={styles.muted}>{t('completionNoLedger')}</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {isPending && canPost && completion.canPost && (
              <Button type="primary" onClick={() => setPostingMode('post')}>
                {canRetry ? t('retryPosting') : t('manualPost')}
              </Button>
            )}
            {isPending && canRevise && completion.canRevise && (
              <Button onClick={() => setRevising(true)}>
                {t('reviseBeforePosting')}
              </Button>
            )}
            <Button onClick={() => setPostingMode('result')}>
              {t('postingResult')}
            </Button>
          </div>
          <p className={styles.muted}>{t('postingFlowNotice')}</p>
        </div>
      </Panel>

      <Panel title={t('completionProfitTitle')}>
        <div className="pt-4">
          <CompletionBreakdown
            data={completion}
            preview={isPending}
            legacy={isLegacy}
          />
        </div>
      </Panel>

      <Panel title={t('completionCostsTitle')}>
        <div className="pt-4">
          {completion.costs?.length || costs?.length ? (
            <CompletionCostsTable costs={costList} />
          ) : costsPending ? (
            <QueryStatus pending />
          ) : costsError ? (
            <QueryStatus error={costsError} retry={retryCosts} />
          ) : (
            <p className={styles.muted}>{t('settlementCostsEmpty')}</p>
          )}
        </div>
      </Panel>

      {canPostingQuery && completion.hasPostingFailure && (
        <Panel title={t('postingFailureHistory')}>
          <div className="pt-4">
            {failuresQuery.isPending || failuresQuery.isError ? (
              <QueryStatus
                pending={failuresQuery.isPending}
                error={failuresQuery.error}
                retry={() => void failuresQuery.refetch()}
              />
            ) : failuresQuery.data?.records.length ? (
              <>
                <GridTable
                  minimum={760}
                  headers={[
                    t('postingActualAt'),
                    t('postingOperator'),
                    t('postingFailureVersion'),
                    t('postingFailureReason'),
                  ]}
                >
                  {failuresQuery.data.records.map((failure) => (
                    <tr key={String(failure.id)}>
                      <td className="whitespace-nowrap">
                        {dateText(failure.gmtCreate)}
                      </td>
                      <td>
                        {failure.createRoleCode === 'SYSTEM'
                          ? t('postingSystemTask')
                          : failure.operatorName || '—'}
                        {failure.createRoleCode &&
                          failure.createRoleCode !== 'SYSTEM' && (
                            <div className={styles.muted}>
                              {failure.createRoleCode}
                            </div>
                          )}
                      </td>
                      <td>V{failure.completionVersion ?? '—'}</td>
                      <td className="whitespace-pre-wrap break-words">
                        {failure.failureReason || '—'}
                      </td>
                    </tr>
                  ))}
                </GridTable>
                <Paginator
                  page={failurePage}
                  total={failuresQuery.data.total}
                  onChange={setFailurePage}
                />
              </>
            ) : (
              <p className={styles.muted}>{t('postingFailureEmpty')}</p>
            )}
          </div>
        </Panel>
      )}

      {canHistory && (
        <Panel title={t('completionRevisionsTitle')}>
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
                          {t('revisionVersionLabel', {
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
                        {t('revisionReason')}:{' '}
                        {revision.afterData?.revisionReason || '—'}
                      </p>
                      <CompletionDiff rows={snapshotRows(revision)} />
                      {(revision.beforeData?.costs?.length ?? 0) > 0 ||
                      (revision.afterData?.costs?.length ?? 0) > 0 ? (
                        <div className="grid gap-3 lg:grid-cols-2">
                          <div className="min-w-0">
                            <h4 className="mb-1 font-semibold">
                              {t('revisionCostsBefore')}
                            </h4>
                            <CompletionCostsTable
                              costs={revision.beforeData?.costs ?? []}
                            />
                          </div>
                          <div className="min-w-0">
                            <h4 className="mb-1 font-semibold">
                              {t('revisionCostsAfter')}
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
                            {t('revisionBefore')} · {t('settlementVoucher')}
                          </h4>
                          <VoucherLinks
                            attachments={revision.beforeAttachments}
                            empty={t('revisionNoVoucher')}
                          />
                        </div>
                        <div>
                          <h4 className="mb-1 font-semibold">
                            {t('revisionAfter')} · {t('settlementVoucher')}
                          </h4>
                          <VoucherLinks
                            attachments={revision.afterAttachments}
                            empty={t('revisionNoVoucher')}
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
              <p className={styles.muted}>{t('completionRevisionsEmpty')}</p>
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
