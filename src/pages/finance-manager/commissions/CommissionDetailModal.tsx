import { useQuery } from '@tanstack/react-query';
import { useIntl } from '@umijs/max';
import { Alert, Button, Descriptions, Modal, Spin, Tag } from 'antd';
import { GridTable } from '@/components/GridTable';
import {
  getAgentCommissionDetail,
  getSalesCommissionDetail,
} from '@/services/finance/commissions';
import { dateText } from '@/utils/date';
import { money } from '@/utils/money';
import { businessMonthText, cny, cny6, useFinanceText } from '../shared';
import CommissionPayoutStatusTag from './PayoutStatusTag';

const descriptionProps = {
  layout: 'vertical',
  colon: false,
  size: 'small',
  styles: { content: { overflowWrap: 'anywhere' } },
} as const;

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
          <Descriptions
            {...descriptionProps}
            column={{ xs: 1, sm: 2, xl: 3 }}
            items={[
              {
                label: f('commissionOrder'),
                children: `${data.orderNumber} · ${data.customerName || '—'}`,
              },
              {
                label: f('commissionSalesperson'),
                children: data.salespersonName || '—',
              },
              {
                label: f('commissionAgent'),
                children: noAgent
                  ? f('commissionNoAgent')
                  : data.agentName || data.agentId || '—',
              },
              {
                label: f('commissionCompletionTime'),
                children: data.completionTime
                  ? dateText(data.completionTime)
                  : '—',
              },
              {
                label: f('commissionCompletionMonth'),
                children: businessMonthText(data.completionMonth),
              },
              {
                label: f('commissionPayoutMonth'),
                children: businessMonthText(data.payoutMonth),
              },
              {
                label: f('commissionPostedTime'),
                children: data.postedAt ? dateText(data.postedAt) : '—',
              },
              {
                label: f('commissionPostingSource'),
                children: sourceText,
              },
              {
                label: f('commissionVersion'),
                children:
                  data.completionVersion == null
                    ? '—'
                    : `V${data.completionVersion}`,
              },
              {
                label: f('commissionStatusLabel'),
                children: (
                  <Tag color="blue">
                    {data.commissionStatus === 'CONFIRMED'
                      ? f('commissionConfirmed')
                      : data.commissionStatus}
                  </Tag>
                ),
              },
              {
                label: f('commissionPayoutStatus'),
                children: (
                  <CommissionPayoutStatusTag
                    status={data.payoutStatus}
                    kind={kind}
                  />
                ),
              },
              {
                label: f(
                  kind === 'sales'
                    ? 'commissionPayrollNumber'
                    : 'commissionPayoutNumber',
                ),
                children:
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
                  ),
              },
              {
                label: f('commissionPaidAmount'),
                children:
                  data.payoutStatus === 'PAID' ? cny(data.paidAmount) : '—',
              },
            ]}
          />

          <section className="grid min-w-0 gap-3">
            <h3 className="font-semibold">{f('commissionBasisTitle')}</h3>
            <Descriptions
              {...descriptionProps}
              column={{ xs: 1, sm: 2, xl: 3 }}
              items={[
                {
                  label: f('commissionOrderAmount'),
                  children: data.orderCurrency
                    ? money(data.orderAmount, data.orderCurrency)
                    : cny(data.orderAmount),
                },
                {
                  label: f('commissionSettlement'),
                  children: cny(data.settlementAmount),
                },
                {
                  label: f('commissionPurchaseCost'),
                  children: cny(data.purchaseCostAmount),
                },
                {
                  label: f('commissionOtherCost'),
                  children: cny(data.otherCostAmount),
                },
                {
                  label: f('commissionTotalCost'),
                  children: cny(data.totalCostAmount),
                },
                {
                  label: f('commissionProfitBefore'),
                  children: cny(data.profitAmount),
                },
                {
                  label: f('commissionBaseLabel'),
                  children: cny(data.commissionBase),
                },
              ]}
            />
          </section>

          <section className="grid min-w-0 gap-3">
            <h3 className="font-semibold">{f('commissionRatesTitle')}</h3>
            <Descriptions
              {...descriptionProps}
              column={{ xs: 1, sm: 3 }}
              items={[
                {
                  label: f('commissionRateSales'),
                  children: rate(data.salespersonCommissionRate),
                },
                {
                  label: f('commissionRateAgentSales'),
                  children: rate(data.agentCommissionShareRate, !noAgent),
                },
                {
                  label: f('commissionRateAgentProfit'),
                  children: rate(data.agentProfitShareRate, !noAgent),
                },
              ]}
            />
          </section>

          <section className="grid gap-3">
            <h3 className="font-semibold">{f('commissionCalcTitle')}</h3>
            <Descriptions
              {...descriptionProps}
              column={{ xs: 1, sm: 2, xl: 3 }}
              items={[
                {
                  label: f('commissionGrossLabel'),
                  children: cny6(data.grossCommission),
                },
                {
                  label: f('commissionA1Label'),
                  children: noAgent
                    ? f('commissionNotApplicable')
                    : cny6(data.agentCommissionShare),
                },
                {
                  label: f('commissionA2Label'),
                  children: noAgent
                    ? f('commissionNotApplicable')
                    : cny6(data.agentProfitShare),
                },
                {
                  label: f('commissionSalesFinal'),
                  children: cny(data.salespersonAmount),
                },
                {
                  label: f('commissionAgentFinal'),
                  children: noAgent
                    ? f('commissionNotApplicable')
                    : cny(data.agentAmount),
                },
                {
                  label: f('commissionFinalProfit'),
                  children: cny(data.finalProfitAmount),
                },
              ]}
            />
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
