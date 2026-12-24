import { Progress } from 'antd';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { centsText, cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  stageLabelKey,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';
import { paymentBusinessTypeKey } from '../paymentOrderFilters';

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
  const dotClass =
    payment.sourceType === 'REIMBURSEMENT'
      ? 'bg-emerald-500'
      : payment.sourceType === 'COMPENSATION'
        ? 'bg-amber-500'
        : payment.sourceType === 'PURCHASE'
          ? 'bg-blue-500'
          : 'bg-violet-500';
  const chips: { label: string; value?: string | null }[] = compensation
    ? [
        {
          label: p('compColProblem'),
          value: payment.problemNumber || payment.sourceNumber,
        },
        { label: p('compColOrder'), value: payment.orderNumber },
      ]
    : payment.sourceType === 'PURCHASE'
      ? [
          { label: p('paySourcePurchaseLabel'), value: payment.purchaseNumber },
          { label: p('paySourceOrderLabel'), value: payment.orderNumber },
        ]
      : payment.sourceType === 'REIMBURSEMENT'
        ? [
            {
              label: p('payLockedSourceReimb'),
              value: payment.reimbursementNumber || payment.sourceNumber,
            },
            {
              label: p('payLockedSourcePurchaseReimb'),
              value: payment.purchaseNumber,
            },
          ]
        : [{ label: p('paySourcePayout'), value: payment.sourceNumber }];
  const records = payment.transactions?.length ?? 0;

  return (
    <section className={`${styles.panel} p-4`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="tabular-nums">{payment.paymentNumber}</strong>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
            <span className={`inline-block h-2 w-2 rounded-full ${dotClass}`} />
            {p(paymentBusinessTypeKey(payment.sourceType))}
            {payment.paymentStage
              ? ` · ${p(stageLabelKey(payment.paymentStage))}`
              : ''}
          </span>
          <PaymentExecutionStatusTag status={payment.executionStatus} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {chips
            .filter((chip) => chip.value)
            .map((chip) => (
              <span
                key={chip.label}
                className="inline-flex items-baseline gap-1.5 whitespace-nowrap rounded-md border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-2 py-0.5 text-xs"
              >
                <span className={styles.muted}>{chip.label}</span>
                <strong className="tabular-nums">{chip.value}</strong>
              </span>
            ))}
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="grid content-start gap-0.5 rounded-[9px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
          <span className={`${styles.muted} text-xs`}>{p('payColLocked')}</span>
          <strong className="text-lg tabular-nums">
            {cny(payment.amount)}
          </strong>
          <small className={`${styles.muted} text-[11px]`}>
            {p(
              compensation
                ? 'payExecutionLockedComp'
                : 'payExecutionLockedUpstream',
            )}
          </small>
        </div>
        <div className="grid content-start gap-0.5 rounded-[9px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
          <span className={`${styles.muted} text-xs`}>
            {p('payCardPaidTitle')}
          </span>
          <strong className="text-lg tabular-nums text-[var(--ant-color-success)]">
            {cny(payment.netPaidAmount)}
          </strong>
          <small className={`${styles.muted} text-[11px]`}>
            {records > 0
              ? p('payCardPaidCount', { count: records })
              : p('payCardPaidNotDeducted')}
          </small>
        </div>
        <div className="grid content-start gap-0.5 rounded-[9px] border border-[color-mix(in_srgb,var(--ant-color-primary)_30%,var(--ant-color-border-secondary))] bg-[var(--ant-color-primary-bg)] px-3 py-2.5">
          <span className="text-xs text-[var(--ant-color-primary-text)]">
            {p('payExecutionRemainingLabel')}
          </span>
          <strong className="text-lg tabular-nums text-[var(--ant-color-primary-text)]">
            {cny(
              compensation &&
                problemRemainingCents != null &&
                problemRemainingCents < remainingCents
                ? centsText(effectiveRemainingCents)
                : payment.remainingAmount,
            )}
          </strong>
          <small className={`${styles.muted} text-[11px]`}>
            {p(
              personnel ? 'payPayoutReceiptLocked' : 'payExecutionRemainingMax',
            )}
          </small>
        </div>
      </div>
      <Progress
        percent={paidPercent}
        size="small"
        showInfo={false}
        className="!mb-0 !mt-2"
      />
      {personnel && (
        <p className={`${styles.muted} mt-2 text-xs`}>
          {p('payPayoutLockedHint')}
        </p>
      )}
      {compensation && (
        <p className={`${styles.muted} mt-2 text-xs`}>
          {p('compExecHint')}
          {problemRemainingCents != null
            ? ` ${p('compProblemRemainingCap', {
                remaining: cny(centsText(problemRemainingCents)),
              })}`
            : ''}
        </p>
      )}

      <div className="mt-3 grid gap-3 rounded-[10px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[13px] font-semibold">
            {p('fixedPayeeCard')}
          </span>
          <small className={`${styles.muted} text-xs`}>
            {p(
              compensation
                ? 'payRecipientLockNoteComp'
                : 'payRecipientLockNote',
            )}
          </small>
        </div>
        <dl className="m-0 grid gap-3 sm:grid-cols-3">
          <div>
            <dt className={`${styles.muted} text-xs`}>{p('accountName')}</dt>
            <dd className="m-0 mt-1 font-medium">
              {payment.accountName || payment.payeeName || '—'}
            </dd>
          </div>
          <div>
            <dt className={`${styles.muted} text-xs`}>
              {p('payRecipientBankLabel')}
            </dt>
            <dd className="m-0 mt-1 font-medium">{payment.bankName || '—'}</dd>
          </div>
          <div>
            <dt className={`${styles.muted} text-xs`}>{p('accountNo')}</dt>
            <dd className="m-0 mt-1 font-mono font-semibold tracking-wide">
              {payment.accountNo || '—'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
