import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { centsText, cny } from '@/pages/finance-manager/shared';

export function PurchaseOrderKpiCards({
  rev,
  paidPercent,
  paidEmployeeCents,
  paidSupplierCents,
  remainingCents,
}: {
  rev?: Purchase.PurchaseOrderRevision | null;
  paidPercent: number;
  paidEmployeeCents: bigint;
  paidSupplierCents: bigint;
  remainingCents: bigint;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const settled = remainingCents <= 0n;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>
          {t('purchase.kpiTotalAmount', '采购总额（CNY）')}
        </div>
        <div className="mt-1 text-xl font-semibold tabular-nums">
          {cny(rev?.totalAmount)}
        </div>
        <div
          className="mt-2 h-[5px] w-full overflow-hidden rounded-full bg-[var(--ant-color-border-secondary)]"
          role="progressbar"
          aria-valuenow={paidPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i
            className="block h-full rounded-full bg-[var(--ant-color-primary)]"
            style={{ width: `${paidPercent}%` }}
          />
        </div>
        <div className={`${styles.muted} mt-2`}>
          {t('purchase.kpiTotalHint', '审批后锁定 · 已付 {percent}%', {
            percent: paidPercent,
          })}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className="flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          {t('purchase.kpiPaidEmployee', '公司已付员工（CNY）')}
        </div>
        <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--ant-color-success)]">
          {cny(centsText(paidEmployeeCents))}
        </div>
        <div className={`${styles.muted} mt-2`}>
          {t('purchase.kpiPaidEmployeeHint', '员工付款单实际执行净额')}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className="flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
          <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
          {t('purchase.kpiPaidSupplier', '公司已付供应商（CNY）')}
        </div>
        <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
          {cny(centsText(paidSupplierCents))}
        </div>
        <div className={`${styles.muted} mt-2`}>
          {t('purchase.kpiPaidSupplierHint', '公司直接付供应商的净额')}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>
          {t('purchase.kpiRemainingUnpaid', '公司剩余未付（CNY）')}
        </div>
        <div
          className={`mt-1 text-xl font-semibold tabular-nums ${settled ? 'text-[var(--ant-color-success)]' : ''}`}
        >
          {cny(centsText(remainingCents))}
        </div>
        <div className={`${styles.muted} mt-2`}>
          {settled
            ? t('purchase.kpiRemainingUnpaidSettled', '公司应付款项已全部付清')
            : t('purchase.kpiRemainingUnpaidHint', '公司尚需报销及支付的合计')}
        </div>
      </div>
    </div>
  );
}
