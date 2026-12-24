import { Descriptions } from 'antd';
import { dateText } from '@/utils/date';
import { money } from '@/utils/money';
import { useStyles } from '../../shared/style';
import {
  invoiceKey,
  OrderStatusTag,
  paymentMethodKey,
  useOrderText,
} from '../shared';

export function SalesOrderBasicInfo({ order }: { order: Sales.Order }) {
  const t = useOrderText();
  const { styles } = useStyles();
  const items = [
    {
      label: t('salesperson'),
      children: `${order.salespersonName}${order.salespersonId ? ` · ${order.salespersonId}` : ''}`,
    },
    { label: t('agentFrozen'), children: order.agentName || t('noAgent') },
    ...(order.salespersonCommissionRate != null
      ? [
          {
            label: t('commissionRate'),
            children: `${order.salespersonCommissionRate}%`,
          },
        ]
      : []),
    ...(order.agentId &&
    order.agentCommissionShareRate != null &&
    order.agentProfitShareRate != null
      ? [
          {
            label: t('agentRates'),
            children: `${order.agentCommissionShareRate}% / ${order.agentProfitShareRate}%`,
          },
        ]
      : []),
    { label: t('creator'), children: order.creatorName || '—' },
    { label: t('createdAt'), children: dateText(order.gmtCreate) },
    {
      label: t('sourceQuote'),
      children: order.quotationNumber || t('sourceDirect'),
    },
    {
      label: t('paymentMethodLabel'),
      children: t(paymentMethodKey(order.paymentMethod)),
    },
    {
      label: t('invoiceType'),
      children: t(invoiceKey(order.invoiceType)),
    },
    { label: t('tax'), children: money(order.taxAmount, order.currency) },
    {
      label: t('state'),
      children: <OrderStatusTag status={order.status} />,
    },
    {
      label: t('editBoundaryLabel'),
      children: t('editBoundaryValue'),
    },
  ];
  return (
    <section className={`${styles.panel} ${styles.padded}`}>
      <h2>{t('orderInfo')}</h2>
      <Descriptions
        className="mt-4"
        layout="vertical"
        colon={false}
        size="small"
        column={{ xs: 1, sm: 2, xl: 4 }}
        styles={{ content: { overflowWrap: 'anywhere' } }}
        items={items}
      />
      {order.remark && <p className={`${styles.prose} mt-4`}>{order.remark}</p>}
    </section>
  );
}
