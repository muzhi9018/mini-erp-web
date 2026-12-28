import { Progress } from 'antd';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { centsText, cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  stageLabelKey,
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
  const t = useI18n();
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
          label: t('purchase.compColProblem', '来源问题单'),
          value: payment.problemNumber || payment.sourceNumber,
        },
        {
          label: t('purchase.compColOrder', '关联原订单'),
          value: payment.orderNumber,
        },
      ]
    : payment.sourceType === 'PURCHASE'
      ? [
          {
            label: t('purchase.paySourcePurchaseLabel', '采购单'),
            value: payment.purchaseNumber,
          },
          {
            label: t('purchase.paySourceOrderLabel', '订单'),
            value: payment.orderNumber,
          },
        ]
      : payment.sourceType === 'REIMBURSEMENT'
        ? [
            {
              label: t('purchase.payLockedSourceReimb', '源报销单'),
              value: payment.reimbursementNumber || payment.sourceNumber,
            },
            {
              label: t('purchase.payLockedSourcePurchaseReimb', '源采购单'),
              value: payment.purchaseNumber,
            },
          ]
        : [
            {
              label: t('purchase.paySourcePayout', '来源发放单'),
              value: payment.sourceNumber,
            },
          ];
  const records = payment.transactions?.length ?? 0;

  return (
    <section className={`${styles.panel} p-4`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="tabular-nums">{payment.paymentNumber}</strong>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
            <span className={`inline-block h-2 w-2 rounded-full ${dotClass}`} />
            {t(
              `purchase.${paymentBusinessTypeKey(payment.sourceType)}`,
              (purchaseZh as Record<string, string>)[
                paymentBusinessTypeKey(payment.sourceType)
              ],
            )}
            {payment.paymentStage
              ? ` · ${t(`purchase.${stageLabelKey(payment.paymentStage)}`, (purchaseZh as Record<string, string>)[stageLabelKey(payment.paymentStage)])}`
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
          <span className={`${styles.muted} text-xs`}>
            {t('purchase.payColLocked', '锁定金额（CNY）')}
          </span>
          <strong className="text-lg tabular-nums">
            {cny(payment.amount)}
          </strong>
          <small className={`${styles.muted} text-[11px]`}>
            {compensation
              ? t('purchase.payExecutionLockedComp', '问题单赔付额度')
              : t('purchase.payExecutionLockedUpstream', '上游审批锁定')}
          </small>
        </div>
        <div className="grid content-start gap-0.5 rounded-[9px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
          <span className={`${styles.muted} text-xs`}>
            {t('purchase.payCardPaidTitle', '已执行净额（CNY）')}
          </span>
          <strong className="text-lg tabular-nums text-[var(--ant-color-success)]">
            {cny(payment.netPaidAmount)}
          </strong>
          <small className={`${styles.muted} text-[11px]`}>
            {records > 0
              ? t('purchase.payCardPaidCount', '共 {count} 笔实际流水', {
                  count: records,
                })
              : t('purchase.payCardPaidNotDeducted', '待执行不扣减公司余额')}
          </small>
        </div>
        <div className="grid content-start gap-0.5 rounded-[9px] border border-[color-mix(in_srgb,var(--ant-color-primary)_30%,var(--ant-color-border-secondary))] bg-[var(--ant-color-primary-bg)] px-3 py-2.5">
          <span className="text-xs text-[var(--ant-color-primary-text)]">
            {t('purchase.payExecutionRemainingLabel', '当前剩余可付（CNY）')}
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
            {personnel
              ? t(
                  'purchase.payPayoutReceiptLocked',
                  '整单应发金额由来源发放单锁定',
                )
              : t(
                  'purchase.payExecutionRemainingMax',
                  '本次最多可付额度（CNY）',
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
          {t(
            'purchase.payPayoutLockedHint',
            '员工薪资 / 代理佣金为整单全额发放，金额只读，不支持分笔或部分支付。',
          )}
        </p>
      )}
      {compensation && (
        <p className={`${styles.muted} mt-2 text-xs`}>
          {t(
            'purchase.compExecHint',
            '订单赔付支持按确认额度分笔或全额实付，本次金额不得超过当前付款单剩余额度及问题单整体剩余待付额度。',
          )}
          {problemRemainingCents != null
            ? ` ${t(
                'purchase.compProblemRemainingCap',
                '问题单整体剩余待付：{remaining}',
                {
                  remaining: cny(centsText(problemRemainingCents)),
                },
              )}`
            : ''}
        </p>
      )}

      <div className="mt-3 grid gap-3 rounded-[10px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[13px] font-semibold">
            {t('purchase.fixedPayeeCard', '固定收款资料')}
          </span>
          <small className={`${styles.muted} text-xs`}>
            {compensation
              ? t(
                  'purchase.payRecipientLockNoteComp',
                  '问题单手填快照 · 保留前导零，执行时不可改写历史',
                )
              : t(
                  'purchase.payRecipientLockNote',
                  '上游审批锁定 · 不可在付款单修改',
                )}
          </small>
        </div>
        <dl className="m-0 grid gap-3 sm:grid-cols-3">
          <div>
            <dt className={`${styles.muted} text-xs`}>
              {t('purchase.accountName', '收款户名')}
            </dt>
            <dd className="m-0 mt-1 font-medium">
              {payment.accountName || payment.payeeName || '—'}
            </dd>
          </div>
          <div>
            <dt className={`${styles.muted} text-xs`}>
              {t('purchase.payRecipientBankLabel', '开户银行')}
            </dt>
            <dd className="m-0 mt-1 font-medium">{payment.bankName || '—'}</dd>
          </div>
          <div>
            <dt className={`${styles.muted} text-xs`}>
              {t('purchase.accountNo', '收款账号')}
            </dt>
            <dd className="m-0 mt-1 font-mono font-semibold tracking-wide">
              {payment.accountNo || '—'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
