import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import { payoutRoleLabel } from '@/pages/finance-manager/payouts/shared';
import { listOrderChanges } from '@/services/sales/salesOrder';
import { useStyles } from '../shared/style';
import { dateText, Paginator, Panel, QueryStatus } from '../shared/ui';
import {
  orderMoney,
  PaymentStatusTag,
  paymentCategoryKey,
  type TextKey,
} from './shared';

const actionKeys: Record<Sales.OrderChange['action'], TextKey> = {
  CREATE: 'historyCreate',
  UPDATE: 'historyUpdate',
  APPROVE: 'historyApprove',
  REJECT: 'historyReject',
  VOID: 'historyVoid',
  CANCEL: 'historyCancel',
  UPDATE_REMARK: 'maintainRemarks',
  REVISE: 'historyRevise',
};
export default function SalesOrderHistory({
  order,
  knownUserNames,
}: {
  order: Sales.Order;
  knownUserNames?: Record<string, string>;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['order-changes', order.id, page],
    queryFn: () => listOrderChanges(order.id, page),
    retry: false,
  });
  const userNames = new Map<string, string>(
    Object.entries(knownUserNames ?? {}),
  );
  for (const change of query.data?.records ?? []) {
    if (change.createUser && change.creatorName) {
      userNames.set(String(change.createUser), change.creatorName);
    }
  }
  return (
    <Panel title={t('order.changeHistory', '变更与审核历史')}>
      {query.isPending || query.isError ? (
        <div className="pt-4">
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        </div>
      ) : (
        <div className="grid gap-4 pt-4">
          {!query.data.records.length && (
            <p className={styles.muted}>
              {t('order.emptyHistory', '暂无变更记录。')}
            </p>
          )}
          {query.data.records.map((change) => (
            <article
              key={change.id}
              className="grid gap-2 border-b border-[var(--ant-color-border-secondary)] pb-4 last:border-b-0 last:pb-0"
            >
              <strong>
                {t(
                  `order.${actionKeys[change.action]}`,
                  (orderZh as Record<string, string>)[
                    actionKeys[change.action]
                  ],
                )}{' '}
                ·{' '}
                {change.targetType === 'PAYMENT'
                  ? t('order.paymentRecords', '收款记录')
                  : change.targetType === 'COMPLETION'
                    ? t('order.historyCompletion', '完结记录')
                    : change.targetType === 'ORDER_ITEM'
                      ? t('order.lineRemark', '行备注')
                      : t('order.orderInfo', '订单信息')}{' '}
                #{change.targetId}
              </strong>
              <p className={styles.muted}>
                {change.creatorName ||
                  (change.createUser
                    ? userNames.get(String(change.createUser))
                    : undefined) ||
                  '—'}{' '}
                ·{' '}
                {change.operatorRoleCode
                  ? payoutRoleLabel(t, change.operatorRoleCode)
                  : '—'}{' '}
                · {dateText(change.gmtCreate)} · V{change.targetVersion}
              </p>
              {change.action === 'UPDATE_REMARK' && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <p className="whitespace-pre-wrap">
                    <span className={styles.muted}>
                      {t('order.beforeChange', '变更前')}:{' '}
                    </span>
                    {change.beforeRemark || '—'}
                  </p>
                  <p className="whitespace-pre-wrap">
                    <span className={styles.muted}>
                      {t('order.afterChange', '变更后')}:{' '}
                    </span>
                    {change.afterRemark || '—'}
                  </p>
                </div>
              )}
              {change.cancelReason && (
                <p>
                  <span className={styles.muted}>
                    {t('order.cancelReason', '取消原因')}:{' '}
                  </span>
                  {change.cancelReason}
                </p>
              )}
              {(change.beforePayment || change.afterPayment) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <PaymentSnapshot
                    payment={change.beforePayment}
                    currency={order.currency}
                    label={t('order.beforeChange', '变更前')}
                    userNames={userNames}
                  />
                  <PaymentSnapshot
                    payment={change.afterPayment}
                    currency={order.currency}
                    label={t('order.afterChange', '变更后')}
                    userNames={userNames}
                  />
                </div>
              )}
            </article>
          ))}
          <Paginator page={page} total={query.data.total} onChange={setPage} />
        </div>
      )}
    </Panel>
  );
}
function PaymentSnapshot({
  payment,
  currency,
  label,
  userNames,
}: {
  payment?: Finance.SalesOrderPayment | null;
  currency: Sales.Currency;
  label: string;
  userNames: Map<string, string>;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const reviewer =
    payment?.reviewerName ||
    (payment?.reviewedBy ? userNames.get(String(payment.reviewedBy)) : null);
  const reviewText =
    reviewer || payment?.reviewedAt
      ? [reviewer, payment?.reviewedAt ? dateText(payment.reviewedAt) : null]
          .filter(Boolean)
          .join(' · ')
      : '—';
  return (
    <section className="min-w-0 break-words rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
      <strong>{label}</strong>
      {payment ? (
        <div className="mt-2 grid gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {t(
                `order.${paymentCategoryKey(payment.category)}`,
                (orderZh as Record<string, string>)[
                  paymentCategoryKey(payment.category)
                ],
              )}{' '}
              · {orderMoney(payment.amount, currency)} · V{payment.version}
            </span>
            <PaymentStatusTag status={payment.status} />
          </div>
          <p className={styles.muted}>
            {t('order.paidAt', '收款时间')}: {dateText(payment.paidAt)}
          </p>
          <p className={styles.muted}>
            {t('order.account', '收款账户')}: {payment.accountTitle} ·{' '}
            {payment.accountName} · {payment.accountNo} ·{' '}
            {[payment.bankName, payment.branchName].filter(Boolean).join(' / ')}
          </p>
          <p className={`${styles.muted} whitespace-pre-wrap`}>
            {t('order.paymentRemark', '收款备注')}: {payment.remark || '—'}
          </p>
          {payment.rejectReason && (
            <p className={styles.muted}>
              {t('order.rejectReasonLabel', '驳回原因')}: {payment.rejectReason}
            </p>
          )}
          <p className={styles.muted}>
            {t('order.reviewer', '审核人')}: {reviewText}
          </p>
          {payment.attachments && payment.attachments.length > 0 && (
            <ul className="m-0 grid gap-1 p-0">
              {payment.attachments.map((file) => (
                <li key={file.id}>
                  <a
                    href={file.previewUrl ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {file.originalName ||
                      `${t('order.voucher', '收款凭证')} #${file.id}`}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className={`${styles.muted} mt-2`}>—</p>
      )}
    </section>
  );
}
