import { useQuery } from '@tanstack/react-query';
import { useIntl } from '@umijs/max';
import { Alert, Button, Modal, Spin, Tag } from 'antd';
import type { ReactNode } from 'react';
import { dateText, GridTable, money } from '@/pages/sales-manager/shared/ui';
import {
  getAgentCommissionDetail,
  getSalesCommissionDetail,
} from '@/services/finance/commissions';
import { businessMonthText, cny, cny6, useFinanceText } from '../shared';
import CommissionPayoutStatusTag from './PayoutStatusTag';

export default function CommissionDetailModal({
  kind,
  completionId,
  scopeKey = '',
  canOpenPayout = false,
  onOpenPayout,
  onClose,
}: {
  kind: 'sales' | 'agent';
  completionId: Finance.Id;
  scopeKey?: string;
  canOpenPayout?: boolean;
  onOpenPayout?: (id: Finance.Id) => void;
  onClose: () => void;
}) {
  const f = useFinanceText();
  const intl = useIntl();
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
  const payoutId =
    kind === 'sales'
      ? (data as Finance.SalesCommission | undefined)?.payrollId
      : (data as Finance.AgentCommission | undefined)?.payoutId;
  const payoutNumber =
    kind === 'sales'
      ? (data as Finance.SalesCommission | undefined)?.payrollNumber
      : (data as Finance.AgentCommission | undefined)?.payoutNumber;

  return (
    <Modal
      open
      width={900}
      title={f('commissionDetailTitle', {
        order: data?.orderNumber ?? '',
      })}
      onCancel={onClose}
      footer={<Button onClick={onClose}>{f('commissionClose')}</Button>}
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
        <div className="grid gap-4">
          <Alert showIcon type="info" title={f('commissionDetailSubtitle')} />
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Fact
              label={f('commissionOrder')}
              value={`${data.orderNumber} · ${data.customerName || '—'}`}
            />
            <Fact
              label={f('commissionSalesperson')}
              value={data.salespersonName || '—'}
            />
            <Fact
              label={f('commissionAgent')}
              value={
                noAgent
                  ? f('commissionNoAgent')
                  : data.agentName || data.agentId || '—'
              }
            />
            <Fact
              label={f('commissionCompletionTime')}
              value={data.completionTime ? dateText(data.completionTime) : '—'}
            />
            <Fact
              label={f('commissionCompletionMonth')}
              value={businessMonthText(data.completionMonth)}
            />
            <Fact
              label={f('commissionPayoutMonth')}
              value={businessMonthText(data.payoutMonth)}
            />
            <Fact
              label={f('commissionPostedTime')}
              value={data.postedAt ? dateText(data.postedAt) : '—'}
            />
            <Fact label={f('commissionPostingSource')} value={sourceText} />
            <Fact
              label={f('commissionVersion')}
              value={
                data.completionVersion == null
                  ? '—'
                  : `V${data.completionVersion}`
              }
            />
            <Fact
              label={f('commissionStatusLabel')}
              value={
                <Tag color="blue">
                  {data.commissionStatus === 'CONFIRMED'
                    ? f('commissionConfirmed')
                    : data.commissionStatus}
                </Tag>
              }
            />
            <Fact
              label={f('commissionPayoutStatus')}
              value={
                <CommissionPayoutStatusTag
                  status={data.payoutStatus}
                  kind={kind}
                />
              }
            />
            <Fact
              label={f(
                kind === 'sales'
                  ? 'commissionPayrollNumber'
                  : 'commissionPayoutNumber',
              )}
              value={
                payoutId != null && canOpenPayout && onOpenPayout ? (
                  <Button
                    type="link"
                    size="small"
                    className="!h-auto !p-0"
                    onClick={() => onOpenPayout(payoutId)}
                  >
                    {payoutNumber || String(payoutId)}
                  </Button>
                ) : (
                  payoutNumber || f('commissionNotIncluded')
                )
              }
            />
            <Fact
              label={f('commissionPaidAmount')}
              value={data.payoutStatus === 'PAID' ? cny(data.paidAmount) : '—'}
            />
          </dl>

          <section className="grid min-w-0 gap-3">
            <h3 className="font-semibold">{f('commissionBasisTitle')}</h3>
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Fact
                label={f('commissionOrderAmount')}
                value={
                  data.orderCurrency
                    ? money(data.orderAmount, data.orderCurrency)
                    : cny(data.orderAmount)
                }
              />
              <Fact
                label={f('commissionSettlement')}
                value={cny(data.settlementAmount)}
              />
              <Fact
                label={f('commissionPurchaseCost')}
                value={cny(data.purchaseCostAmount)}
              />
              <Fact
                label={f('commissionOtherCost')}
                value={cny(data.otherCostAmount)}
              />
              <Fact
                label={f('commissionTotalCost')}
                value={cny(data.totalCostAmount)}
              />
              <Fact
                label={f('commissionProfitBefore')}
                value={cny(data.profitAmount)}
              />
              <Fact
                label={f('commissionBaseLabel')}
                value={cny(data.commissionBase)}
              />
            </dl>
          </section>

          <section className="grid min-w-0 gap-3">
            <h3 className="font-semibold">{f('commissionRatesTitle')}</h3>
            <dl className="grid gap-4 sm:grid-cols-3">
              <Fact
                label={f('commissionRateSales')}
                value={rate(data.salespersonCommissionRate)}
              />
              <Fact
                label={f('commissionRateAgentSales')}
                value={rate(data.agentCommissionShareRate, !noAgent)}
              />
              <Fact
                label={f('commissionRateAgentProfit')}
                value={rate(data.agentProfitShareRate, !noAgent)}
              />
            </dl>
          </section>

          <section className="grid gap-3">
            <h3 className="font-semibold">{f('commissionCalcTitle')}</h3>
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Fact
                label={f('commissionGrossLabel')}
                value={cny6(data.grossCommission)}
              />
              <Fact
                label={f('commissionA1Label')}
                value={
                  noAgent
                    ? f('commissionNotApplicable')
                    : cny6(data.agentCommissionShare)
                }
              />
              <Fact
                label={f('commissionA2Label')}
                value={
                  noAgent
                    ? f('commissionNotApplicable')
                    : cny6(data.agentProfitShare)
                }
              />
              <Fact
                label={f('commissionSalesFinal')}
                value={cny(data.salespersonAmount)}
              />
              <Fact
                label={f('commissionAgentFinal')}
                value={
                  noAgent ? f('commissionNotApplicable') : cny(data.agentAmount)
                }
              />
              <Fact
                label={f('commissionFinalProfit')}
                value={cny(data.finalProfitAmount)}
              />
            </dl>
            <p className="text-sm opacity-70">
              {f('commissionSixPrecisionNote')}
            </p>
            {noAgent && (
              <Alert showIcon type="info" title={f('commissionNoAgentHint')} />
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
          </section>

          <section className="grid gap-3">
            <h3 className="font-semibold">{f('commissionCostsTitle')}</h3>
            {data.costs?.length ? (
              <GridTable
                minimum={720}
                alignRight={[1]}
                headers={[
                  f('costItemName'),
                  f('amount'),
                  f('source'),
                  f('occurredAt'),
                  f('remark'),
                ]}
              >
                {data.costs.map((cost) => (
                  <tr key={String(cost.id)}>
                    <td>{cost.costItemName}</td>
                    <td className="quote-right">{cny(cost.amount)}</td>
                    <td>
                      {f(
                        cost.source === 'PURCHASE'
                          ? 'sourcePurchase'
                          : 'sourceManual',
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {cost.occurredAt ? dateText(cost.occurredAt) : '—'}
                    </td>
                    <td className="whitespace-pre-wrap break-words">
                      {cost.remark || '—'}
                    </td>
                  </tr>
                ))}
              </GridTable>
            ) : (
              <p className="text-sm opacity-70">{f('commissionNoCosts')}</p>
            )}
          </section>
          <Alert showIcon type="info" title={f('commissionF4Notice')} />
        </div>
      )}
    </Modal>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] opacity-65">{label}</dt>
      <dd className="mt-1 break-words">{value}</dd>
    </div>
  );
}
