import { useI18n } from '@/hooks/useI18n';
import { absAmount, cny } from '@/pages/finance-manager/shared';
import { VoucherPreviewTrigger } from '@/pages/purchase-manager/shared/ui';
import { dateText } from '@/utils/date';

export function UnknownTransactionSummary({
  payment,
  transaction,
  accountLabel,
}: {
  payment: Finance.PaymentOrder;
  transaction: Finance.FundTransaction;
  accountLabel: string;
}) {
  const t = useI18n();
  return (
    <dl className="grid gap-2 rounded border border-[var(--ant-color-warning-border)] bg-[var(--ant-color-warning-bg)] p-3 sm:grid-cols-2">
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {t('purchase.resolvePaymentNo', '付款单号')}
        </dt>
        <dd className="m-0 font-semibold">{payment.paymentNumber}</dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {t('purchase.resolveOriginalTxnNo', '原资金交易号')}
        </dt>
        <dd className="m-0 font-semibold">{transaction.ledgerNumber || '—'}</dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {t('purchase.resolveOriginalAccount', '原付款账户')}
        </dt>
        <dd className="m-0">{accountLabel}</dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {t('purchase.colTxnAmount', '实付 / 退回金额（CNY）')}
        </dt>
        <dd className="m-0 font-semibold">
          {cny(absAmount(transaction.amount))}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {t('purchase.executePayTime', '实际付款时间')}
        </dt>
        <dd className="m-0">
          {transaction.occurredAt ? dateText(transaction.occurredAt) : '—'}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {t('purchase.executePayReceipt', '实际付款回单')}
        </dt>
        <dd className="m-0">
          <VoucherPreviewTrigger attachments={transaction.attachments} />
        </dd>
      </div>
      {transaction.reason && (
        <div className="sm:col-span-2">
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.recordUnknownReason', '待核对原因')}
          </dt>
          <dd className="m-0">{transaction.reason}</dd>
        </div>
      )}
    </dl>
  );
}
