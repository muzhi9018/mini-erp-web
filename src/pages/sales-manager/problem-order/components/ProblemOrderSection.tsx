import { Alert, Button, Tag } from 'antd';
import { Panel } from '@/components/Panel';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import { OrderStatusTag } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { money } from '@/utils/money';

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
  currencyChangedNotice = false,
  locked,
  embedded = false,
  onPick,
}: {
  orderCtx?: ProblemOrderContext;
  orderChangedNotice: boolean;
  currencyChangedNotice?: boolean;
  locked: boolean;
  embedded?: boolean;
  onPick: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const actionNode = !locked ? (
    <Button type={orderCtx ? 'default' : 'primary'} onClick={onPick}>
      {orderCtx
        ? t('problem.pickerChangeOrderBtn', '更换关联原订单')
        : t('problem.pickerSelectOrderBtn', '选择关联原订单')}
    </Button>
  ) : (
    <Tag color="blue">
      {t(
        'problem.pickerLockedHint',
        '首次财务确认后关联原订单已锁定，不可更换。',
      )}
    </Tag>
  );
  const body = (
    <div className={embedded ? 'grid gap-3' : 'mt-3 grid gap-3'}>
      {embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--ant-color-text-secondary)]">
            {t('problem.fieldOrder', '关联原订单')} *
          </span>
          {actionNode}
        </div>
      )}
      {orderChangedNotice && (
        <Alert
          showIcon
          type="warning"
          title={
            currencyChangedNotice
              ? `${t('problem.pickerOrderChangedNotice', '已更换关联原订单，原有按原订单引用的已计损来源与扣成依赖已自动重置，请核对后提交。')} ${t('problem.orderCurrencyChangedNotice', '原订单币种已变化，原币损失金额已清空，请按新币种重新核对填写。')}`
              : t(
                  'problem.pickerOrderChangedNotice',
                  '已更换关联原订单，原有按原订单引用的已计损来源与扣成依赖已自动重置，请核对后提交。',
                )
          }
        />
      )}
      {orderCtx ? (
        <dl className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldOrder', '关联原订单')}
            </dt>
            <dd className="m-0 flex items-center gap-2 font-mono font-semibold">
              {orderCtx.orderNumber}
              {orderCtx.status && <OrderStatusTag status={orderCtx.status} />}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldCustomer', '客户名称')}
            </dt>
            <dd className="m-0 font-medium">{orderCtx.customerName || '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldSalesperson', '归属销售员')}
            </dt>
            <dd className="m-0 font-medium">
              {orderCtx.salespersonName || '—'}
              {orderCtx.agentName ? ` · ${orderCtx.agentName}` : ''}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldOrderAmount', '原订单应收')}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {money(orderCtx.receivableAmount, orderCtx.currency)} (
              {orderCtx.currency})
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t(
                'problem.fieldOrderOriginalProfit',
                '原订单公司最终利润（CNY）',
              )}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {orderCtx.orderPosted && orderCtx.finalProfitAmount != null
                ? cny(orderCtx.finalProfitAmount)
                : t('problem.pendingPostingCalc', '待入账后计算')}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t(
                'problem.fieldOrderCumulativeNewLoss',
                '累计有效新增人民币损失（CNY）',
              )}
            </dt>
            <dd className="m-0 tabular-nums">
              {cny(orderCtx.effectiveNewLossAmount)}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t(
                'problem.fieldOrderAdjustedResult',
                '问题处理后经营结果（CNY）',
              )}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {orderCtx.orderPosted && orderCtx.adjustedOperatingResult != null
                ? cny(orderCtx.adjustedOperatingResult)
                : t('problem.pendingPostingCalc', '待入账后计算')}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t(
                'problem.fieldCommissionDeductible',
                '原订单剩余可扣销售提成（CNY）',
              )}
            </dt>
            <dd className="m-0 tabular-nums">
              {orderCtx.salesCommissionDeductible
                ? cny(orderCtx.salesCommissionAvailable)
                : t(
                    'problem.fieldDeductionUnavailable',
                    '原订单未入账或无剩余正数销售提成，当前无有效可扣依据',
                  )}
            </dd>
          </div>
        </dl>
      ) : (
        <Alert
          showIcon
          type="warning"
          title={t('problem.valOrderRequired', '请选择关联原销售订单')}
        />
      )}
    </div>
  );
  if (embedded) return body;
  return (
    <Panel
      title={t('problem.sectionOrder', '一、关联原订单')}
      action={actionNode}
    >
      {body}
    </Panel>
  );
}
