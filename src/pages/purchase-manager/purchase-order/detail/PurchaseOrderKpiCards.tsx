import { useStyles } from '@/components/WorkspacePage/index.style';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { usePurchaseText } from '../../shared/ui';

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
  const p = usePurchaseText();
  const { styles } = useStyles();
  const settled = remainingCents <= 0n;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('kpiTotalAmount')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">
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
          {p('kpiTotalHint', { percent: paidPercent })}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className="flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          {p('kpiPaidEmployee')}
        </div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
          {cny(centsText(paidEmployeeCents))}
        </div>
        <div className={`${styles.muted} mt-2`}>{p('kpiPaidEmployeeHint')}</div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className="flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
          <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
          {p('kpiPaidSupplier')}
        </div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
          {cny(centsText(paidSupplierCents))}
        </div>
        <div className={`${styles.muted} mt-2`}>{p('kpiPaidSupplierHint')}</div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('kpiRemainingUnpaid')}</div>
        <div
          className={`mt-1 text-xl font-bold tabular-nums ${settled ? 'text-[var(--ant-color-success)]' : ''}`}
        >
          {cny(centsText(remainingCents))}
        </div>
        <div className={`${styles.muted} mt-2`}>
          {p(settled ? 'kpiRemainingUnpaidSettled' : 'kpiRemainingUnpaidHint')}
        </div>
      </div>
    </div>
  );
}
