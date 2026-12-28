import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import { dateText } from '@/utils/date';
import { paymentMethodKey } from '../shared';
import { useOrderStyles } from '../style';
import { DetailPanel, formatOrderStatusText } from './DetailPanel';

type OrderWithSalespersonCode = Sales.Order & {
  salespersonCode?: string | null;
};

export function SalesOrderBasicInfo({ order }: { order: Sales.Order }) {
  const t = useI18n();
  const { styles } = useOrderStyles();
  const salespersonCode = (order as OrderWithSalespersonCode).salespersonCode;
  const salespersonText = salespersonCode
    ? `${order.salespersonName || '—'} · ${salespersonCode}`
    : order.salespersonName || '—';
  const sourceQuoteText = order.quotationNumber
    ? order.status === 'CANCELLED'
      ? `${order.quotationNumber}${t('order.quoteLockedSuffix', '（原报价保持锁定）')}`
      : order.quotationNumber
    : t('order.noneValue', '无');
  const statusText = formatOrderStatusText(order, t);

  const items: [string, string][] = [
    [t('order.salesperson', '所属销售员'), salespersonText],
    [
      t('order.agentFrozen', '下单时代理（冻结）'),
      order.agentName || t('order.noAgent', '无代理'),
    ],
    [t('order.creator', '实际创建账号'), order.creatorName || '—'],
    [t('order.createdAt', '创建时间'), dateText(order.gmtCreate)],
    [t('order.sourceQuote', '来源报价'), sourceQuoteText],
    [
      t('order.paymentMethodLabel', '付款方式'),
      t(
        `order.${paymentMethodKey(order.paymentMethod)}`,
        (orderZh as Record<string, string>)[
          paymentMethodKey(order.paymentMethod)
        ],
      ),
    ],
    [t('order.state', '订单状态'), statusText],
    [
      t('order.editBoundaryLabel', '成交与修改边界'),
      t('order.editBoundaryValue', '商品及成交字段锁定 · 备注可按权限维护'),
    ],
  ];

  return (
    <DetailPanel title={t('order.orderInfo', '订单信息')} padded>
      <dl className={styles.detailMetadata}>
        {items.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </DetailPanel>
  );
}
