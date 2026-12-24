import { useQuery } from '@tanstack/react-query';
import { useIntl } from '@umijs/max';
import { Alert, Button, Modal, Spin, Tag } from 'antd';
import type { ReactNode } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  getAgentCommissionDetail,
  getSalesCommissionDetail,
} from '@/services/finance/commissions';
import { dateText } from '@/utils/date';
import { centsText, cny, cny6, toCents } from '../shared';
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
  const intl = useIntl();
  const t = useI18n();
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
    if (!applicable) return t('finance.commissionNotApplicable', '不适用');
    return value == null ? '—' : `${value}%`;
  };
  const sourceText =
    data?.postingSource === 'AUTO'
      ? t('finance.commissionSourceAuto', '自动入账')
      : data?.postingSource === 'MANUAL'
        ? t('finance.commissionSourceManual', '手动入账')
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
      ? t('finance.commissionPaidHintPaid', '实际发放流水净额')
      : data?.payoutStatus === 'PAID'
        ? paidRaw != null
          ? t('finance.commissionPaidHintPaid', '实际发放流水净额')
          : t('finance.commissionPaidUnknown', '已发放记录金额未返回')
        : t('finance.commissionPaidNone', '尚未实际发放');
  const remainingHint =
    amountCents != null && amountCents === 0n
      ? t('finance.commissionRemainingZero', '无需发放')
      : kind === 'sales'
        ? t('finance.commissionRemainingHintSales', '随次月 15 日工资整单发放')
        : t(
            'finance.commissionRemainingHintAgent',
            '代理佣金次月 15 日独立月结',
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
          name: t('finance.commissionStepProfit', '提成前利润'),
          expr:
            profit <= 0
              ? t(
                  'finance.commissionStepProfitNonPositiveExpr',
                  '服务商人民币结算金额 − 全部成本（利润 ≤ 0，不计提）',
                )
              : t(
                  'finance.commissionStepProfitPositiveExpr',
                  '服务商人民币结算金额 − 全部成本 · 计提基数',
                ),
          value: cny(data.profitAmount),
          sub: false,
        },
        {
          key: 'gross',
          name: t('finance.commissionStepGross', '原销售提成 S'),
          expr: t(
            'finance.commissionStepGrossExpr',
            '提成前利润 × 销售比例 {rate}%（保留六位中间值）',
            {
              rate: String(data.salespersonCommissionRate ?? '—'),
            },
          ),
          value: cny6(data.grossCommission),
          sub: false,
        },
        {
          key: 'a1',
          name: t('finance.commissionStepA1', '代理转分 A1'),
          expr: noAgent
            ? t('finance.commissionStepNoAgentExpr', '无代理 · 不适用')
            : t(
                'finance.commissionStepA1Expr',
                '原销售提成 S × 代理销售分配 {rate}%（销售内部转分 · 六位）',
                {
                  rate: String(data.agentCommissionShareRate ?? '—'),
                },
              ),
          value: cny6(data.agentCommissionShare),
          negate: !noAgent,
          sub: true,
        },
        {
          key: 'a2',
          name: t('finance.commissionStepA2', '公司承担 A2'),
          expr: noAgent
            ? t('finance.commissionStepNoAgentExpr', '无代理 · 不适用')
            : t(
                'finance.commissionStepA2Expr',
                '提成前利润 × 代理公司分配 {rate}%（公司额外承担 · 六位）',
                {
                  rate: String(data.agentProfitShareRate ?? '—'),
                },
              ),
          value: cny6(data.agentProfitShare),
          sub: true,
        },
      ]
    : [];

  return (
    <Modal
      open
      width={920}
      title={
        kind === 'sales'
          ? t('finance.commissionDetailTitleSales', '销售提成计算 · {order}', {
              order: data?.orderNumber ?? '',
            })
          : t('finance.commissionDetailTitleAgent', '代理佣金计算 · {order}', {
              order: data?.orderNumber ?? '',
            })
      }
      onCancel={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>
            {t('finance.commissionClose', '关闭')}
          </Button>
          {canOpenOrder && onOpenOrder && data?.orderId != null ? (
            <Button onClick={() => onOpenOrder(data.orderId)}>
              {t('finance.commissionViewCompletionRecord', '查看订单完结记录')}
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
            {t('finance.commissionDetailLoading', '正在加载计算依据…')}
          </span>
        </div>
      ) : query.error || !data ? (
        <Alert
          showIcon
          type="error"
          title={t('finance.commissionLoadFailed', '加载失败，请重试。')}
          action={
            <Button size="small" onClick={() => void query.refetch()}>
              {t('finance.commissionRetry', '重试')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3.5">
          <section
            aria-label={t('finance.commissionSummaryLabel', '提成结果摘要')}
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
                    ? t('finance.commissionSalesperson', '销售员工')
                    : t('finance.commissionAgent', '代理')}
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
                    {t('finance.commissionDetailCompletionLabel', '完结月份')}
                  </span>
                  <strong>{data.completionMonth || '—'}</strong>
                </span>
                <span className="inline-flex items-baseline gap-1 rounded-md border border-solid border-[var(--ant-color-border-secondary)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {t('finance.commissionDetailBookedLabel', '实际入账')}
                  </span>
                  <strong>
                    {postedDay} · {sourceText}
                  </strong>
                </span>
                <span className="inline-flex items-baseline gap-1 rounded-md border border-solid border-[var(--ant-color-border-secondary)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {t('finance.commissionDetailPlanLabel', '计划发放日')}
                  </span>
                  <strong>{planDate}</strong>
                </span>
                {payoutId != null ? (
                  <span className="inline-flex items-baseline gap-1 rounded-md border border-solid border-[var(--ant-color-border-secondary)] px-2 py-0.5">
                    <span className="text-[var(--ant-color-text-secondary)]">
                      {kind === 'sales'
                        ? t(
                            'finance.commissionDetailRelatedLabel',
                            '关联工资单',
                          )
                        : t(
                            'finance.commissionDetailRelatedAgentLabel',
                            '佣金结算单',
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
                  {kind === 'sales'
                    ? t('finance.commissionSalesAmount', '销售提成金额')
                    : t('finance.commissionDetailAgentAmount', '代理佣金金额')}
                </span>
                <strong className="text-lg leading-tight tabular-nums">
                  {cny(amount)}
                </strong>
                <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                  {t('finance.commissionStatTotalHint', '按原订单比例快照计提')}
                </small>
              </div>
              <div className="grid min-w-0 gap-0.5 rounded-[9px] border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
                <span className="text-xs text-[var(--ant-color-text-secondary)]">
                  {kind === 'sales'
                    ? t('finance.commissionStatPaidSales', '已随工资发放')
                    : t('finance.commissionPaidAgentNet', '已发佣金净额')}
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
                  {kind === 'sales'
                    ? t('finance.commissionStatPendingSales', '待随工资发放')
                    : t('finance.commissionStatPendingAgent', '待发佣金')}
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
            aria-label={t(
              'finance.commissionFormulaTitle',
              '计算推导与比例快照',
            )}
            className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="m-0 text-[15px] font-semibold">
                  {t('finance.commissionFormulaTitle', '计算推导与比例快照')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                  {t(
                    'finance.commissionFormulaSubtitle',
                    '订单 {order} · 完结版本 V{version}',
                    {
                      order: data.orderNumber,
                      version: String(data.completionVersion ?? '—'),
                    },
                  )}
                </p>
              </div>
              <Tag>
                {t('finance.commissionFormulaTag', '中间六位 · 最终两位')}
              </Tag>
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
                    {t(
                      'finance.commissionOutcomeSales',
                      '销售应得 round2(S − A1)',
                    )}
                  </span>
                  <strong className="text-lg font-semibold tabular-nums">
                    {cny(data.salespersonAmount)}
                  </strong>
                  <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                    {noAgent
                      ? t(
                          'finance.commissionOutcomeSalesHintNoAgent',
                          '销售比例 {rate}%',
                          {
                            rate: String(data.salespersonCommissionRate ?? '—'),
                          },
                        )
                      : t(
                          'finance.commissionOutcomeSalesHintAgent',
                          '销售比例 {rate}% · 扣除转分 A1',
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
                    {t(
                      'finance.commissionOutcomeAgent',
                      '代理应得 round2(A1 + A2)',
                    )}
                  </span>
                  <strong className="text-lg font-semibold tabular-nums">
                    {cny(data.agentAmount)}
                  </strong>
                  <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                    {noAgent
                      ? t(
                          'finance.commissionOutcomeAgentHintNoAgent',
                          '无代理',
                          {
                            sales: String(data.agentCommissionShareRate ?? '—'),
                            company: String(data.agentProfitShareRate ?? '—'),
                          },
                        )
                      : t(
                          'finance.commissionOutcomeAgentHintAgent',
                          '销售分配 {sales}% / 公司分配 {company}%',
                          {
                            sales: String(data.agentCommissionShareRate ?? '—'),
                            company: String(data.agentProfitShareRate ?? '—'),
                          },
                        )}
                  </small>
                </div>
                <div className="grid gap-0.5 rounded-[10px] border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-3">
                  <span className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('finance.commissionOutcomeProfit', '公司最终利润')}
                  </span>
                  <strong className="text-lg font-semibold tabular-nums">
                    {cny(data.finalProfitAmount)}
                  </strong>
                  <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                    {t(
                      'finance.commissionOutcomeProfitHint',
                      '提成前利润 − 销售应得 − 代理应得',
                    )}
                  </small>
                </div>
              </div>
              <p className="text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'finance.commissionSixPrecisionNote',
                  'S、A1、A2 按六位中间值展示；最终金额按两位展示，不使用展示值重新计算。',
                )}
              </p>
              {noAgent && (
                <Alert
                  showIcon
                  type="info"
                  title={t(
                    'finance.commissionNoAgentHint',
                    '本单无冻结有效代理，A1、A2 和代理佣金均为 0，销售取得全部 S。',
                  )}
                />
              )}
              {profit <= 0 && (
                <Alert
                  showIcon
                  type="warning"
                  title={t(
                    'finance.commissionNonPositiveHint',
                    '提成前利润 P ≤ 0，销售提成与代理佣金均为 0，不逆向扣减；利润保留实际值。',
                  )}
                />
              )}
              {profit > 0 && finalProfit < 0 && (
                <Alert
                  showIcon
                  type="warning"
                  title={t(
                    'finance.commissionPositiveNegativeFinalHint',
                    '合法比例组合可能导致公司最终利润为负，但人员应得按冻结比例计算，不作截断。',
                  )}
                />
              )}
              {profit > 0 &&
                Number(data.grossCommission ?? 0) === 0 &&
                Number(data.agentAmount ?? 0) === 0 && (
                  <Alert
                    showIcon
                    type="info"
                    title={t(
                      'finance.commissionZeroHint',
                      '金额为零仍保留正式计提记录。',
                    )}
                  />
                )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]">
            <header className="border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
              <h3 className="m-0 text-[15px] font-semibold">
                {t('finance.commissionBasisTitle', '结算与成本依据')}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'finance.commissionBasisSubtitle',
                  '结算、成本与提成基数（按订单完结快照展示）',
                )}
              </p>
            </header>
            <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-4 px-5 py-4 md:grid-cols-3">
              <Fact label={t('finance.commissionOrderAmount', '订单金额')}>
                {data.orderCurrency
                  ? `${data.orderAmount ?? '—'} ${data.orderCurrency}`
                  : cny(data.orderAmount)}
              </Fact>
              <Fact label={t('finance.commissionSettlement', '服务商结算金额')}>
                {cny(data.settlementAmount)}
              </Fact>
              <Fact label={t('finance.commissionPurchaseCost', '采购成本')}>
                {cny(data.purchaseCostAmount)}
              </Fact>
              <Fact label={t('finance.commissionOtherCost', '其他成本')}>
                {cny(data.otherCostAmount)}
              </Fact>
              <Fact label={t('finance.commissionTotalCost', '总成本')}>
                {cny(data.totalCostAmount)}
              </Fact>
              <Fact label={t('finance.commissionProfitBefore', '提成前利润 P')}>
                {cny(data.profitAmount)}
              </Fact>
              <Fact
                label={t(
                  'finance.commissionBaseLabel',
                  '提成基数 B = max(P, 0)',
                )}
              >
                {cny(data.commissionBase)}
              </Fact>
              <Fact label={t('finance.commissionRateSales', '销售员提成比例')}>
                {rate(data.salespersonCommissionRate)}
              </Fact>
              <Fact
                label={t(
                  'finance.commissionRateAgentSales',
                  '代理销售分配比例',
                )}
              >
                {rate(data.agentCommissionShareRate, !noAgent)}
              </Fact>
              <Fact
                label={t(
                  'finance.commissionRateAgentProfit',
                  '代理公司分配比例',
                )}
              >
                {rate(data.agentProfitShareRate, !noAgent)}
              </Fact>
            </dl>
            {data.costs?.length ? (
              <div className="overflow-x-auto border-t border-solid border-[var(--ant-color-border-secondary)]">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="bg-[var(--ant-color-fill-alter)] text-xs text-[var(--ant-color-text-secondary)]">
                      <th className="px-[18px] py-2.5 font-medium">
                        {t('finance.costItemName', '成本项名称')}
                      </th>
                      <th className="px-[18px] py-2.5 text-right font-medium">
                        {t('finance.amount', '金额')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {t('finance.source', '来源')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {t('finance.occurredAt', '实际发生时间')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {t('finance.remark', '备注')}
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
                          {cost.source === 'PURCHASE'
                            ? t('finance.sourcePurchase', '系统采购成本')
                            : t('finance.sourceManual', '人工配置')}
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
                    {t('finance.commissionEntriesTitle', '原计提与历史记录')}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                    {t(
                      'finance.commissionEntriesSubtitle',
                      '保留原始计提与真实历史记录，不因问题单自动重算',
                    )}
                  </p>
                </div>
                <Tag>
                  {t('finance.commissionEntriesCount', '{count} 条', {
                    count: 1,
                  })}
                </Tag>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="text-xs text-[var(--ant-color-text-secondary)]">
                      <th className="px-[18px] py-2.5 font-medium">
                        {t('finance.commissionEntriesSource', '来源')}
                      </th>
                      <th className="px-[18px] py-2.5 font-medium">
                        {t('finance.commissionEntriesDesc', '说明')}
                      </th>
                      <th className="px-[18px] py-2.5 text-right font-medium">
                        {t('finance.commissionEntriesAmount', '金额')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-solid border-[var(--ant-color-border-secondary)]">
                      <td className="px-[18px] py-2.5">
                        {t('finance.commissionEntriesOriginal', '原始计提')}
                      </td>
                      <td className="px-[18px] py-2.5">
                        {t('finance.commissionEntriesConfirmed', '完结时确认')}
                      </td>
                      <td className="px-[18px] py-2.5 text-right tabular-nums">
                        {cny(amount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="m-0 px-[18px] pb-3 text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'finance.commissionEntriesHistoryGap',
                  '历史调整记录暂不可查看，仅展示本次确认的原始计提。',
                )}
              </p>
            </section>

            <section className="overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]">
              <header className="border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
                <h3 className="m-0 text-[15px] font-semibold">
                  {t('finance.commissionPayHistoryTitle', '实际发放记录')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                  {t(
                    'finance.commissionPayHistorySubtitle',
                    '实际支付与真实历史流水按本单提成部分只读留存',
                  )}
                </p>
              </header>
              <div className="grid gap-2 px-[18px] py-3.5">
                {data.payoutStatus === 'PAID' ? (
                  <Alert
                    showIcon
                    type={paidRaw != null ? 'success' : 'warning'}
                    title={
                      paidRaw != null
                        ? t(
                            'finance.commissionPayHistoryPaidHint',
                            '已发放金额：{amount}',
                            {
                              amount: cny(paidRaw),
                            },
                          )
                        : t(
                            'finance.commissionPaidUnknown',
                            '已发放记录金额未返回',
                          )
                    }
                  />
                ) : (
                  <div className="rounded-lg border border-dashed border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-3">
                    <strong className="block text-[13px] font-semibold">
                      {t(
                        'finance.commissionPayHistoryUnpaidTitle',
                        '尚未实际发放',
                      )}
                    </strong>
                    <span className="text-xs text-[var(--ant-color-text-secondary)]">
                      {t(
                        'finance.commissionPayHistoryUnpaidDesc',
                        '归集及复核不代表公司已经付款；实际支付后将在此展示发放流水与凭证。',
                      )}
                    </span>
                  </div>
                )}
                <p className="m-0 text-xs text-[var(--ant-color-text-secondary)]">
                  {t(
                    'finance.commissionPayHistoryGap',
                    '逐笔发放流水与凭证回执请通过关联工资单/佣金单回查。',
                  )}
                </p>
              </div>
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border border-[color-mix(in_srgb,var(--ant-color-warning)_36%,var(--ant-color-border-secondary))] bg-[var(--ant-color-bg-container)]">
            <header className="border-b border-solid border-[var(--ant-color-border-secondary)] px-5 py-3.5">
              <h3 className="m-0 text-[15px] font-semibold">
                {t(
                  'finance.commissionExceptionsTitle',
                  '关联问题单例外扣成（待处理）',
                )}
              </h3>
            </header>
            <p className="m-0 px-[18px] py-3.5 text-xs text-[var(--ant-color-text-secondary)]">
              {t(
                'finance.commissionExceptionsGap',
                '关联问题单例外扣成明细暂不可查看；默认公司损失不改写本页金额。',
              )}
            </p>
          </section>
        </div>
      )}
    </Modal>
  );
}
