import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import { listOrderChanges } from '@/services/sales/salesOrder';
import { dateText, money, Paginator, Panel, QueryStatus } from '../shared/ui';
import { PaymentStatusTag, paymentCategoryKey, type TextKey } from './shared';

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
export default function SalesOrderHistory({ order }: { order: Sales.Order }) {
  const t = useI18n();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['order-changes', order.id, page],
    queryFn: () => listOrderChanges(order.id, page),
    retry: false,
  });
  return (
    <Panel title={t('order.changeHistory', '变更与审核历史')}>
      {query.isPending || query.isError ? (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
        />
      ) : (
        <div className="grid gap-4">
          {!query.data.records.length && (
            <p>{t('order.emptyHistory', '暂无变更记录。')}</p>
          )}
          {query.data.records.map((change) => (
            <article
              key={change.id}
              className="grid gap-2 border-b border-current/10 pb-4"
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
              <p>
                {change.createUser} · {change.operatorRoleCode} ·{' '}
                {dateText(change.gmtCreate)} · V{change.targetVersion}
              </p>
              {change.action === 'UPDATE_REMARK' && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <p className="whitespace-pre-wrap">
                    {t('order.beforeChange', '变更前')}:{' '}
                    {change.beforeRemark || '—'}
                  </p>
                  <p className="whitespace-pre-wrap">
                    {t('order.afterChange', '变更后')}:{' '}
                    {change.afterRemark || '—'}
                  </p>
                </div>
              )}
              {change.cancelReason && (
                <p>
                  {t('order.cancelReason', '取消原因')}: {change.cancelReason}
                </p>
              )}
              {(change.beforePayment || change.afterPayment) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <PaymentSnapshot
                    payment={change.beforePayment}
                    currency={order.currency}
                    label={t('order.beforeChange', '变更前')}
                  />
                  <PaymentSnapshot
                    payment={change.afterPayment}
                    currency={order.currency}
                    label={t('order.afterChange', '变更后')}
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
}: {
  payment?: Finance.SalesOrderPayment | null;
  currency: Sales.Currency;
  label: string;
}) {
  const t = useI18n();
  return (
    <section className="min-w-0 break-words rounded border border-current/10 p-3">
      <strong>{label}</strong>
      {payment ? (
        <div className="mt-2 grid gap-1">
          <p>
            {t(
              `order.${paymentCategoryKey(payment.category)}`,
              (orderZh as Record<string, string>)[
                paymentCategoryKey(payment.category)
              ],
            )}{' '}
            · {money(payment.amount, currency)} · V{payment.version}
          </p>
          <PaymentStatusTag status={payment.status} />
          <p>
            {t('order.paidAt', '收款时间')}: {dateText(payment.paidAt)}
          </p>
          <p>
            {t('order.account', '收款账户')}: {payment.accountTitle} ·{' '}
            {payment.accountName} · {payment.accountNo} ·{' '}
            {[payment.bankName, payment.branchName].filter(Boolean).join(' / ')}
          </p>
          <p className="whitespace-pre-wrap">
            {t('order.paymentRemark', '收款备注')}: {payment.remark || '—'}
          </p>
          {payment.rejectReason && (
            <p>
              {t('order.rejectReasonLabel', '驳回原因')}: {payment.rejectReason}
            </p>
          )}
          <p>
            {t('order.reviewer', '审核人')}:{' '}
            {payment.reviewerName || payment.reviewedBy || '—'} ·{' '}
            {payment.reviewedAt ? dateText(payment.reviewedAt) : '—'}
          </p>
          <ul>
            {payment.attachments?.map((file) => (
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
        </div>
      ) : (
        <p>—</p>
      )}
    </section>
  );
}
