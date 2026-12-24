import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, DatePicker, Spin, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import {
  businessDateText,
  businessMonthText,
  cny,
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
  const t = useI18n();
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
      <WorkspacePage title={t('finance.payoutsTitle', '销售薪资')}>
        <Alert
          showIcon
          type="warning"
          title={t(
            'finance.payoutNoAccess',
            '当前账号没有查看该发放单的权限。',
          )}
        />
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
      ? t(
          `finance.${blockKey}`,
          (financeZh as Record<string, string>)[blockKey],
          { month: businessMonthText(monthData?.payoutMonth) },
        )
      : undefined);
  const missingReasonText = (row: Finance.PersonnelPayoutMissing) => {
    if (row.reasonMessage) return row.reasonMessage;
    const key = payoutMissingReasonKey(row.reasonCode);
    return key
      ? t(`finance.${key}`, (financeZh as Record<string, string>)[key])
      : '—';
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
      row.reasonMessage ||
      (reasonKey
        ? t(
            `finance.${reasonKey}`,
            (financeZh as Record<string, string>)[reasonKey],
          )
        : undefined);
    const detailParts: string[] = [];
    if (salaryMissing) {
      detailParts.push(
        reasonText ||
          t(
            'finance.payoutMissingSalaryUnset',
            '基本工资未配置，请先到销售档案补齐',
          ),
      );
    } else {
      detailParts.push(
        `${t('finance.payoutBaseSalary', '基本工资（生成时快照）')} ${cny(row.baseSalary)}`,
      );
      if (Number(row.baseSalary) === 0) {
        detailParts.push(
          t('finance.payoutMissingSalaryZeroHint', '显式 0 为有效值'),
        );
      }
    }
    if (row.lastFailureReason) {
      detailParts.push(
        `${t('finance.payoutLastFailure', '最近失败')}：${row.lastFailureReason}`,
      );
    }
    return {
      id: row.payeeId,
      name: row.payeeName,
      eligible,
      detail: detailParts.join(' · '),
      disabledReason: salaryMissing
        ? reasonText ||
          t(
            'finance.payoutMissingSalaryUnset',
            '基本工资未配置，请先到销售档案补齐',
          )
        : !eligible
          ? reasonText ||
            t(
              'finance.payoutGenerateStale',
              '月度结果已变化，请重新读取后再生成',
            )
          : undefined,
    };
  });

  const paymentLink = (keyword: string) =>
    `${paymentPath}?tab=PAYROLL&keyword=${encodeURIComponent(keyword)}`;

  return (
    <WorkspacePage
      title={
        financeWriter
          ? t('finance.payoutsTitle', '销售薪资')
          : t('finance.payoutsTitleSelf', '销售薪资（本人只读）')
      }
      subtitle={
        financeWriter
          ? t(
              'finance.payoutsSubtitle',
              '查看与核对销售工资单（基本工资＋上月完结订单销售提成），复核通过后于次月 15 日整单全额发放。',
            )
          : t(
              'finance.payoutSelfSubtitle',
              '仅查看本人工资构成、订单提成来源及发放回执；不扩大到全员工资或财务操作。',
            )
      }
      actions={
        hasPermission('finance-manager:sales-commission:query') ? (
          <Button
            onClick={() => history.push('/finance-manager/sales-commission')}
          >
            {t('finance.payoutViewSalesCommission', '查看销售提成')}
          </Button>
        ) : undefined
      }
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {financeWriter
            ? t(
                'finance.payoutRuleNotice',
                '归完结月份、次月 15 日整单全额发放：11 月完结订单归入 12 月 15 日发放，12 月完结订单归入次年 1 月 15 日发放。已生成单据继续原单核对及支付，不提供普通撤销、释放来源或重建。',
              )
            : t(
                'finance.payoutSelfScopeHint',
                '当前为本人只读范围：仅展示本人发放单、构成、来源、进度及回执。',
              )}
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
                ? Object.keys(clean).length
                  ? t('finance.payoutEmptyFiltered', '暂无符合条件的发放单')
                  : financeWriter
                    ? t('finance.payoutNoGenerated', '尚未生成任何工资单')
                    : t('finance.payoutNoGeneratedSelf', '暂无本人工资单')
                : undefined
            }
            emptyAction={
              !listQuery.data?.records.length && Object.keys(clean).length ? (
                <Button onClick={resetFilters}>
                  {t('finance.payoutResetFilters', '重置筛选')}
                </Button>
              ) : undefined
            }
          >
            {listQuery.data?.records.length ? (
              <>
                <GridTable
                  minimum={1020}
                  alignRight={[4, 5, 6]}
                  headers={payoutListHeaders(t, 'PAYROLL')}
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
                            {row.originalPayrollId != null
                              ? t(
                                  'finance.payoutItemKindSupplement',
                                  '正向补发',
                                )
                              : t(
                                  'finance.payoutKindMonthlyFull',
                                  '月度全额发放',
                                )}
                          </span>
                        </td>
                        <td>{row.salespersonName}</td>
                        <td className="whitespace-nowrap">
                          <strong>{businessMonthText(row.payoutMonth)}</strong>
                          <div className={styles.muted}>
                            {t(
                              'finance.payoutCompletionShort',
                              '完结 {month}',
                              {
                                month: businessMonthText(row.completionMonth),
                              },
                            )}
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
            aria-label={t('finance.payoutMonthResultTitle', '月度生成结果')}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-solid border-[var(--ant-color-border-secondary)] px-[22px] py-4 max-[800px]:px-4">
              <div>
                <h2 className="m-0 text-base font-semibold">
                  {t('finance.payoutMonthPanelTitle', '月度生成结果')}
                </h2>
                <p className={`${styles.muted} mt-1 text-xs`}>
                  {t(
                    'finance.payoutMonthPanelHint',
                    '正常由月度任务生成；仅失败月仍有缺失且当前角色有权时手动补发生成，只补未生成人员。',
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <DatePicker
                  picker="month"
                  format="YYYY-MM"
                  aria-label={t('finance.payoutFilterMonth', '发放月份')}
                  value={monthToDayjs(month)}
                  onChange={(value) => {
                    if (value) setMonth(value.format('YYYY-MM'));
                  }}
                />
                <Button
                  loading={monthQuery.isFetching}
                  onClick={() => void monthQuery.refetch()}
                >
                  {t('finance.payoutRefreshMonth', '刷新月度结果')}
                </Button>
                {showManualGenerate && (
                  <Button type="primary" onClick={() => setGenerating(true)}>
                    {t('finance.payoutActionGenerate', '手动生成工资')}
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
                    t('finance.payoutActionFailed', '操作失败，请重试'),
                  )}
                  action={
                    <Button
                      size="small"
                      onClick={() => void monthQuery.refetch()}
                    >
                      {t('finance.payoutQuery', '查询')}
                    </Button>
                  }
                />
              ) : monthData ? (
                <div className="grid min-w-0 grid-cols-1 gap-3">
                  <div className={`${styles.muted} text-xs`}>
                    {t(
                      'finance.payoutMonthResultMonth',
                      '{month} 发放月工资生成结果（归属 {completionMonth} 完结订单）',
                      {
                        month: businessMonthText(monthData.payoutMonth),
                        completionMonth: businessMonthText(
                          monthData.completionMonth,
                        ),
                      },
                    )}
                    {' · '}
                    {t('finance.payoutMonthPlanDate', '计划发放日 {date}', {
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
                      title={t(
                        'finance.payoutGenerateNoPermission',
                        '当前账号无权手动生成工资，仅可查看月度结果。',
                      )}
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
                        title={t(
                          'finance.payoutBlockExistingOnly',
                          '当前月份已有正常发放单且没有缺失人员，已生成单据不覆盖、不重建。',
                        )}
                      />
                    )}
                  <div className={`${styles.muted} text-xs`}>
                    {t(
                      'finance.payoutGeneratedSummary',
                      '已生成 {count} 人 · 缺失 {missing} 人 · 失败记录 {failures} 条',
                      {
                        count: generated.length,
                        missing: missing.length,
                        failures: failures.length,
                      },
                    )}
                  </div>

                  {generated.length > 0 && (
                    <details className="min-w-0 text-xs">
                      <summary className="cursor-pointer text-sm font-semibold">
                        {t('finance.payoutGeneratedTitle', '已生成发放单')}（
                        {generated.length}）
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
                              {t(
                                'finance.payoutGeneratedAmount',
                                '已生成单据金额',
                              )}{' '}
                              {cny(row.amount)}
                            </span>
                            <PayoutReviewStatusTag status={row.status} />
                          </div>
                        ))}
                      </div>
                      <p className={`${styles.muted} mt-1 text-xs`}>
                        {t(
                          'finance.payoutGeneratedKeepNote',
                          '已生成单据保留生成时金额及来源，不按最新档案配置或最新预览覆盖；差额按正向补发处理。',
                        )}
                      </p>
                    </details>
                  )}

                  <details className="min-w-0 max-w-full text-xs">
                    <summary className="cursor-pointer text-sm font-semibold">
                      {t(
                        'finance.payoutMissingExpand',
                        '展开查看缺失人员与原因（{count} 人）',
                        { count: missing.length },
                      )}
                    </summary>
                    <div className="mt-2 min-w-0 max-w-full">
                      {missing.length ? (
                        <GridTable
                          minimum={900}
                          headers={[
                            t('finance.payoutColPerson', '人员'),
                            t('finance.payoutProfileStatus', '档案状态'),
                            t('finance.payoutSalaryColumn', '基本工资'),
                            t('finance.payoutReason', '原因 / 最新失败'),
                            t('finance.payoutActions', '操作'),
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
                                  ? t(
                                      `finance.${
                                        profileStatusKey(row.profileStatus) as
                                          | 'payoutProfileEnabled'
                                          | 'payoutProfileDisabled'
                                      }`,
                                      (financeZh as Record<string, string>)[
                                        profileStatusKey(row.profileStatus) as
                                          | 'payoutProfileEnabled'
                                          | 'payoutProfileDisabled'
                                      ],
                                    )
                                  : '—'}
                              </td>
                              <td>
                                {row.baseSalary == null ? (
                                  <Tag color="red">
                                    {t('finance.payoutUnsetShort', '未配置')}
                                  </Tag>
                                ) : (
                                  <span className="tabular-nums">
                                    {cny(row.baseSalary)}
                                    {Number(row.baseSalary) === 0 && (
                                      <span
                                        className={`${styles.muted} ml-1 text-xs`}
                                      >
                                        (
                                        {t(
                                          'finance.payoutMissingSalaryZeroHint',
                                          '显式 0 为有效值',
                                        )}
                                        )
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
                                        {t(
                                          'finance.payoutLastFailure',
                                          '最近失败',
                                        )}
                                        ：{row.lastFailureReason}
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
                                    {t(
                                      'finance.payoutGoSalesperson',
                                      '前往销售档案',
                                    )}
                                  </Link>
                                )}
                              </td>
                            </tr>
                          ))}
                        </GridTable>
                      ) : (
                        <p className={`${styles.muted} text-sm`}>
                          {t('finance.payoutNoMissing', '本期没有缺失人员')}
                        </p>
                      )}
                    </div>
                  </details>

                  <details className="min-w-0 text-xs">
                    <summary className="cursor-pointer text-sm font-semibold">
                      {t(
                        'finance.payoutFailureExpand',
                        '展开查看失败记录（{count}）',
                        { count: failures.length },
                      )}
                    </summary>
                    <div className="mt-2">
                      <PayoutFailureList
                        title={t('finance.payoutFailuresTitle', '失败记录')}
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
          hint={t(
            'finance.payoutGeneratedSummary',
            '已生成 {count} 人 · 缺失 {missing} 人 · 失败记录 {failures} 条',
            {
              count: generated.length,
              missing: missing.length,
              failures: failures.length,
            },
          )}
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
