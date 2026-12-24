import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, DatePicker, Spin, Tag } from 'antd';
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
  useFinanceText,
} from '@/pages/finance-manager/shared';
import {
  getSalesPayrollMonth,
  listSalesPayrolls,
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
  PayoutCombinedStateTag,
  PayoutFailureList,
  PayoutFilters,
  PayoutListFeedback,
  PayoutListFooter,
  PayoutPendingPostingAlert,
  PayoutReviewStatusTag,
  PayoutRowActions,
  payoutBlockKey,
  payoutListHeaders,
  payoutMissingReasonKey,
  payoutPaymentActions,
  profileStatusKey,
} from '../payouts/shared';

const paymentPath = '/finance-manager/payment-order';

export default function SalesPayrollListPage() {
  const scopeKey = useFinanceScopeKey();
  return <SalesPayrollList key={scopeKey} scopeKey={scopeKey} />;
}

function SalesPayrollList({ scopeKey }: { scopeKey: string }) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const allowed = hasPermission('finance-manager:sales-payroll:query');
  const canGeneratePermission =
    financeWriter && hasPermission('finance-manager:sales-payroll:generate');
  const canPaymentQuery =
    financeWriter && hasPermission('finance-manager:payment-order:query');
  const canOpenOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canOpenSalesperson =
    hasPermission('team-manager:salesperson:query') ||
    hasPermission('team-manager:salesperson:update');

  const [initial] = useState(() =>
    loadPayoutListState(scopeKey, 'sales-payroll-page'),
  );
  const [draft, setDraft] = useState<PayoutListFilter>(initial.draft);
  const [applied, setApplied] = useState<PayoutListFilter>(initial.applied);
  const [page, setPage] = useState(initial.page);
  const [month, setMonth] = useState(
    () => initial.applied.payoutMonth || currentTaipeiMonth(),
  );
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    savePayoutListState(scopeKey, 'sales-payroll-page', {
      draft,
      applied,
      page,
    });
  }, [scopeKey, draft, applied, page]);

  const clean = cleanPayoutFilter(applied);
  const queryBase: Finance.SalesPayrollQuery = {
    ...(clean.payoutMonth ? { payoutMonth: clean.payoutMonth } : {}),
    ...(financeWriter && clean.personName
      ? { salespersonName: clean.personName }
      : {}),
    ...(clean.number ? { payrollNumber: clean.number } : {}),
    ...(clean.status ? { status: clean.status } : {}),
  };

  const listQuery = useQuery({
    queryKey: ['sales-payrolls', scopeKey, queryBase, page],
    queryFn: () =>
      listSalesPayrolls({ ...queryBase, pageNum: page, pageSize: 15 }),
    enabled: allowed,
    retry: false,
  });
  const monthQuery = useQuery({
    queryKey: ['sales-payroll-month', scopeKey, month],
    queryFn: () => getSalesPayrollMonth(month),
    enabled: allowed && financeWriter,
    retry: false,
  });

  const applyFilters = () => {
    const next = cleanPayoutFilter(draft);
    setApplied(next);
    setPage(1);
    if (next.payoutMonth) {
      setMonth(next.payoutMonth);
    }
  };
  const resetFilters = () => {
    setDraft({});
    setApplied({});
    setPage(1);
  };

  if (!allowed) {
    return (
      <WorkspacePage title={f('payoutsTitle')}>
        <Alert showIcon type="warning" title={f('payoutNoAccess')} />
      </WorkspacePage>
    );
  }

  const monthData = monthQuery.data;
  const missing = monthData?.missing ?? [];
  const failures = monthData?.failures ?? [];
  const generated = monthData?.generated ?? [];
  const currentMonth = currentTaipeiMonth();
  const futureMonth = month > currentMonth;
  const nameById = new Map<string, string>();
  for (const row of generated) {
    nameById.set(String(row.salespersonId), row.salespersonName);
  }
  for (const row of missing) {
    nameById.set(String(row.payeeId), row.payeeName);
  }
  const hasFailureEvidence =
    failures.length > 0 ||
    missing.some((row) => Boolean(row.lastFailureAt || row.lastFailureReason));
  const showManualGenerate =
    financeWriter &&
    canGeneratePermission &&
    Boolean(monthData?.canGenerate) &&
    !monthData?.pendingPosting &&
    !futureMonth &&
    hasFailureEvidence &&
    missing.length > 0;
  const blockKey = payoutBlockKey(monthData?.blockCode);
  const blockText =
    monthData?.blockMessage ||
    (blockKey
      ? f(blockKey, { month: businessMonthText(monthData?.payoutMonth) })
      : undefined);
  const missingReasonText = (row: Finance.PersonnelPayoutMissing) => {
    if (row.reasonMessage) return row.reasonMessage;
    const key = payoutMissingReasonKey(row.reasonCode);
    return key ? f(key) : '—';
  };
  const targets: GenerateTarget[] = missing.map((row) => {
    const salaryMissing = row.baseSalary == null;
    const eligible =
      Boolean(monthData?.canGenerate) &&
      !monthData?.pendingPosting &&
      !futureMonth &&
      row.reasonCode === 'NOT_GENERATED' &&
      !salaryMissing;
    const reasonKey = payoutMissingReasonKey(row.reasonCode);
    const reasonText =
      row.reasonMessage || (reasonKey ? f(reasonKey) : undefined);
    const detailParts: string[] = [];
    if (salaryMissing) {
      detailParts.push(reasonText || f('payoutMissingSalaryUnset'));
    } else {
      detailParts.push(`${f('payoutBaseSalary')} ${cny(row.baseSalary)}`);
      if (Number(row.baseSalary) === 0) {
        detailParts.push(f('payoutMissingSalaryZeroHint'));
      }
    }
    if (row.lastFailureReason) {
      detailParts.push(`${f('payoutLastFailure')}：${row.lastFailureReason}`);
    }
    return {
      id: row.payeeId,
      name: row.payeeName,
      eligible,
      detail: detailParts.join(' · '),
      disabledReason: salaryMissing
        ? reasonText || f('payoutMissingSalaryUnset')
        : !eligible
          ? reasonText || f('payoutGenerateStale')
          : undefined,
    };
  });

  const paymentLink = (keyword: string) =>
    `${paymentPath}?tab=PAYROLL&keyword=${encodeURIComponent(keyword)}`;

  return (
    <WorkspacePage
      title={financeWriter ? f('payoutsTitle') : f('payoutsTitleSelf')}
      subtitle={financeWriter ? f('payoutsSubtitle') : f('payoutSelfSubtitle')}
      actions={
        hasPermission('finance-manager:sales-commission:query') ? (
          <Button
            onClick={() => history.push('/finance-manager/sales-commission')}
          >
            {f('payoutViewSalesCommission')}
          </Button>
        ) : undefined
      }
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {financeWriter ? f('payoutRuleNotice') : f('payoutSelfScopeHint')}
        </div>

        <section
          className={`${styles.panel} ${styles.listRows} ${styles.payoutRows}`}
        >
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
                      : financeWriter
                        ? 'payoutNoGenerated'
                        : 'payoutNoGeneratedSelf',
                  )
                : undefined
            }
            emptyAction={
              !listQuery.data?.records.length && Object.keys(clean).length ? (
                <Button onClick={resetFilters}>
                  {f('payoutResetFilters')}
                </Button>
              ) : undefined
            }
          >
            {listQuery.data?.records.length ? (
              <>
                <GridTable
                  minimum={1020}
                  alignRight={[4, 5, 6]}
                  headers={payoutListHeaders(f, 'PAYROLL')}
                >
                  {listQuery.data.records.map((row) => {
                    const actions = payoutPaymentActions(canPaymentQuery, row);
                    const keyword = row.paymentNumber || row.payrollNumber;
                    return (
                      <tr key={String(row.id)}>
                        <td className={styles.listTitle}>
                          <Link
                            className="min-h-9 leading-9 whitespace-nowrap"
                            to={payoutDetailPath('PAYROLL', row.id)}
                          >
                            {row.payrollNumber}
                          </Link>
                          <span className={styles.muted}>
                            {f(
                              row.originalPayrollId != null
                                ? 'payoutItemKindSupplement'
                                : 'payoutKindMonthlyFull',
                            )}
                          </span>
                        </td>
                        <td>{row.salespersonName}</td>
                        <td className="whitespace-nowrap">
                          <strong>{businessMonthText(row.payoutMonth)}</strong>
                          <div className={styles.muted}>
                            {f('payoutCompletionShort', {
                              month: businessMonthText(row.completionMonth),
                            })}
                          </div>
                        </td>
                        <td className="whitespace-nowrap">
                          {row.plannedPaymentDate
                            ? businessDateText(row.plannedPaymentDate)
                            : '—'}
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          {cny(row.baseSalary)}
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          {cny(row.commissionAmount)}
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          <strong>{cny(row.amount)}</strong>
                        </td>
                        <td>
                          <PayoutCombinedStateTag
                            status={row.status}
                            paymentState={row.paymentState}
                          />
                        </td>
                        <td>
                          <PayoutRowActions
                            kind="PAYROLL"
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

        {financeWriter && (
          <section
            className={styles.panel}
            aria-label={f('payoutMonthResultTitle')}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-solid border-[var(--ant-color-border-secondary)] px-[22px] py-4 max-[800px]:px-4">
              <div>
                <h2 className="m-0 text-base font-semibold">
                  {f('payoutMonthPanelTitle')}
                </h2>
                <p className={`${styles.muted} mt-1 text-xs`}>
                  {f('payoutMonthPanelHint')}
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
                <Button
                  loading={monthQuery.isFetching}
                  onClick={() => void monthQuery.refetch()}
                >
                  {f('payoutRefreshMonth')}
                </Button>
                {showManualGenerate && (
                  <Button type="primary" onClick={() => setGenerating(true)}>
                    {f('payoutActionGenerate')}
                  </Button>
                )}
              </div>
            </div>
            <div className="px-[22px] py-4 max-[800px]:px-4">
              {monthQuery.isPending ? (
                <div className="flex justify-center py-4">
                  <Spin size="small" />
                </div>
              ) : monthQuery.error ? (
                <Alert
                  showIcon
                  type="error"
                  title={errorMessage(
                    monthQuery.error,
                    f('payoutActionFailed'),
                  )}
                  action={
                    <Button
                      size="small"
                      onClick={() => void monthQuery.refetch()}
                    >
                      {f('payoutQuery')}
                    </Button>
                  }
                />
              ) : monthData ? (
                <div className="grid min-w-0 grid-cols-1 gap-3">
                  <div className={`${styles.muted} text-xs`}>
                    {f('payoutMonthResultMonth', {
                      month: businessMonthText(monthData.payoutMonth),
                      completionMonth: businessMonthText(
                        monthData.completionMonth,
                      ),
                    })}
                    {' · '}
                    {f('payoutMonthPlanDate', {
                      date: businessDateText(monthData.plannedPaymentDate),
                    })}
                  </div>
                  <PayoutPendingPostingAlert
                    pending={monthData.pendingPosting}
                    message={monthData.pendingPostingMessage}
                    canOpenOrder={canOpenOrder}
                  />
                  {canGeneratePermission &&
                    monthData.blockCode &&
                    monthData.blockCode !== 'PENDING_POSTING' && (
                      <Alert showIcon type="warning" title={blockText} />
                    )}
                  {!canGeneratePermission && (
                    <Alert
                      showIcon
                      type="info"
                      title={f('payoutGenerateNoPermission')}
                    />
                  )}
                  {canGeneratePermission &&
                    monthData.canGenerate === false &&
                    !monthData.pendingPosting &&
                    !monthData.blockCode &&
                    generated.length > 0 &&
                    missing.length === 0 && (
                      <Alert
                        showIcon
                        type="info"
                        title={f('payoutBlockExistingOnly')}
                      />
                    )}
                  <div className={`${styles.muted} text-xs`}>
                    {f('payoutGeneratedSummary', {
                      count: generated.length,
                      missing: missing.length,
                      failures: failures.length,
                    })}
                  </div>

                  {generated.length > 0 && (
                    <details className="min-w-0 text-xs">
                      <summary className="cursor-pointer text-sm font-semibold">
                        {f('payoutGeneratedTitle')}（{generated.length}）
                      </summary>
                      <div className="mt-2 grid min-w-0 gap-1">
                        {generated.map((row) => (
                          <div
                            key={String(row.id)}
                            className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded border border-[var(--ant-color-border-secondary)] px-2 py-1"
                          >
                            <Link
                              to={payoutDetailPath('PAYROLL', row.id)}
                              className="min-w-0 break-all"
                            >
                              {row.salespersonName} · {row.payrollNumber}
                            </Link>
                            <span className="tabular-nums">
                              {f('payoutGeneratedAmount')} {cny(row.amount)}
                            </span>
                            <PayoutReviewStatusTag status={row.status} />
                          </div>
                        ))}
                      </div>
                      <p className={`${styles.muted} mt-1 text-xs`}>
                        {f('payoutGeneratedKeepNote')}
                      </p>
                    </details>
                  )}

                  <details className="min-w-0 max-w-full text-xs">
                    <summary className="cursor-pointer text-sm font-semibold">
                      {f('payoutMissingExpand', { count: missing.length })}
                    </summary>
                    <div className="mt-2 min-w-0 max-w-full">
                      {missing.length ? (
                        <GridTable
                          minimum={900}
                          headers={[
                            f('payoutColPerson'),
                            f('payoutProfileStatus'),
                            f('payoutSalaryColumn'),
                            f('payoutReason'),
                            f('payoutActions'),
                          ]}
                        >
                          {missing.map((row) => (
                            <tr key={String(row.payeeId)}>
                              <td>
                                <strong>{row.payeeName}</strong>
                              </td>
                              <td>
                                {row.profileStatus &&
                                profileStatusKey(row.profileStatus)
                                  ? f(
                                      profileStatusKey(row.profileStatus) as
                                        | 'payoutProfileEnabled'
                                        | 'payoutProfileDisabled',
                                    )
                                  : '—'}
                              </td>
                              <td>
                                {row.baseSalary == null ? (
                                  <Tag color="red">{f('payoutUnsetShort')}</Tag>
                                ) : (
                                  <span className="tabular-nums">
                                    {cny(row.baseSalary)}
                                    {Number(row.baseSalary) === 0 && (
                                      <span
                                        className={`${styles.muted} ml-1 text-xs`}
                                      >
                                        ({f('payoutMissingSalaryZeroHint')})
                                      </span>
                                    )}
                                  </span>
                                )}
                              </td>
                              <td>
                                <details>
                                  <summary className="cursor-pointer">
                                    {missingReasonText(row)}
                                  </summary>
                                  <div className="mt-1 space-y-1">
                                    {row.lastFailureReason && (
                                      <div className="text-[var(--ant-color-error)]">
                                        {f('payoutLastFailure')}：
                                        {row.lastFailureReason}
                                      </div>
                                    )}
                                    {row.lastFailureAt && (
                                      <div className={styles.muted}>
                                        {dateText(row.lastFailureAt)}
                                        {row.lastOperatorName
                                          ? ` · ${row.lastOperatorName}`
                                          : ''}
                                      </div>
                                    )}
                                  </div>
                                </details>
                              </td>
                              <td>
                                {canOpenSalesperson && (
                                  <Link to="/team-manager/salesperson">
                                    {f('payoutGoSalesperson')}
                                  </Link>
                                )}
                              </td>
                            </tr>
                          ))}
                        </GridTable>
                      ) : (
                        <p className={`${styles.muted} text-sm`}>
                          {f('payoutNoMissing')}
                        </p>
                      )}
                    </div>
                  </details>

                  <details className="min-w-0 text-xs">
                    <summary className="cursor-pointer text-sm font-semibold">
                      {f('payoutFailureExpand', { count: failures.length })}
                    </summary>
                    <div className="mt-2">
                      <PayoutFailureList
                        title={f('payoutFailuresTitle')}
                        failures={failures}
                        payeeNames={nameById}
                      />
                    </div>
                  </details>
                </div>
              ) : null}
            </div>
          </section>
        )}
      </div>

      {generating && monthData && (
        <GenerateModal
          kind="PAYROLL"
          payoutMonth={month}
          targets={targets}
          hint={f('payoutGeneratedSummary', {
            count: generated.length,
            missing: missing.length,
            failures: failures.length,
          })}
          onClose={() => setGenerating(false)}
          onFinished={async () => {
            await Promise.all([
              monthQuery.refetch({ throwOnError: true }),
              listQuery.refetch({ throwOnError: true }),
            ]);
          }}
        />
      )}
    </WorkspacePage>
  );
}
