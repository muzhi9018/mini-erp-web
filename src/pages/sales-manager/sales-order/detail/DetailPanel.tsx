import type { ReactNode } from 'react';
import type { TranslateFn } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import { statusKey } from '../shared';
import { useOrderStyles } from '../style';

/** 订单详情专用面板容器，严格对齐原型 .od-panel 头部与正文留白，不影响其他业务页。 */
export function DetailPanel({
  title,
  description,
  action,
  padded = false,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  padded?: boolean;
  children: ReactNode;
}) {
  const { styles } = useOrderStyles();
  return (
    <section className={styles.detailPanel}>
      <header className={styles.detailPanelHead}>
        <div className="min-w-0">
          <h2>{title}</h2>
          {description && (
            <small className={styles.detailPanelDesc}>{description}</small>
          )}
        </div>
        {action && (
          <div className="flex flex-wrap items-center gap-2">{action}</div>
        )}
      </header>
      {padded ? (
        <div className={styles.detailPanelBody}>{children}</div>
      ) : (
        children
      )}
    </section>
  );
}

/** 订单详情专用空态，对齐原型 .od-empty（min-height: 240px，padding: 40px 22px，间距 10px）。 */
export function DetailEmpty({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  const { styles } = useOrderStyles();
  return (
    <div className={styles.detailEmpty}>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

/** 统一拼接订单状态与入账/零应收副态，避免页头与资料区口径分叉。 */
export function formatOrderStatusText(
  order: Pick<
    Sales.Order,
    | 'status'
    | 'postingStatus'
    | 'hasPostingFailure'
    | 'receivableAmount'
    | 'totalAmount'
    | 'taxAmount'
  >,
  t: TranslateFn,
): string {
  const base = t(
    `order.${statusKey(order.status)}`,
    (orderZh as Record<string, string>)[statusKey(order.status)],
  );
  if (order.status === 'COMPLETED' && order.postingStatus) {
    const posting =
      order.postingStatus === 'POSTED'
        ? t('order.postingPosted', '已入账')
        : order.postingStatus === 'LEGACY'
          ? t('order.postingLegacy', '历史完结')
          : order.hasPostingFailure
            ? t('order.postingFailed', '入账失败待重试')
            : t('order.postingPendingShort', '待入账');
    return `${base} · ${posting}`;
  }
  const receivable =
    order.receivableAmount ?? order.totalAmount + order.taxAmount;
  if (order.status === 'PENDING_COMPLETION' && receivable === 0) {
    return `${t('order.list.zeroReceivable', '零应收')} · ${base}`;
  }
  return base;
}
