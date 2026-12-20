import { Alert, Button, Tag } from 'antd';
import { Panel } from '@/components/Panel';
import { cny } from '@/pages/finance-manager/shared';
import { OrderStatusTag } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { money } from '@/utils/money';
import { useProblemText } from '../shared';

export type ProblemOrderContext = {
  id: Sales.Id;
  orderNumber: string;
  customerName?: string | null;
  salespersonName?: string | null;
  agentName?: string | null;
  currency: Sales.Currency;
  status?: Sales.OrderStatus | null;
  receivableAmount?: number | null;
  orderPosted?: boolean | null;
  postingStatus?: Finance.PostingStatus | null;
  finalProfitAmount?: number | null;
  effectiveNewLossAmount?: number | null;
  adjustedOperatingResult?: number | null;
  salesCommissionAvailable?: number | null;
  salesCommissionDeductible?: boolean | null;
};

export function ProblemOrderSection({
  orderCtx,
  orderChangedNotice,
  locked,
  onPick,
}: {
  orderCtx?: ProblemOrderContext;
  orderChangedNotice: boolean;
  locked: boolean;
  onPick: () => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  return (
    <Panel
      title={t('sectionOrder')}
      action={
        !locked ? (
          <Button type={orderCtx ? 'default' : 'primary'} onClick={onPick}>
            {t(orderCtx ? 'pickerChangeOrderBtn' : 'pickerSelectOrderBtn')}
          </Button>
        ) : (
          <Tag color="blue">{t('pickerLockedHint')}</Tag>
        )
      }
    >
      <div className="mt-3 grid gap-3">
        {orderChangedNotice && (
          <Alert
            showIcon
            type="warning"
            title={t('pickerOrderChangedNotice')}
          />
        )}
        {orderCtx ? (
          <dl className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className={styles.muted}>{t('fieldOrder')}</dt>
              <dd className="m-0 flex items-center gap-2 font-mono font-semibold">
                {orderCtx.orderNumber}
                {orderCtx.status && <OrderStatusTag status={orderCtx.status} />}
              </dd>
            </div>
            <div>
              <dt className={styles.muted}>{t('fieldCustomer')}</dt>
              <dd className="m-0 font-medium">
                {orderCtx.customerName || '—'}
              </dd>
            </div>
            <div>
              <dt className={styles.muted}>{t('fieldSalesperson')}</dt>
              <dd className="m-0 font-medium">
                {orderCtx.salespersonName || '—'}
                {orderCtx.agentName ? ` · ${orderCtx.agentName}` : ''}
              </dd>
            </div>
            <div>
              <dt className={styles.muted}>{t('fieldOrderAmount')}</dt>
              <dd className="m-0 font-semibold tabular-nums">
                {money(orderCtx.receivableAmount, orderCtx.currency)} (
                {orderCtx.currency})
              </dd>
            </div>
            <div>
              <dt className={styles.muted}>{t('fieldOrderOriginalProfit')}</dt>
              <dd className="m-0 font-semibold tabular-nums">
                {orderCtx.orderPosted && orderCtx.finalProfitAmount != null
                  ? cny(orderCtx.finalProfitAmount)
                  : t('pendingPostingCalc')}
              </dd>
            </div>
            <div>
              <dt className={styles.muted}>
                {t('fieldOrderCumulativeNewLoss')}
              </dt>
              <dd className="m-0 tabular-nums">
                {cny(orderCtx.effectiveNewLossAmount ?? 0)}
              </dd>
            </div>
            <div>
              <dt className={styles.muted}>{t('fieldOrderAdjustedResult')}</dt>
              <dd className="m-0 font-semibold tabular-nums">
                {orderCtx.orderPosted &&
                orderCtx.adjustedOperatingResult != null
                  ? cny(orderCtx.adjustedOperatingResult)
                  : t('pendingPostingCalc')}
              </dd>
            </div>
            <div>
              <dt className={styles.muted}>{t('fieldCommissionDeductible')}</dt>
              <dd className="m-0 tabular-nums">
                {orderCtx.salesCommissionDeductible
                  ? cny(orderCtx.salesCommissionAvailable)
                  : t('fieldDeductionUnavailable')}
              </dd>
            </div>
          </dl>
        ) : (
          <Alert showIcon type="warning" title={t('valOrderRequired')} />
        )}
      </div>
    </Panel>
  );
}
