import { useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, Button, DatePicker, Empty, Spin, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import {
  businessDateText,
  businessMonthText,
  cny,
  cny6,
  toCents,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import {
  listAgentPayouts,
  previewAgentPayouts,
  statAgentPayouts,
} from '@/services/finance/payouts';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import GenerateModal, { type GenerateTarget } from '../payouts/GenerateModal';
import {
  cleanPayoutFilter,
  loadPayoutListState,
  type PayoutListFilter,
  savePayoutListState,
} from '../payouts/listState';
import { payoutDetailPath } from '../payouts/path';
import {
  currentTaipeiMonth,
  monthToDayjs,
  PayoutFailureList,
  PayoutFilters,
  PayoutListFeedback,
  PayoutListFooter,
  PayoutPaymentStateTag,
  PayoutPendingPostingAlert,
  PayoutReviewStatusTag,
  PayoutRowActions,
  PayoutSummary,
  payoutBlockKey,
  payoutListHeaders,
  payoutPaymentActions,
} from '../payouts/shared';

const paymentPath = '/finance-manager/payment-order';

export default function AgentPayoutListPage() {
  const scopeKey = useFinanceScopeKey();
  return <AgentPayoutList key={scopeKey} scopeKey={scopeKey} />;
}

function AgentPayoutList({ scopeKey }: { scopeKey: string }) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const allowed = hasPermission('finance-manager:agent-payout:query');
  const canGeneratePermission =
    financeWriter && hasPermission('finance-manager:agent-payout:generate');
  const canPaymentQuery =
    financeWriter && hasPermission('finance-manager:payment-order:query');
  const canOpenOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');

  const [initial] = useState(() =>
    loadPayoutListState(scopeKey, 'agent-payout-page'),
  );
  const [draft, setDraft] = useState<PayoutListFilter>(initial.draft);
  const [applied, setApplied] = useState<PayoutListFilter>(initial.applied);
  const [page, setPage] = useState(initial.page);
  const [month, setMonth] = useState(currentTaipeiMonth);
  const [generateTargets, setGenerateTargets] = useState<
    GenerateTarget[] | undefined
  >();

  useEffect(() => {
    savePayoutListState(scopeKey, 'agent-payout-page', {
      draft,
      applied,
      page,
    });
  }, [scopeKey, draft, applied, page]);

  const clean = cleanPayoutFilter(applied);
  const queryBase: Finance.AgentPayoutQuery = {
    ...(clean.payoutMonth ? { payoutMonth: clean.payoutMonth } : {}),
    ...(financeWriter && clean.personName
      ? { agentName: clean.personName }
      : {}),
    ...(clean.number ? { payoutNumber: clean.number } : {}),
    ...(clean.orderNumber ? { orderNumber: clean.orderNumber } : {}),
    ...(clean.status ? { status: clean.status } : {}),
    ...(clean.paymentState ? { paymentState: clean.paymentState } : {}),
  };

  const listQuery = useQuery({
    queryKey: ['agent-payouts', scopeKey, queryBase, page],
    queryFn: () =>
      listAgentPayouts({ ...queryBase, pageNum: page, pageSize: 15 }),
    enabled: allowed,
    retry: false,
  });
  const statQuery = useQuery({
    queryKey: ['agent-payout-stat', scopeKey, queryBase],
    queryFn: () => statAgentPayouts(queryBase),
    enabled: allowed,
    retry: false,
  });
  const previewQuery = useQuery({
    queryKey: ['agent-payout-preview', scopeKey, month],
    queryFn: () => previewAgentPayouts(month),
    enabled: allowed && financeWriter,
    retry: false,
  });

  const applyFilters = () => {
    setApplied(cleanPayoutFilter(draft));
    setPage(1);
  };
  const resetFilters = () => {
    setDraft({});
    setApplied({});
    setPage(1);
  };

  if (!allowed) {
    return (
      <WorkspacePage title={f('payoutAgentTitle')}>
        <Alert showIcon type="warning" title={f('payoutNoAccess')} />
      </WorkspacePage>
    );
  }

  const preview = previewQuery.data;
  const agents = preview?.agents ?? [];
  const failures = preview?.failures ?? [];
  const currentMonth = currentTaipeiMonth();
  const futureMonth = month > currentMonth;
  const generatable = agents.filter(
    (row) =>
      row.payoutId == null &&
      row.canGenerate &&
      preview?.canGenerate &&
      !preview?.pendingPosting &&
      !futureMonth,
  );
  const toTarget = (row: Finance.AgentPayoutPreviewAgent): GenerateTarget => ({
    id: row.agentId,
    name: row.agentName,
    eligible: Boolean(
      row.payoutId == null &&
        row.canGenerate &&
        preview?.canGenerate &&
        !preview?.pendingPosting &&
        !futureMonth,
    ),
    amount: Number.isFinite(Number(row.amount))
      ? Number(row.amount)
      : undefined,
    detail: `${f('payoutPreviewOrderCount')} ${row.orderCount} · ${f('payoutAmount')} ${cny(row.amount)}`,
    disabledReason:
      row.payoutId != null || !row.canGenerate
        ? f('payoutBlockCommissionExisting')
        : !preview?.canGenerate
          ? preview?.blockMessage || f('payoutGenerateCommissionNoPermission')
          : undefined,
  });
  const blockKey = payoutBlockKey(preview?.blockCode);
  const blockText =
    preview?.blockMessage ||
    (blockKey
      ? f(blockKey, { month: businessMonthText(preview?.payoutMonth) })
      : undefined);
  const stat = statQuery.data;
  const paymentLink = (keyword: string) =>
    `${paymentPath}?tab=COMMISSION&keyword=${encodeURIComponent(keyword)}`;

  return (
    <WorkspacePage
      title={f('payoutAgentTitle')}
      subtitle={f('payoutAgentSubtitle')}
    >
      <div className={styles.stack}>
        {!financeWriter && (
          <Alert showIcon type="info" title={f('payoutSelfScopeHint')} />
        )}

        {financeWriter && (
          <section className={`${styles.panel} p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="m-0 text-base font-semibold">
                  {f('payoutPreviewTitle')}
                </h2>
                <p className={`${styles.muted} mt-1 text-xs`}>
                  {f('payoutPreviewHint')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <DatePicker
                  picker="month"
                  format="YYYY-MM"
                  aria-label={f('payoutFilterMonth')}
                  value={monthToDayjs(month)}
                  onChange={(value) => {
                    if (value) setMonth(value.format('YYYY-MM'));
                  }}
                />
                {financeWriter &&
                  canGeneratePermission &&
                  preview?.canGenerate &&
                  !preview?.pendingPosting &&
                  !futureMonth &&
                  generatable.length > 0 && (
                    <Button
                      type="primary"
                      onClick={() =>
                        setGenerateTargets(generatable.map(toTarget))
                      }
                    >
                      {f('payoutPreviewGenerateAll')}
                    </Button>
                  )}
              </div>
            </div>
            <div className="mt-3">
              {previewQuery.isPending ? (
                <div className="flex justify-center py-4">
                  <Spin size="small" />
                </div>
              ) : previewQuery.error ? (
                <Alert
                  showIcon
                  type="error"
                  title={errorMessage(
                    previewQuery.error,
                    f('payoutActionFailed'),
                  )}
                  action={
                    <Button
                      size="small"
                      onClick={() => void previewQuery.refetch()}
                    >
                      {f('payoutQuery')}
                    </Button>
                  }
                />
              ) : preview ? (
                <div className="grid min-w-0 grid-cols-1 gap-3">
                  <PayoutPendingPostingAlert
                    pending={preview.pendingPosting}
                    message={preview.pendingPostingMessage}
                    canOpenOrder={canOpenOrder}
                  />
                  {canGeneratePermission &&
                    preview.blockCode &&
                    preview.blockCode !== 'PENDING_POSTING' && (
                      <Alert showIcon type="warning" title={blockText} />
                    )}
                  {!canGeneratePermission && (
                    <Alert
                      showIcon
                      type="info"
                      title={f('payoutGenerateCommissionNoPermission')}
                    />
                  )}
                  {canGeneratePermission &&
                    preview.canGenerate === false &&
                    !preview.pendingPosting &&
                    !preview.blockCode &&
                    agents.length > 0 &&
                    generatable.length === 0 && (
                      <Alert
                        showIcon
                        type="info"
                        title={f('payoutBlockCommissionExisting')}
                      />
                    )}
                  {agents.length ? (
                    <div className="grid min-w-0 grid-cols-1 gap-3">
                      {agents.map((agent) => {
                        const hasGeneratedPayout = agent.payoutId != null;
                        const existingAmount = hasGeneratedPayout
                          ? toCents(agent.existingPayoutAmount)
                          : null;
                        const previewAmount = toCents(agent.amount);
                        const existingAmountMissing =
                          hasGeneratedPayout && existingAmount == null;
                        const mismatch =
                          hasGeneratedPayout &&
                          existingAmount != null &&
                          previewAmount != null &&
                          existingAmount !== previewAmount;
                        return (
                          <div
                            key={String(agent.agentId)}
                            className="min-w-0 max-w-full rounded border border-[var(--ant-color-border-secondary)] p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <strong>{agent.agentName}</strong>
                                <span className={`${styles.muted} text-xs`}>
                                  {f('payoutPreviewOrderCount')}{' '}
                                  {agent.orderCount}
                                </span>
                                <span className="tabular-nums font-medium">
                                  <span
                                    className={`${styles.muted} mr-1 text-xs`}
                                  >
                                    {f('payoutPreviewCurrentAmount')}
                                  </span>
                                  {cny(agent.amount)}
                                </span>
                                {hasGeneratedPayout && (
                                  <span className="tabular-nums text-xs">
                                    <span className={`${styles.muted} mr-1`}>
                                      {f('payoutPreviewExistingAmount')}
                                    </span>
                                    {existingAmountMissing
                                      ? f(
                                          'payoutPreviewExistingAmountUnavailable',
                                        )
                                      : cny(agent.existingPayoutAmount)}
                                  </span>
                                )}
                                {mismatch && (
                                  <Tag color="orange">
                                    {f('payoutPreviewAmountMismatch')}
                                  </Tag>
                                )}
                                {hasGeneratedPayout ? (
                                  <>
                                    <PayoutReviewStatusTag
                                      status={agent.payoutStatus}
                                    />
                                    <PayoutPaymentStateTag
                                      state={agent.paymentState}
                                    />
                                  </>
                                ) : (
                                  <Tag>{f('payoutPreviewNotGenerated')}</Tag>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {agent.payoutId != null && (
                                  <Link
                                    to={payoutDetailPath(
                                      'COMMISSION',
                                      agent.payoutId,
                                    )}
                                  >
                                    {agent.payoutNumber ||
                                      f('payoutOpenPayout')}
                                  </Link>
                                )}
                                {!hasGeneratedPayout &&
                                  agent.canGenerate &&
                                  canGeneratePermission &&
                                  preview.canGenerate &&
                                  !preview.pendingPosting &&
                                  !futureMonth && (
                                    <Button
                                      size="small"
                                      type="primary"
                                      onClick={() =>
                                        setGenerateTargets([toTarget(agent)])
                                      }
                                    >
                                      {f('payoutActionGenerateAgent')}
                                    </Button>
                                  )}
                              </div>
                            </div>
                            {mismatch && (
                              <Alert
                                showIcon
                                type="warning"
                                className="mt-2"
                                title={f('payoutPreviewAmountMismatchNote', {
                                  generated: cny(agent.existingPayoutAmount),
                                  preview: cny(agent.amount),
                                })}
                              />
                            )}
                            {existingAmountMissing && (
                              <Alert
                                showIcon
                                type="warning"
                                className="mt-2"
                                title={f(
                                  'payoutPreviewExistingAmountMissingNote',
                                )}
                                action={
                                  <Button
                                    size="small"
                                    onClick={() => void previewQuery.refetch()}
                                  >
                                    {f('payoutQuery')}
                                  </Button>
                                }
                              />
                            )}
                            {agent.items?.length ? (
                              <div className="mt-2 min-w-0 max-w-full">
                                <GridTable
                                  minimum={1080}
                                  alignRight={[4, 5, 6]}
                                  headers={[
                                    f('payoutOrderNumber'),
                                    f('payoutCustomer'),
                                    f('payoutColPerson'),
                                    f('payoutCompletionMonth'),
                                    f('payoutAgentA1'),
                                    f('payoutAgentA2'),
                                    f('payoutAgentAmount'),
                                  ]}
                                >
                                  {(agent.items ?? []).map((item) => (
                                    <tr
                                      key={String(item.id ?? item.completionId)}
                                    >
                                      <td className={styles.listTitle}>
                                        {canOpenOrder && item.orderId ? (
                                          <Link
                                            to={`/sales-manager/sales-order/${encodeURIComponent(String(item.orderId))}`}
                                          >
                                            {item.orderNumber || '—'}
                                          </Link>
                                        ) : (
                                          <strong>
                                            {item.orderNumber || '—'}
                                          </strong>
                                        )}
                                      </td>
                                      <td>{item.customerName || '—'}</td>
                                      <td>{item.salespersonName || '—'}</td>
                                      <td className="whitespace-nowrap">
                                        {item.completionMonth || '—'}
                                        {item.postedAt && (
                                          <div className={styles.muted}>
                                            {dateText(item.postedAt)}
                                          </div>
                                        )}
                                      </td>
                                      <td className="quote-right whitespace-nowrap">
                                        {cny6(item.agentCommissionShare)}
                                      </td>
                                      <td className="quote-right whitespace-nowrap">
                                        {cny6(item.agentProfitShare)}
                                      </td>
                                      <td className="quote-right whitespace-nowrap">
                                        <strong>{cny(item.amount)}</strong>
                                      </td>
                                    </tr>
                                  ))}
                                </GridTable>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={f('payoutPreviewNoAgents')}
                    />
                  )}
                  <PayoutFailureList
                    title={f('payoutPreviewFailures')}
                    failures={failures}
                  />
                </div>
              ) : null}
            </div>
          </section>
        )}

        <PayoutSummary stat={stat} />

        <section className={`${styles.panel} ${styles.listRows}`}>
          <PayoutFilters
            draft={draft}
            onChange={setDraft}
            canFilterPerson={financeWriter}
            onApply={applyFilters}
            onReset={resetFilters}
          />

          <PayoutListFeedback
            pending={listQuery.isPending}
            error={listQuery.error}
            retry={() => void listQuery.refetch()}
            empty={
              !listQuery.data?.records.length
                ? f(
                    Object.keys(clean).length
                      ? 'payoutEmptyFiltered'
                      : 'payoutNoGeneratedAgent',
                  )
                : undefined
            }
          >
            {listQuery.data?.records.length ? (
              <>
                <GridTable
                  minimum={1120}
                  alignRight={[3, 4]}
                  headers={payoutListHeaders(f)}
                >
                  {listQuery.data.records.map((row) => {
                    const actions = payoutPaymentActions(canPaymentQuery, row);
                    const keyword = row.paymentNumber || row.payoutNumber;
                    return (
                      <tr key={String(row.id)}>
                        <td className={styles.listTitle}>
                          <Link to={payoutDetailPath('COMMISSION', row.id)}>
                            {row.payoutNumber}
                          </Link>
                          {row.originalPayoutId != null && (
                            <Tag color="orange" className="ml-1">
                              {f('payoutItemKindSupplement')}
                            </Tag>
                          )}
                          <span className={styles.muted}>
                            {row.plannedPaymentDate
                              ? `${f('payoutPlan')} ${businessDateText(row.plannedPaymentDate)}`
                              : ''}
                          </span>
                        </td>
                        <td>{row.agentName}</td>
                        <td className="whitespace-nowrap">
                          <strong>{businessMonthText(row.payoutMonth)}</strong>
                          <div className={styles.muted}>
                            {businessMonthText(row.completionMonth)}
                          </div>
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          <strong>{cny(row.amount)}</strong>
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          <div>{cny(row.paidAmount)}</div>
                          <div className={`${styles.muted} text-xs`}>
                            {cny(row.remainingAmount)}
                          </div>
                        </td>
                        <td>
                          <PayoutReviewStatusTag status={row.status} />
                        </td>
                        <td>
                          <PayoutPaymentStateTag state={row.paymentState} />
                        </td>
                        <td>
                          <PayoutRowActions
                            kind="COMMISSION"
                            id={row.id}
                            paymentOrderId={row.paymentOrderId}
                            canViewPayment={actions.canViewPayment}
                            canResolve={actions.canResolve}
                            canGoPay={actions.canGoPay}
                            paymentLink={paymentLink(keyword)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </GridTable>
                <PayoutListFooter
                  page={page}
                  total={listQuery.data.total}
                  onChange={setPage}
                />
              </>
            ) : null}
          </PayoutListFeedback>
        </section>
      </div>

      {generateTargets && preview && (
        <GenerateModal
          kind="COMMISSION"
          payoutMonth={month}
          targets={generateTargets}
          hint={f('payoutPreviewGenerateAllHint', {
            count: generateTargets.length,
          })}
          onClose={() => setGenerateTargets(undefined)}
          onFinished={async () => {
            await Promise.all([
              previewQuery.refetch({ throwOnError: true }),
              listQuery.refetch({ throwOnError: true }),
              statQuery.refetch({ throwOnError: true }),
            ]);
          }}
        />
      )}
    </WorkspacePage>
  );
}
