import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { listOrderChanges } from '@/services/sales/salesOrder';
import { dateText, money, Paginator, Panel, QueryStatus } from '../shared/ui';
import {
  PaymentStatusTag,
  paymentCategoryKey,
  type TextKey,
  useOrderText,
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
export default function SalesOrderHistory({ order }: { order: Sales.Order }) {
  const t = useOrderText();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['order-changes', order.id, page],
    queryFn: () => listOrderChanges(order.id, page),
    retry: false,
  });
  return (
    <Panel title={t('changeHistory')}>
      {query.isPending || query.isError ? (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
        />
      ) : (
        <div className="grid gap-4">
          {!query.data.records.length && <p>{t('emptyHistory')}</p>}
          {query.data.records.map((change) => (
            <article
              key={change.id}
              className="grid gap-2 border-b border-current/10 pb-4"
            >
              <strong>
                {t(actionKeys[change.action])} ·{' '}
                {t(
                  change.targetType === 'PAYMENT'
                    ? 'paymentRecords'
                    : change.targetType === 'COMPLETION'
                      ? 'historyCompletion'
                      : change.targetType === 'ORDER_ITEM'
                        ? 'lineRemark'
                        : 'orderInfo',
                )}{' '}
                #{change.targetId}
              </strong>
              <p>
                {change.createUser} · {change.operatorRoleCode} ·{' '}
                {dateText(change.gmtCreate)} · V{change.targetVersion}
              </p>
              {change.action === 'UPDATE_REMARK' && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <p className="whitespace-pre-wrap">
                    {t('beforeChange')}: {change.beforeRemark || '—'}
                  </p>
                  <p className="whitespace-pre-wrap">
                    {t('afterChange')}: {change.afterRemark || '—'}
                  </p>
                </div>
              )}
              {change.cancelReason && (
                <p>
                  {t('cancelReason')}: {change.cancelReason}
                </p>
              )}
              {(change.beforePayment || change.afterPayment) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <PaymentSnapshot
                    payment={change.beforePayment}
                    currency={order.currency}
                    label={t('beforeChange')}
                  />
                  <PaymentSnapshot
                    payment={change.afterPayment}
                    currency={order.currency}
                    label={t('afterChange')}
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
  const t = useOrderText();
  return (
    <section className="min-w-0 break-words rounded border border-current/10 p-3">
      <strong>{label}</strong>
      {payment ? (
        <div className="mt-2 grid gap-1">
          <p>
            {t(paymentCategoryKey(payment.category))} ·{' '}
            {money(payment.amount, currency)} · V{payment.version}
          </p>
          <PaymentStatusTag status={payment.status} />
          <p>
            {t('paidAt')}: {dateText(payment.paidAt)}
          </p>
          <p>
            {t('account')}: {payment.accountTitle} · {payment.accountName} ·{' '}
            {payment.accountNo} ·{' '}
            {[payment.bankName, payment.branchName].filter(Boolean).join(' / ')}
          </p>
          <p className="whitespace-pre-wrap">
            {t('paymentRemark')}: {payment.remark || '—'}
          </p>
          {payment.rejectReason && (
            <p>
              {t('rejectReasonLabel')}: {payment.rejectReason}
            </p>
          )}
          <p>
            {t('reviewer')}: {payment.reviewerName || payment.reviewedBy || '—'}{' '}
            · {payment.reviewedAt ? dateText(payment.reviewedAt) : '—'}
          </p>
          <ul>
            {payment.attachments?.map((file) => (
              <li key={file.id}>
                <a
                  href={file.previewUrl ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                >
                  {file.originalName || `${t('voucher')} #${file.id}`}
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
