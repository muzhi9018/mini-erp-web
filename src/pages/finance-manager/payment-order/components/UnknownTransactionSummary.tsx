import { absAmount, cny } from '@/pages/finance-manager/shared';
import {
  usePurchaseText,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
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
  const p = usePurchaseText();
  return (
    <dl className="grid gap-2 rounded border border-[var(--ant-color-warning-border)] bg-[var(--ant-color-warning-bg)] p-3 sm:grid-cols-2">
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {p('resolvePaymentNo')}
        </dt>
        <dd className="m-0 font-semibold">{payment.paymentNumber}</dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {p('resolveOriginalTxnNo')}
        </dt>
        <dd className="m-0 font-semibold">{transaction.ledgerNumber || '—'}</dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {p('resolveOriginalAccount')}
        </dt>
        <dd className="m-0">{accountLabel}</dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {p('colTxnAmount')}
        </dt>
        <dd className="m-0 font-semibold">
          {cny(absAmount(transaction.amount))}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {p('executePayTime')}
        </dt>
        <dd className="m-0">
          {transaction.occurredAt ? dateText(transaction.occurredAt) : '—'}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
          {p('executePayReceipt')}
        </dt>
        <dd className="m-0">
          <VoucherPreviewTrigger attachments={transaction.attachments} />
        </dd>
      </div>
      {transaction.reason && (
        <div className="sm:col-span-2">
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('recordUnknownReason')}
          </dt>
          <dd className="m-0">{transaction.reason}</dd>
        </div>
      )}
    </dl>
  );
}
