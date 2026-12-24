import { useQuery } from '@tanstack/react-query';
import { useIntl } from '@umijs/max';
import { Alert, Button, Modal, Spin, Tag } from 'antd';
import type { ReactNode } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  getAgentCommissionDetail,
  getSalesCommissionDetail,
} from '@/services/finance/commissions';
import { dateText } from '@/utils/date';
import { centsText, cny, cny6, toCents, useFinanceText } from '../shared';
import CommissionPayoutStatusTag from './PayoutStatusTag';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--ant-color-text-secondary)]">
        {label}
      </dt>
      <dd className="m-0 break-words">{children}</dd>
    </div>
  );
}

export default function CommissionDetailModal({
  kind,
  completionId,
  scopeKey = '',
  canOpenOrder = false,
  onOpenOrder,
  canOpenPayout = false,
  onOpenPayout,
  onClose,
}: {
  kind: 'sales' | 'agent';
  completionId: Finance.Id;
  scopeKey?: string;
  canOpenOrder?: boolean;
  onOpenOrder?: (orderId: Finance.Id) => void;
  canOpenPayout?: boolean;
  onOpenPayout?: (id: Finance.Id) => void;
  onClose: () => void;
}) {
  useRestoreFocus();
  const f = useFinanceText();
  const intl = useIntl();
  const { styles } = useStyles();
  const query = useQuery({
    queryKey: ['commission-detail', scopeKey, kind, completionId, intl.locale],
    queryFn: () =>
      kind === 'sales'
        ? getSalesCommissionDetail(completionId)
        : getAgentCommissionDetail(completionId),
    retry: false,
  });
  const data = query.data;
  const noAgent = Boolean(data && !data.agentId);
  const rate = (value?: number | null, applicable = true) => {
    if (!applicable) return f('commissionNotApplicable');
    return value == null ? '—' : `${value}%`;
  };
  const sourceText =
    data?.postingSource === 'AUTO'
      ? f('commissionSourceAuto')
      : data?.postingSource === 'MANUAL'
        ? f('commissionSourceManual')
        : '—';
  const profit = Number(data?.profitAmount ?? 0);
  const finalProfit = Number(data?.finalProfitAmount ?? 0);
  const amount = kind === 'sales' ? data?.salespersonAmount : data?.agentAmount;
  // 已发金额按实际发放流水净额展示；部分发放或未结清时不能写成 0。
  const paidRaw = data?.paidAmount ?? null;
  const paidKnown = paidRaw != null;
  const amountCents = toCents(amount);
  const paidCents = paidKnown ? toCents(paidRaw) : null;
  const remaining =
    amountCents != null && paidCents != null && amountCents - paidCents >= 0n
      ? centsText(amountCents - paidCents)
      : null;
  const payoutId =
    kind === 'sales'
      ? (data as Finance.SalesCommission | undefined)?.payrollId
      : (data as Finance.AgentCommission | undefined)?.payoutId;
  const payoutNumber =
    kind === 'sales'
      ? (data as Finance.SalesCommission | undefined)?.payrollNumber
      : (data as Finance.AgentCommission | undefined)?.payoutNumber;
  const postedDay = data?.postedAt ? dateText(data.postedAt).slice(0, 10) : '—';
  const planDate = data?.payoutMonth
    ? `${data.payoutMonth.slice(0, 7)}-15`
    : '—';
  const paidHint =
    paidRaw != null && paidRaw > 0
      ? f('commissionPaidHintPaid')
      : data?.payoutStatus === 'PAID'
        ? paidRaw != null
          ? f('commissionPaidHintPaid')
          : f('commissionPaidUnknown')
        : f('commissionPaidNone');
  const remainingHint =
    amountCents != null && amountCents === 0n
      ? f('commissionRemainingZero')
      : f(
          kind === 'sales'
            ? 'commissionRemainingHintSales'
            : 'commissionRemainingHintAgent',
        );
  const paidValue = !paidKnown || paidRaw == null ? '—' : cny(paidRaw);
  const remainingValue = remaining != null ? cny(remaining) : '—';

  const steps: {
    key: string;
    name: string;
    expr: string;
    value: string;
    sub: boolean;
    negate?: boolean;
  }[] = data
    ? [
        {
          key: 'profit',
          name: f('commissionStepProfit'),
          expr:
            profit <= 0
              ? f('commissionStepProfitNonPositiveExpr')
              : f('commissionStepProfitPositiveExpr'),
          value: cny(data.profitAmount),
          sub: false,
        },
        {
          key: 'gross',
          name: f('commissionStepGross'),
          expr: f('commissionStepGrossExpr', {
            rate: String(data.salespersonCommissionRate ?? '—'),
          }),
          value: cny6(data.grossCommission),
          sub: false,
        },
        {
          key: 'a1',
          name: f('commissionStepA1'),
          expr: noAgent
            ? f('commissionStepNoAgentExpr')
            : f('commissionStepA1Expr', {
                rate: String(data.agentCommissionShareRate ?? '—'),
              }),
          value: cny6(data.agentCommissionShare),
          negate: !noAgent,
          sub: true,
        },
        {
          key: 'a2',
          name: f('commissionStepA2'),
          expr: noAgent
            ? f('commissionStepNoAgentExpr')
            : f('commissionStepA2Expr', {
                rate: String(data.agentProfitShareRate ?? '—'),
              }),
          value: cny6(data.agentProfitShare),
          sub: true,
        },
      ]
    : [];

  return (
    <Modal
      open
      width={920}
      title={f(
        kind === 'sales'
          ? 'commissionDetailTitleSales'
          : 'commissionDetailTitleAgent',
        { order: data?.orderNumber ?? '' },
      )}
      onCancel={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>{f('commissionClose')}</Button>
          {canOpenOrder && onOpenOrder && data?.orderId != null ? (
            <Button onClick={() => onOpenOrder(data.orderId)}>
              {f('commissionViewCompletionRecord')}
            </Button>
          ) : null}
        </div>
      }
      style={{ maxWidth: 'calc(100vw - 34px)' }}
      styles={{ body: { padding: '18px 22px 22px' } }}
    >
      {query.isPending ? (
        <div className="grid justify-items-center py-10">
          <Spin />
          <span className="mt-2 text-sm opacity-70">
            {f('commissionDetailLoading')}
          </span>
        </div>
      ) : query.error || !data ? (
        <Alert
          showIcon
          type="error"
          title={f('commissionLoadFailed')}
          action={
            <Button size="small" onClick={() => void query.refetch()}>
              {f('commissionRetry')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3.5">
          <section
            aria-label={f('commissionSummaryLabel')}
            className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-[18px] py-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <strong className="text-sm font-semibold">
                  {(kind === 'sales' ? data.salespersonName : data.agentName) ||
                    '—'}
                </strong>
                <Tag color="blue">
                  {kind === 'sales'
                    ? f('commissionSalesperson')
                    : f('commissionAgent')}
                </Tag>
                {(kind === 'sales' ? data.salespersonId : data.agentId) ? (
                  <span className={styles.muted}>
                    {kind === 'sales' ? data.salespersonId : data.agentId}
                  </span>
                ) : null}
                <CommissionPayoutStatusTag
                  status={data.payoutStatus}
                  kind={kind}
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex items-baseline gap-1 rounded-md border border-solid border-[var(--ant-color-border-secondary)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {f('commissionDetailCompletionLabel')}
                  </span>
                  <strong>{data.completionMonth || '—'}</strong>
                </span>
                <span className="inline-flex items-baseline gap-1 rounded-md border border-solid border-[var(--ant-color-border-secondary)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {f('commissionDetailBookedLabel')}
                  </span>
                  <strong>
                    {postedDay} · {sourceText}
                  </strong>
                </span>
                <span className="inline-flex items-baseline gap-1 rounded-md border border-solid border-[var(--ant-color-border-secondary)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {f('commissionDetailPlanLabel')}
                  </span>
                  <strong>{planDate}</strong>
                </span>
                {payoutId != null ? (
                  <span className="inline-flex items-baseline gap-1 rounded-md border border-solid border-[var(--ant-color-border-secondary)] px-2 py-0.5">
                    <span className="text-[var(--ant-color-text-secondary)]">
                      {f(
                        kind === 'sales'
                          ? 'commissionDetailRelatedLabel'
                          : 'commissionDetailRelatedAgentLabel',
                      )}
                    </span>
                    {canOpenPayout && onOpenPayout ? (
                      <Button
                        type="link"
                        size="small"
                        className="!h-auto !p-0"
                        onClick={() => onOpenPayout(payoutId)}
                      >
                        {payoutNumber || String(payoutId)}
                      </Button>
                    ) : (
                      <strong>{payoutNumber || String(payoutId)}</strong>
                    )}
                  </span>
                ) : null}
              </div>
            </header>
            <div className="grid grid-cols-1 gap-3 px-[18px] py-4 sm:grid-cols-3">
              <div className="grid min-w-0 gap-0.5 rounded-[9px] border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
                <span className="text-xs text-[var(--ant-color-text-secondary)]">
                  {f(
                    kind === 'sales'
                      ? 'commissionSalesAmount'
                      : 'commissionDetailAgentAmount',
                  )}
                </span>
                <strong className="text-lg leading-tight tabular-nums">
                  {cny(amount)}
                </strong>
                <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                  {f('commissionStatTotalHint')}
                </small>
              </div>
              <div className="grid min-w-0 gap-0.5 rounded-[9px] border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
                <span className="text-xs text-[var(--ant-color-text-secondary)]">
                  {f(
                    kind === 'sales'
                      ? 'commissionStatPaidSales'
                      : 'commissionPaidAgentNet',
                  )}
                </span>
                <strong className="text-lg leading-tight tabular-nums">
                  {paidValue}
                </strong>
                <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                  {paidHint}
                </small>
              </div>
              <div className="grid min-w-0 gap-0.5 rounded-[9px] border border-solid border-[color-mix(in_srgb,var(--ant-color-primary)_30%,var(--ant-color-border-secondary))] bg-[var(--ant-color-primary-bg)] px-3 py-2.5">
                <span className="text-xs text-[var(--ant-color-text-secondary)]">
                  {f(
                    kind === 'sales'
                      ? 'commissionStatPendingSales'
                      : 'commissionStatPendingAgent',
                  )}
                </span>
                <strong className="text-lg leading-tight text-[var(--ant-color-primary-text)] tabular-nums">
                  {remainingValue}
                </strong>
                <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                  {remainingHint}
                </small>
              </div>
            </div>
          </section>

          <section
            aria-label={f('commissionFormulaTitle')}
            className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="m-0 text-[15px] font-semibold">
                  {f('commissionFormulaTitle')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                  {f('commissionFormulaSubtitle', {
                    order: data.orderNumber,
                    version: String(data.completionVersion ?? '—'),
                  })}
                </p>
              </div>
              <Tag>{f('commissionFormulaTag')}</Tag>
            </header>
            <div className="grid gap-4 px-5 py-4">
              <div className="overflow-hidden rounded-[10px] border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)]">
                {steps.map((step) => (
                  <div
                    key={step.key}
                    className="flex items-center justify-between gap-x-5 gap-y-2 border-b border-solid border-[var(--ant-color-border-secondary)] px-4 py-2.5 last:border-b-0"
                  >
                    <div className="grid min-w-0 gap-0.5">
                      <strong className="text-[13px] font-medium">
                        {step.name}
                      </strong>
                      <small className="text-xs text-[var(--ant-color-text-secondary)]">
                        {step.expr}
                      </small>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums">
                      {step.negate ? <span aria-hidden="true">− </span> : null}
                      <span>{step.value}</span>
                    </span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div
                  className={`grid gap-0.5 rounded-[10px] border border-solid p-3 ${
                    kind === 'sales'
                      ? 'border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)]'
                      : 'border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)]'
                  }`}
                >
                  <span className="text-xs text-[var(--ant-color-text-secondary)]">
                    {f('commissionOutcomeSales')}
                  </span>
                  <strong className="text-lg font-semibold tabular-nums">
                    {cny(data.salespersonAmount)}
                  </strong>
                  <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                    {f(
                      noAgent
                        ? 'commissionOutcomeSalesHintNoAgent'
                        : 'commissionOutcomeSalesHintAgent',
                      {
                        rate: String(data.salespersonCommissionRate ?? '—'),
                      },
                    )}
                  </small>
                </div>
                <div
                  className={`grid gap-0.5 rounded-[10px] border border-solid p-3 ${
                    kind === 'agent'
                      ? 'border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)]'
                      : 'border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)]'
                  }`}
                >
                  <span className="text-xs text-[var(--ant-color-text-secondary)]">
                    {f('commissionOutcomeAgent')}
                  </span>
                  <strong className="text-lg font-semibold tabular-nums">
                    {cny(data.agentAmount)}
                  </strong>
                  <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                    {f(
                      noAgent
                        ? 'commissionOutcomeAgentHintNoAgent'
                        : 'commissionOutcomeAgentHintAgent',
                      {
                        sales: String(data.agentCommissionShareRate ?? '—'),
                        company: String(data.agentProfitShareRate ?? '—'),
                      },
                    )}
                  </small>
                </div>
                <div className="grid gap-0.5 rounded-[10px] border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-3">
                  <span className="text-xs text-[var(--ant-color-text-secondary)]">
                    {f('commissionOutcomeProfit')}
                  </span>
                  <strong className="text-lg font-semibold tabular-nums">
                    {cny(data.finalProfitAmount)}
                  </strong>
                  <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                    {f('commissionOutcomeProfitHint')}
                  </small>
                </div>
              </div>
              <p className="text-xs text-[var(--ant-color-text-secondary)]">
                {f('commissionSixPrecisionNote')}
              </p>
              {noAgent && (
                <Alert
                  showIcon
                  type="info"
                  title={f('commissionNoAgentHint')}
                />
              )}
              {profit <= 0 && (
                <Alert
                  showIcon
                  type="warning"
                  title={f('commissionNonPositiveHint')}
                />
              )}
              {profit > 0 && finalProfit < 0 && (
                <Alert
                  showIcon
                  type="warning"
                  title={f('commissionPositiveNegativeFinalHint')}
                />
              )}
              {profit > 0 &&
                Number(data.grossCommission ?? 0) === 0 &&
                Number(data.agentAmount ?? 0) === 0 && (
                  <Alert showIcon type="info" title={f('commissionZeroHint')} />
                )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]">
            <header className="border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
              <h3 className="m-0 text-[15px] font-semibold">
                {f('commissionBasisTitle')}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                {f('commissionBasisSubtitle')}
              </p>
            </header>
            <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-4 px-5 py-4 md:grid-cols-3">
              <Fact label={f('commissionOrderAmount')}>
                {data.orderCurrency
                  ? `${data.orderAmount ?? '—'} ${data.orderCurrency}`
                  : cny(data.orderAmount)}
              </Fact>
              <Fact label={f('commissionSettlement')}>
                {cny(data.settlementAmount)}
              </Fact>
              <Fact label={f('commissionPurchaseCost')}>
                {cny(data.purchaseCostAmount)}
              </Fact>
              <Fact label={f('commissionOtherCost')}>
                {cny(data.otherCostAmount)}
              </Fact>
              <Fact label={f('commissionTotalCost')}>
                {cny(data.totalCostAmount)}
              </Fact>
              <Fact label={f('commissionProfitBefore')}>
                {cny(data.profitAmount)}
              </Fact>
              <Fact label={f('commissionBaseLabel')}>
                {cny(data.commissionBase)}
              </Fact>
              <Fact label={f('commissionRateSales')}>
                {rate(data.salespersonCommissionRate)}
              </Fact>
              <Fact label={f('commissionRateAgentSales')}>
                {rate(data.agentCommissionShareRate, !noAgent)}
              </Fact>
              <Fact label={f('commissionRateAgentProfit')}>
                {rate(data.agentProfitShareRate, !noAgent)}
              </Fact>
            </dl>
            {data.costs?.length ? (
              <div className="overflow-x-auto border-t border-solid border-[var(--ant-color-border-secondary)]">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="bg-[var(--ant-color-fill-alter)] text-xs text-[var(--ant-color-text-secondary)]">
                      <th className="px-[18px] py-2.5 font-medium">
                        {f('costItemName')}
                      </th>
                      <th className="px-[18px] py-2.5 text-right font-medium">
                        {f('amount')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {f('source')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {f('occurredAt')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {f('remark')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.costs.map((cost) => (
                      <tr
                        key={String(cost.id)}
                        className="border-t border-solid border-[var(--ant-color-border-secondary)]"
                      >
                        <td className="px-[18px] py-2.5">
                          {cost.costItemName}
                        </td>
                        <td className="px-[18px] py-2.5 text-right tabular-nums">
                          {cny(cost.amount)}
                        </td>
                        <td className="px-[18px] py-2.5">
                          {f(
                            cost.source === 'PURCHASE'
                              ? 'sourcePurchase'
                              : 'sourceManual',
                          )}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-2.5">
                          {cost.occurredAt ? dateText(cost.occurredAt) : '—'}
                        </td>
                        <td className="whitespace-pre-wrap break-words px-[18px] py-2.5">
                          {cost.remark || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>

          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            <section className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
                <div>
                  <h3 className="m-0 text-[15px] font-semibold">
                    {f('commissionEntriesTitle')}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                    {f('commissionEntriesSubtitle')}
                  </p>
                </div>
                <Tag>{f('commissionEntriesCount', { count: 1 })}</Tag>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="text-xs text-[var(--ant-color-text-secondary)]">
                      <th className="px-[18px] py-2.5 font-medium">
                        {f('commissionEntriesSource')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {f('commissionEntriesDesc')}
                      </th>
                      <th className="px-[18px] py-2.5 text-right font-medium">
                        {f('commissionEntriesAmount')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-solid border-[var(--ant-color-border-secondary)]">
                      <td className="px-[18px] py-2.5">
                        {f('commissionEntriesOriginal')}
                      </td>
                      <td className="px-[18px] py-2.5">
                        {f('commissionEntriesConfirmed')}
                      </td>
                      <td className="px-[18px] py-2.5 text-right tabular-nums">
                        {cny(amount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="m-0 px-[18px] pb-3 text-xs text-[var(--ant-color-text-secondary)]">
                {f('commissionEntriesHistoryGap')}
              </p>
            </section>

            <section className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]">
              <header className="border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
                <h3 className="m-0 text-[15px] font-semibold">
                  {f('commissionPayHistoryTitle')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                  {f('commissionPayHistorySubtitle')}
                </p>
              </header>
              <div className="grid gap-2 px-[18px] py-3.5">
                {data.payoutStatus === 'PAID' ? (
                  <Alert
                    showIcon
                    type={paidRaw != null ? 'success' : 'warning'}
                    title={
                      paidRaw != null
                        ? f('commissionPayHistoryPaidHint', {
                            amount: cny(paidRaw),
                          })
                        : f('commissionPaidUnknown')
                    }
                  />
                ) : (
                  <div className="rounded-lg border border-dashed border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-3">
                    <strong className="block text-[13px] font-semibold">
                      {f('commissionPayHistoryUnpaidTitle')}
                    </strong>
                    <span className="text-xs text-[var(--ant-color-text-secondary)]">
                      {f('commissionPayHistoryUnpaidDesc')}
                    </span>
                  </div>
                )}
                <p className="m-0 text-xs text-[var(--ant-color-text-secondary)]">
                  {f('commissionPayHistoryGap')}
                </p>
              </div>
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border border-[color-mix(in_srgb,var(--ant-color-warning)_36%,var(--ant-color-border-secondary))] bg-[var(--ant-color-bg-container)]">
            <header className="border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
              <h3 className="m-0 text-[15px] font-semibold">
                {f('commissionExceptionsTitle')}
              </h3>
            </header>
            <p className="m-0 px-[18px] py-3.5 text-xs text-[var(--ant-color-text-secondary)]">
              {f('commissionExceptionsGap')}
            </p>
          </section>
        </div>
      )}
    </Modal>
  );
}
