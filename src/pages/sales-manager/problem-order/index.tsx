import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { Alert, Button, DatePicker, Empty, Input, Select, Tag } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { cny } from '@/pages/finance-manager/shared';
import {
  ActionCell,
  type RowActionItem,
} from '@/pages/purchase-manager/shared/ui';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { pageSize } from '@/pages/sales-manager/shared/ui';
import {
  getProblemDetail,
  listProblems,
  statProblems,
} from '@/services/sales/salesOrderProblem';
import { money } from '@/utils/money';
import { cleanInput } from '@/utils/string';
import {
  ArrangeCompensationModal,
  CloseProblemModal,
  FinanceConfirmModal,
  ReconfirmModal,
  VoidProblemModal,
} from './ProblemModals';
import {
  COMPENSATION_PROGRESSES,
  CompensationProgressTag,
  DeductionStatusTag,
  FinanceConfirmStatusTag,
  PROBLEM_STATUSES,
  ProblemStatusTag,
  problemCreatePath,
  problemDetailPath,
  problemEditPath,
  problemTypeKey,
  useProblemText,
} from './shared';

type ListFilter = {
  problemNumber: string;
  orderNumber: string;
  customerName: string;
  salespersonName: string;
  status?: Sales.ProblemStatus;
  compensationProgress?: Sales.ProblemCompensationProgress;
  discoveredFrom?: string;
  discoveredTo?: string;
  page: number;
};

type SavedListState = {
  draft: ListFilter;
  applied: ListFilter;
};

const emptyFilter = (): ListFilter => ({
  problemNumber: '',
  orderNumber: '',
  customerName: '',
  salespersonName: '',
  status: undefined,
  compensationProgress: undefined,
  discoveredFrom: undefined,
  discoveredTo: undefined,
  page: 1,
});

function loadListState(scopeKey: string): SavedListState {
  const defaults: SavedListState = {
    draft: emptyFilter(),
    applied: emptyFilter(),
  };
  try {
    const raw = window.sessionStorage.getItem(`problem-order-list:${scopeKey}`);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<SavedListState>;
    return {
      draft: { ...defaults.draft, ...saved.draft },
      applied: { ...defaults.applied, ...saved.applied },
    };
  } catch {
    return defaults;
  }
}

type ModalIntent =
  | {
      type: 'confirm' | 'reconfirm' | 'arrange' | 'close' | 'void';
      id: Sales.Id;
    }
  | undefined;

export default function ProblemOrderListPage() {
  const scopeKey = useUserScopeKey();
  return <ProblemOrderListContent key={scopeKey} scopeKey={scopeKey} />;
}

