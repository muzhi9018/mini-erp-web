import { Descriptions } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import { dateText } from '@/utils/date';
import { money } from '@/utils/money';
import { useStyles } from '../../shared/style';
import { invoiceKey, OrderStatusTag, paymentMethodKey } from '../shared';

export function SalesOrderBasicInfo({ order }: { order: Sales.Order }) {
  const t = useI18n();
  const { styles } = useStyles();
  const items = [
    {
      label: t('order.salesperson', '所属销售员'),
      children: `${order.salespersonName}${order.salespersonId ? ` · ${order.salespersonId}` : ''}`,
    },
    {
      label: t('order.agentFrozen', '下单时代理（冻结）'),
      children: order.agentName || t('order.noAgent', '无代理'),
    },
    ...(order.salespersonCommissionRate != null
      ? [
          {
            label: t('order.commissionRate', '销售提成比例'),
            children: `${order.salespersonCommissionRate}%`,
          },
        ]
      : []),
    ...(order.agentId &&
    order.agentCommissionShareRate != null &&
    order.agentProfitShareRate != null
      ? [
          {
            label: t('order.agentRates', '代理提成分配 / 利润分配'),
            children: `${order.agentCommissionShareRate}% / ${order.agentProfitShareRate}%`,
          },
        ]
      : []),
    {
      label: t('order.creator', '实际创建账号'),
      children: order.creatorName || '—',
    },
    {
      label: t('order.createdAt', '创建时间'),
      children: dateText(order.gmtCreate),
    },
    {
      label: t('order.sourceQuote', '来源报价'),
      children: order.quotationNumber || t('order.sourceDirect', '直接创建'),
    },
    {
      label: t('order.paymentMethodLabel', '付款方式'),
      children: t(
        `order.${paymentMethodKey(order.paymentMethod)}`,
        (orderZh as Record<string, string>)[
          paymentMethodKey(order.paymentMethod)
        ],
      ),
    },
    {
      label: t('order.invoiceType', '开票选择'),
      children: t(
        `order.${invoiceKey(order.invoiceType)}`,
        (orderZh as Record<string, string>)[invoiceKey(order.invoiceType)],
      ),
    },
    {
      label: t('order.tax', '税金'),
      children: money(order.taxAmount, order.currency),
    },
    {
      label: t('order.state', '订单状态'),
      children: <OrderStatusTag status={order.status} />,
    },
    {
      label: t('order.editBoundaryLabel', '成交与修改边界'),
      children: t(
        'order.editBoundaryValue',
        '商品及成交字段锁定 · 备注可按权限维护',
      ),
    },
  ];
  return (
    <section className={`${styles.panel} ${styles.padded}`}>
      <h2>{t('order.orderInfo', '订单信息')}</h2>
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
