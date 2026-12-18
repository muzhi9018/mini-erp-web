import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import {
  Alert,
  Button,
  DatePicker,
  Empty,
  Input,
  Select,
  Spin,
  Tag,
} from 'antd';
import { useEffect, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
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
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  errorMessage,
  GridTable,
  Paginator,
} from '@/pages/sales-manager/shared/ui';
import {
  getSalesPayrollMonth,
  listSalesPayrolls,
  statSalesPayrolls,
} from '@/services/finance/payouts';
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
  PayoutPaymentStateTag,
  PayoutReviewStatusTag,
  payoutBlockKey,
  payoutMissingReasonKey,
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
  const [month, setMonth] = useState(currentTaipeiMonth);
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
    ...(clean.orderNumber ? { orderNumber: clean.orderNumber } : {}),
    ...(clean.status ? { status: clean.status } : {}),
    ...(clean.paymentState ? { paymentState: clean.paymentState } : {}),
  };

  const listQuery = useQuery({
    queryKey: ['sales-payrolls', scopeKey, queryBase, page],
    queryFn: () =>
      listSalesPayrolls({ ...queryBase, pageNum: page, pageSize: 15 }),
    enabled: allowed,
    retry: false,
  });
  const statQuery = useQuery({
    queryKey: ['sales-payroll-stat', scopeKey, queryBase],
    queryFn: () => statSalesPayrolls(queryBase),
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

  const stat = statQuery.data;
  const paymentLink = (keyword: string) =>
    `${paymentPath}?tab=PAYROLL&keyword=${encodeURIComponent(keyword)}`;

  return (
    <WorkspacePage title={f('payoutsTitle')} subtitle={f('payoutsSubtitle')}>
      <div className={styles.stack}>
        {!financeWriter && (
          <Alert showIcon type="info" title={f('payoutSelfScopeHint')} />
        )}

        {financeWriter && (
          <section className={`${styles.panel} p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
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
            <div className="mt-3">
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
                  {monthData.pendingPosting && (
                    <Alert
                      showIcon
                      type="warning"
                      title={f('payoutPendingPostingTitle')}
                      description={
                        <div className="grid gap-2">
                          <div>
                            {monthData.pendingPostingMessage ||
                              f('payoutPendingPostingBlocked')}
                          </div>
                          {canOpenOrder && (
                            <div>
                              <Button
                                size="small"
                                onClick={() =>
                                  history.push('/sales-manager/sales-order')
                                }
                              >
                                {f('payoutPendingPostingLink')}
                              </Button>
                            </div>
                          )}
                        </div>
                      }
                    />
                  )}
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
                    <div className="min-w-0">
                      <h3 className="mb-2 text-sm font-semibold">
                        {f('payoutGeneratedTitle')}
                      </h3>
                      <div className="grid min-w-0 gap-1 text-xs">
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
                    </div>
                  )}

                  <div className="min-w-0 max-w-full">
                    <h3 className="mb-2 text-sm font-semibold">
                      {f('payoutMissingTitle')}
                    </h3>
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
                            <td>{row.profileStatus || '—'}</td>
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
                              <div className="text-xs">
                                {missingReasonText(row)}
                              </div>
                              {row.lastFailureReason && (
                                <div className="text-xs text-[var(--ant-color-error)]">
                                  {f('payoutLastFailure')}：
                                  {row.lastFailureReason}
                                </div>
                              )}
                              {row.lastFailureAt && (
                                <div className={`${styles.muted} text-xs`}>
                                  {dateText(row.lastFailureAt)}
                                  {row.lastOperatorName
                                    ? ` · ${row.lastOperatorName}`
                                    : ''}
                                </div>
                              )}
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

                  {failures.length > 0 && (
                    <div className="min-w-0">
                      <h3 className="mb-2 text-sm font-semibold">
                        {f('payoutFailuresTitle')}
                      </h3>
                      <div className="grid min-w-0 gap-1 text-xs">
                        {failures.map((row) => (
                          <div
                            key={String(row.id)}
                            className="rounded border border-[var(--ant-color-border-secondary)] px-2 py-1"
                          >
                            <span className="font-medium">
                              {row.payeeId != null
                                ? nameById.get(String(row.payeeId)) ||
                                  String(row.payeeId)
                                : '—'}
                            </span>
                            {' · '}
                            {row.failureReason || f('payoutFailureReason')}
                            {row.operatorName ? ` · ${row.operatorName}` : ''}
                            {row.gmtCreate
                              ? ` · ${dateText(row.gmtCreate)}`
                              : ''}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </section>
        )}

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{f('payoutColDoc')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {stat ? stat.totalCount : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{f('payoutAmount')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {stat ? cny(stat.totalAmount) : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{f('payoutPaidAmount')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {stat ? cny(stat.paidAmount) : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{f('payoutRemainingAmount')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
              {stat ? cny(stat.remainingAmount) : '—'}
            </div>
          </div>
        </div>

        <section className={`${styles.panel} ${styles.quoteList}`}>
          <div className={styles.filters}>
            <DatePicker
              picker="month"
              format="YYYY-MM"
              aria-label={f('payoutFilterMonth')}
              placeholder={f('payoutFilterMonth')}
              value={monthToDayjs(draft.payoutMonth)}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  payoutMonth: value ? value.format('YYYY-MM') : undefined,
                })
              }
            />
            {financeWriter && (
              <Input
                className="w-[160px]"
                allowClear
                aria-label={f('payoutFilterPerson')}
                placeholder={f('payoutSearchPersonPlaceholder')}
                maxLength={128}
                value={draft.personName ?? ''}
                onChange={(event) =>
                  setDraft({ ...draft, personName: event.target.value })
                }
                onPressEnter={applyFilters}
              />
            )}
            <Input
              className="w-[180px]"
              allowClear
              aria-label={f('payoutFilterNumber')}
              placeholder={f('payoutSearchNumberPlaceholder')}
              maxLength={64}
              value={draft.number ?? ''}
              onChange={(event) =>
                setDraft({ ...draft, number: event.target.value })
              }
              onPressEnter={applyFilters}
            />
            <Input
              className="w-[180px]"
              allowClear
              aria-label={f('payoutFilterOrderNumber')}
              placeholder={f('payoutSearchOrderPlaceholder')}
              maxLength={64}
              value={draft.orderNumber ?? ''}
              onChange={(event) =>
                setDraft({ ...draft, orderNumber: event.target.value })
              }
              onPressEnter={applyFilters}
            />
            <Select
              className="w-[150px]"
              allowClear
              aria-label={f('payoutFilterStatus')}
              placeholder={f('payoutAllStatuses')}
              value={draft.status}
              options={[
                { value: 'DRAFT', label: f('payoutStatusDraft') },
                { value: 'PENDING', label: f('payoutStatusPending') },
                { value: 'REJECTED', label: f('payoutStatusRejected') },
                { value: 'APPROVED', label: f('payoutStatusApproved') },
              ]}
              onChange={(value) => setDraft({ ...draft, status: value })}
            />
            <Select
              className="w-[160px]"
              allowClear
              aria-label={f('payoutFilterPaymentState')}
              placeholder={f('payoutAllPaymentStates')}
              value={draft.paymentState}
              options={[
                { value: 'PENDING', label: f('payoutPaymentPending') },
                { value: 'UNKNOWN', label: f('payoutPaymentUnknown') },
                { value: 'PAID', label: f('payoutPaymentPaid') },
                { value: 'NO_PAYMENT', label: f('payoutPaymentNoPayment') },
              ]}
              onChange={(value) => setDraft({ ...draft, paymentState: value })}
            />
            <Button type="primary" onClick={applyFilters}>
              {f('payoutQuery')}
            </Button>
            <Button onClick={resetFilters}>{f('payoutReset')}</Button>
          </div>

          {listQuery.isPending ? (
            <div className="flex justify-center py-8">
              <Spin />
            </div>
          ) : listQuery.error ? (
            <div className="p-4">
              <Alert
                showIcon
                type="error"
                title={errorMessage(listQuery.error, f('payoutActionFailed'))}
                action={
                  <Button size="small" onClick={() => void listQuery.refetch()}>
                    {f('payoutQuery')}
                  </Button>
                }
              />
            </div>
          ) : !listQuery.data?.records.length ? (
            <div className="py-10">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={f(
                  Object.keys(clean).length
                    ? 'payoutEmptyFiltered'
                    : 'payoutNoGenerated',
                )}
              />
            </div>
          ) : (
            <>
              <GridTable
                minimum={1180}
                alignRight={[3, 4]}
                headers={[
                  f('payoutColDoc'),
                  f('payoutColPerson'),
                  f('payoutColMonth'),
                  f('payoutColAmount'),
                  f('payoutColPaid'),
                  f('payoutColStatus'),
                  f('payoutColPaymentState'),
                  f('payoutColActions'),
                ]}
              >
                {listQuery.data.records.map((row) => {
                  const canViewPayment =
                    canPaymentQuery && row.paymentOrderId != null;
                  const canGoPay =
                    canPaymentQuery &&
                    row.canPay &&
                    row.paymentState !== 'PAID';
                  const canResolve =
                    canPaymentQuery &&
                    row.paymentState === 'UNKNOWN' &&
                    row.paymentNumber != null;
                  const keyword = row.paymentNumber || row.payrollNumber;
                  return (
                    <tr key={String(row.id)}>
                      <td className={styles.listTitle}>
                        <Link to={payoutDetailPath('PAYROLL', row.id)}>
                          {row.payrollNumber}
                        </Link>
                        {row.originalPayrollId != null && (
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
                      <td>{row.salespersonName}</td>
                      <td className="whitespace-nowrap">
                        <strong>{businessMonthText(row.payoutMonth)}</strong>
                        <div className={styles.muted}>
                          {businessMonthText(row.completionMonth)}
                        </div>
                      </td>
                      <td className="quote-right whitespace-nowrap">
                        <strong>{cny(row.amount)}</strong>
                        <div className={`${styles.muted} text-xs`}>
                          {f('payoutBaseSalaryShort')} {cny(row.baseSalary)} ·{' '}
                          {f('payoutCommissionShort')}{' '}
                          {cny(row.commissionAmount)}
                        </div>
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
                        <div className={styles.templateActions}>
                          <Link to={payoutDetailPath('PAYROLL', row.id)}>
                            {f('payoutDetail')}
                          </Link>
                          {canViewPayment && row.paymentOrderId && (
                            <Link
                              to={`${paymentPath}/${encodeURIComponent(String(row.paymentOrderId))}?from=PAYROLL`}
                            >
                              {f('payoutViewPayment')}
                            </Link>
                          )}
                          {canResolve && (
                            <Link to={paymentLink(keyword)}>
                              {f('payoutResolveUnknown')}
                            </Link>
                          )}
                          {!canResolve && canGoPay && (
                            <Link to={paymentLink(keyword)}>
                              {f('payoutPayNow')}
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </GridTable>
              <footer className={styles.templatePager}>
                <span className={styles.muted}>
                  {f('recordCount', { count: listQuery.data.total })}
                </span>
                <Paginator
                  page={page}
                  total={listQuery.data.total}
                  onChange={setPage}
                />
              </footer>
            </>
          )}
        </section>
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
              statQuery.refetch({ throwOnError: true }),
            ]);
          }}
        />
      )}
    </WorkspacePage>
  );
}