function ProblemOrderListContent({ scopeKey }: { scopeKey: string }) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const refreshFinance = useFinanceRefresh();
  const roleCode = initialState?.currentUser?.roleCode?.toUpperCase();
  const isAgentRole = roleCode === 'AGENT';

  const [initial] = useState(() => loadListState(scopeKey));
  const [draft, setDraft] = useState<ListFilter>(initial.draft);
  const [applied, setApplied] = useState<ListFilter>(initial.applied);
  const [intent, setIntent] = useState<ModalIntent>();
  const [execPaymentId, setExecPaymentId] = useState<Finance.Id>();

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        `problem-order-list:${scopeKey}`,
        JSON.stringify({ draft, applied } satisfies SavedListState),
      );
    } catch {
      // ignore storage errors
    }
  }, [applied, draft, scopeKey]);

  const queryParams: Sales.ProblemQuery = {
    problemNumber: cleanInput(applied.problemNumber),
    orderNumber: cleanInput(applied.orderNumber),
    customerName: cleanInput(applied.customerName),
    salespersonName: cleanInput(applied.salespersonName),
    status: applied.status,
    compensationProgress: applied.compensationProgress,
    discoveredFrom: applied.discoveredFrom,
    discoveredTo: applied.discoveredTo,
    pageNum: applied.page,
    pageSize,
  };

  const statParams: Omit<Sales.ProblemQuery, 'pageNum' | 'pageSize'> = {
    problemNumber: queryParams.problemNumber,
    orderNumber: queryParams.orderNumber,
    customerName: queryParams.customerName,
    salespersonName: queryParams.salespersonName,
    status: queryParams.status,
    compensationProgress: queryParams.compensationProgress,
    discoveredFrom: queryParams.discoveredFrom,
    discoveredTo: queryParams.discoveredTo,
  };

  const listQuery = useQuery({
    queryKey: ['sales-order-problems', scopeKey, queryParams],
    queryFn: () => listProblems(queryParams),
    retry: false,
  });

  const statQuery = useQuery({
    queryKey: ['sales-order-problem-stat', scopeKey, statParams],
    queryFn: () => statProblems(statParams),
    retry: false,
  });

  // 列表行操作打开弹窗前加载完整详情（包含版本、明细与关联付款单）
  const intentDetailQuery = useQuery({
    queryKey: ['sales-order-problem', scopeKey, intent?.id],
    queryFn: () => getProblemDetail(intent?.id as Sales.Id),
    enabled: Boolean(intent?.id),
    retry: false,
    refetchOnMount: 'always',
  });

  const canCreate =
    !isAgentRole && hasPermission('sales-manager:sales-order-problem:create');
  const canViewOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');

  const hasFilters = Boolean(
    applied.problemNumber ||
      applied.orderNumber ||
      applied.customerName ||
      applied.salespersonName ||
      applied.status ||
      applied.compensationProgress ||
      applied.discoveredFrom ||
      applied.discoveredTo,
  );

  const handleQuery = () => {
    setApplied({ ...draft, page: 1 });
  };

  const handleReset = () => {
    const empty = emptyFilter();
    setDraft(empty);
    setApplied(empty);
  };

  const stat = statQuery.data;
  const originalByCurrency = stat?.originalLossByCurrency ?? [];

  const statusLabel = (status: Sales.ProblemStatus) => {
    if (status === 'CLOSED') return t('statusClosed');
    if (status === 'VOIDED') return t('statusVoided');
    if (status === 'PROCESSING') return t('statusProcessing');
    return t('statusDraft');
  };

  const compLabel = (progress: Sales.ProblemCompensationProgress) => {
    if (progress === 'NO_COMPENSATION') return t('compNoCompensation');
    if (progress === 'PENDING') return t('compPending');
    if (progress === 'PARTIAL') return t('compPartial');
    if (progress === 'PAID') return t('compPaid');
    return t('compUnknown');
  };

  const buildRowActions = (row: Sales.Problem): RowActionItem[] => {
    const actions: RowActionItem[] = [
      {
        key: 'detail',
        label: t('actionDetail'),
        onClick: () => history.push(problemDetailPath(row.id)),
      },
    ];
    if (row.canEdit) {
      actions.push({
        key: 'edit',
        label: t('actionEdit'),
        onClick: () => history.push(problemEditPath(row.id)),
      });
    }
    if (row.canConfirm) {
      actions.push({
        key: 'confirm',
        label: t('actionConfirm'),
        onClick: () => setIntent({ type: 'confirm', id: row.id }),
      });
    }
    if (row.canReconfirm) {
      actions.push({
        key: 'reconfirm',
        label: t('actionReconfirm'),
        onClick: () => setIntent({ type: 'reconfirm', id: row.id }),
      });
    }
    if (row.canArrangePayment) {
      actions.push({
        key: 'arrange',
        label: t('actionArrangePay'),
        onClick: () => setIntent({ type: 'arrange', id: row.id }),
      });
    }
    if (row.canClose) {
      actions.push({
        key: 'close',
        label: t('actionClose'),
        onClick: () => setIntent({ type: 'close', id: row.id }),
      });
    }
    if (row.canVoid) {
      actions.push({
        key: 'void',
        label: t('actionVoid'),
        danger: true,
        onClick: () => setIntent({ type: 'void', id: row.id }),
      });
    }
    return actions;
  };

  const intentProblem = intentDetailQuery.data;

  return (
    <WorkspacePage
      title={t('title')}
      subtitle={t('subtitle')}
      actions={
        canCreate ? (
          <Button
            type="primary"
            onClick={() => history.push(problemCreatePath)}
          >
            {t('newProblem')}
          </Button>
        ) : undefined
      }
    >
      <div className={styles.stack}>
        {/* 顶部人民币统计卡（绝不把确认损失和赔付相加成总支出，原币仅分币种展示） */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('statConfirmedLoss')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {stat ? cny(stat.confirmedLossAmount) : '—'}
            </div>
            <div className={`mt-1 ${styles.muted}`}>
              {t('statNewLoss')} {stat ? cny(stat.newLossAmount) : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('statNewLoss')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {stat ? cny(stat.newLossAmount) : '—'}
            </div>
            <div className={`mt-1 ${styles.muted}`}>
              {stat
                ? t('statTotalNote', {
                    draft: stat.draftCount,
                    processing: stat.processingCount,
                    closed: stat.closedCount,
                    voided: stat.voidedCount,
                  })
                : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('statConfirmedCompensation')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {stat ? cny(stat.confirmedCompensationAmount) : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('statPaidCompensation')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {stat ? cny(stat.paidCompensationAmount) : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{t('statRemainingCompensation')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
              {stat ? cny(stat.remainingCompensationAmount) : '—'}
            </div>
          </div>
        </div>

        {/* 原销售币种损失（分币种独立展示，不跨币种相加） */}
        {originalByCurrency.length > 0 && (
          <div
            className={`${styles.panel} flex flex-wrap items-center gap-3 px-4 py-2.5 text-xs`}
          >
            <span className="text-[var(--ant-color-text-secondary)]">
              {t('statOriginalLossTitle')}：
            </span>
            {originalByCurrency.map((item) => (
              <Tag key={item.currency} color="blue" className="tabular-nums">
                {item.currency} {money(item.amount, item.currency)} ·{' '}
                {t('statOriginalLossCount', { count: item.count })}
              </Tag>
            ))}
          </div>
        )}

        <Alert showIcon type="info" title={t('dualCurrencyBanner')} />

        {/* 查询筛选区 */}
        <section className={`${styles.panel} p-4`}>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="w-[170px] max-w-full"
              allowClear
              placeholder={t('filterProblemNumber')}
              value={draft.problemNumber}
              onChange={(e) =>
                setDraft({ ...draft, problemNumber: e.target.value })
              }
              onPressEnter={handleQuery}
            />
            <Input
              className="w-[170px] max-w-full"
              allowClear
              placeholder={t('filterOrderNumber')}
              value={draft.orderNumber}
              onChange={(e) =>
                setDraft({ ...draft, orderNumber: e.target.value })
              }
              onPressEnter={handleQuery}
            />
            <Input
              className="w-[160px] max-w-full"
              allowClear
              placeholder={t('filterCustomer')}
              value={draft.customerName}
              onChange={(e) =>
                setDraft({ ...draft, customerName: e.target.value })
              }
              onPressEnter={handleQuery}
            />
            <Input
              className="w-[140px] max-w-full"
              allowClear
              placeholder={t('filterSalesperson')}
              value={draft.salespersonName}
              onChange={(e) =>
                setDraft({ ...draft, salespersonName: e.target.value })
              }
              onPressEnter={handleQuery}
            />
            <Select
              className="w-[140px]"
              allowClear
              placeholder={t('filterStatus')}
              value={draft.status}
              options={PROBLEM_STATUSES.map((s) => ({
                value: s,
                label: statusLabel(s),
              }))}
              onChange={(val) => setDraft({ ...draft, status: val })}
            />
            <Select
              className="w-[150px]"
              allowClear
              placeholder={t('filterCompensation')}
              value={draft.compensationProgress}
              options={COMPENSATION_PROGRESSES.map((c) => ({
                value: c,
                label: compLabel(c),
              }))}
              onChange={(val) =>
                setDraft({ ...draft, compensationProgress: val })
              }
            />
            <DatePicker.RangePicker
              format="YYYY-MM-DD"
              allowEmpty={[true, true]}
              placeholder={[t('startDate'), t('endDate')]}
              value={[
                draft.discoveredFrom ? dayjs(draft.discoveredFrom) : null,
                draft.discoveredTo ? dayjs(draft.discoveredTo) : null,
              ]}
              onChange={(range) =>
                setDraft({
                  ...draft,
                  discoveredFrom: range?.[0]
                    ? range[0].format('YYYY-MM-DD')
                    : undefined,
                  discoveredTo: range?.[1]
                    ? range[1].format('YYYY-MM-DD')
                    : undefined,
                })
              }
            />
            <Button type="primary" onClick={handleQuery}>
              {t('query')}
            </Button>
            <Button onClick={handleReset}>{t('reset')}</Button>
          </div>
        </section>

        {/* 列表区域 */}
        <section className={styles.panel}>
          {listQuery.isPending || listQuery.isError ? (
            <div className="p-4">
              <QueryStatus
                pending={listQuery.isPending}
                error={listQuery.error}
                retry={() => listQuery.refetch()}
              />
            </div>
          ) : listQuery.data?.records.length ? (
            <>
              <GridTable
                minimum={1220}
                alignRight={[4, 5, 6]}
                headers={[
                  t('colProblem'),
                  t('colOrderCustomer'),
                  t('colDiscoveredDate'),
                  t('colProcessConfirm'),
                  t('colOriginalLoss'),
                  t('colCnyLoss'),
                  t('colCompensation'),
                  t('colDeduction'),
                  t('colActions'),
                ]}
              >
                {listQuery.data.records.map((row) => {
                  const currency = row.orderCurrency ?? 'CNY';
                  const hasComp = (row.confirmedCompensationAmount ?? 0) > 0;
                  return (
                    <tr key={String(row.id)}>
                      <td className={styles.listTitle}>
                        <Link
                          className="font-mono font-semibold"
                          to={problemDetailPath(row.id)}
                        >
                          {row.problemNumber}
                        </Link>
                        <div className="text-xs">{row.title}</div>
                        {row.problemType && (
                          <div className={styles.muted}>
                            {t(problemTypeKey(row.problemType))}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="font-mono text-xs">
                          {canViewOrder ? (
                            <Link to={orderDetailPath(row.orderId)}>
                              {row.orderNumber || row.orderId}
                            </Link>
                          ) : (
                            row.orderNumber || row.orderId
                          )}
                        </div>
                        <div className="text-xs">{row.customerName || '—'}</div>
                        <div className={styles.muted}>
                          {row.salespersonName || '—'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-xs tabular-nums">
                        {row.discoveredDate}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <ProblemStatusTag status={row.status} />
                          <FinanceConfirmStatusTag
                            status={row.financeConfirmStatus}
                          />
                        </div>
                      </td>
                      <td className="quote-right tabular-nums">
                        {row.originalLossAmount != null ? (
                          <>
                            <strong>
                              {money(row.originalLossAmount, currency)}
                            </strong>
                            <div className={styles.muted}>
                              {currency} · {t('sourceTraceTag')}
                            </div>
                          </>
                        ) : (
                          <span className={styles.muted}>
                            {currency} · {t('notRecorded')}
                          </span>
                        )}
                      </td>
                      <td className="quote-right tabular-nums">
                        {row.confirmedLossAmount != null ? (
                          <>
                            <strong>{cny(row.confirmedLossAmount)}</strong>
                            <div className={styles.muted}>
                              {t('newLossInline', {
                                amount: cny(row.confirmedNewLossAmount ?? 0),
                              })}
                            </div>
                          </>
                        ) : (
                          <span className={styles.muted}>
                            {t('unconfirmedLossInline')}
                          </span>
                        )}
                      </td>
                      <td className="quote-right tabular-nums">
                        <div className="flex flex-col items-end gap-0.5">
                          <CompensationProgressTag
                            progress={row.compensationProgress}
                            financeConfirmStatus={row.financeConfirmStatus}
                          />
                          {hasComp && (
                            <>
                              <strong>
                                {cny(row.confirmedCompensationAmount)}
                              </strong>
                              <span className={styles.muted}>
                                {t('compPaidUnpaidInline', {
                                  paid: cny(row.paidCompensationAmount ?? 0),
                                  remaining: cny(
                                    row.remainingCompensationAmount ?? 0,
                                  ),
                                })}
                              </span>
                            </>
                          )}
                          {row.hasUnknownTransaction && (
                            <span className="text-xs text-[var(--ant-color-error)]">
                              {t('compUnknownInline')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <DeductionStatusTag status={row.deductionStatus} />
                        {row.deductionStatus === 'PENDING' &&
                          row.confirmedDeductionAmount != null && (
                            <div className={`${styles.muted} tabular-nums`}>
                              {t('deductionAmountInline', {
                                amount: cny(row.confirmedDeductionAmount),
                              })}
                            </div>
                          )}
                      </td>
                      <td>
                        <ActionCell actions={buildRowActions(row)} />
                      </td>
                    </tr>
                  );
                })}
              </GridTable>
              <footer className={styles.listPager}>
                <span className={styles.muted}>
                  {t('recordCount', { count: listQuery.data.total })}
                </span>
                <Paginator
                  page={applied.page}
                  total={listQuery.data.total}
                  onChange={(nextPage) =>
                    setApplied({ ...applied, page: nextPage })
                  }
                />
              </footer>
            </>
          ) : (
            <div className="p-8">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t(hasFilters ? 'emptyFiltered' : 'empty')}
              >
                {hasFilters ? (
                  <Button onClick={handleReset}>{t('resetFilters')}</Button>
                ) : canCreate ? (
                  <Button
                    type="primary"
                    onClick={() => history.push(problemCreatePath)}
                  >
                    {t('newProblem')}
                  </Button>
                ) : null}
              </Empty>
            </div>
          )}
        </section>
      </div>

      {/* 列表快捷弹窗 */}
      {intent?.type === 'confirm' && intentProblem && (
        <FinanceConfirmModal
          problem={intentProblem}
          mode="confirm"
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
          onReload={() => void intentDetailQuery.refetch()}
        />
      )}
      {intent?.type === 'reconfirm' && intentProblem && (
        <ReconfirmModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
          onReload={() => void intentDetailQuery.refetch()}
        />
      )}
      {intent?.type === 'arrange' && intentProblem && (
        <ArrangeCompensationModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
          onExecutePayment={(payId) => {
            setIntent(undefined);
            setExecPaymentId(payId);
          }}
        />
      )}
      {intent?.type === 'close' && intentProblem && (
        <CloseProblemModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
        />
      )}
      {intent?.type === 'void' && intentProblem && (
        <VoidProblemModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
        />
      )}
      {execPaymentId && (
        <ExecutePaymentModal
          paymentId={execPaymentId}
          onCancel={() => setExecPaymentId(undefined)}
          onSaved={() => {
            setExecPaymentId(undefined);
            refreshFinance(['account', 'ledger', 'purchase', 'problem']);
          }}
        />
      )}
    </WorkspacePage>
  );
}
