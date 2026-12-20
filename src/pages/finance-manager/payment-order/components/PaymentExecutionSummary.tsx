import { Alert, Progress } from 'antd';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { centsText, cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  paymentTypeLabelKey,
  stageLabelKey,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';

export function PaymentExecutionSummary({
  payment,
  personnel,
  compensation,
  remainingCents,
  effectiveRemainingCents,
  problemRemainingCents,
  paidPercent,
}: {
  payment: Finance.PaymentOrder;
  personnel: boolean;
  compensation: boolean;
  remainingCents: bigint;
  effectiveRemainingCents: bigint;
  problemRemainingCents: bigint | null;
  paidPercent: number;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  return (
    <section className={`${styles.panel} p-4`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <strong>{payment.paymentNumber}</strong>
          <span>{p(paymentTypeLabelKey(payment.sourceType))}</span>
          {payment.paymentStage && (
            <span className={styles.muted}>
              {p(stageLabelKey(payment.paymentStage))}
            </span>
          )}
          <PaymentExecutionStatusTag status={payment.executionStatus} />
        </div>
        <span className={styles.muted}>
          {compensation
            ? [
                payment.problemNumber || payment.sourceNumber,
                payment.orderNumber,
              ]
                .filter(Boolean)
                .join(' · ')
            : payment.sourceNumber ||
              payment.reimbursementNumber ||
              payment.purchaseNumber ||
              ''}
        </span>
      </div>

      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <div>
          <div className={styles.muted}>{p('payColLocked')}</div>
          <div className="font-semibold tabular-nums">
            {cny(payment.amount)}
          </div>
        </div>
        <div>
          <div className={styles.muted}>{p('payColPaid')}</div>
          <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
            {cny(payment.netPaidAmount)}
          </div>
        </div>
        <div>
          <div className={styles.muted}>{p('payColRemaining')}</div>
          <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
            {cny(
              compensation &&
                problemRemainingCents != null &&
                problemRemainingCents < remainingCents
                ? centsText(effectiveRemainingCents)
                : payment.remainingAmount,
            )}
          </div>
        </div>
      </div>
      <Progress percent={paidPercent} size="small" />
      {personnel && (
        <Alert
          showIcon
          type="info"
          className="mt-3"
          title={p('payPayoutLockedHint')}
        />
      )}
      {compensation && (
        <Alert
          showIcon
          type="info"
          className="mt-3"
          title={p('compExecHint')}
          description={
            problemRemainingCents != null
              ? p('compProblemRemainingCap', {
                  remaining: cny(centsText(problemRemainingCents)),
                })
              : undefined
          }
        />
      )}

      <div className="mt-3 rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
        <div className="mb-1 text-xs font-semibold text-[var(--ant-color-primary-text)]">
          {p(compensation ? 'compFixedPayeeCard' : 'fixedPayeeCard')}
        </div>
        <div className="text-sm font-medium">
          {payment.accountName || payment.payeeName || '—'}
        </div>
        <div className="text-xs text-[var(--ant-color-text-secondary)]">
          {payment.bankName || '—'} ·{' '}
          <span className="font-mono">{payment.accountNo || '—'}</span>
        </div>
      </div>
    </section>
  );
}
