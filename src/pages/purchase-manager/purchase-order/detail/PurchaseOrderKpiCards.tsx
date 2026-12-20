import { Progress } from 'antd';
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
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('kpiTotalAmount')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">
          {cny(rev?.totalAmount)}
        </div>
        <div className="mt-2">
          <Progress
            percent={paidPercent}
            size="small"
            format={() => p('kpiPaidPercent', { percent: paidPercent })}
          />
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
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className="flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
          <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
          {p('kpiPaidSupplier')}
        </div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
          {cny(centsText(paidSupplierCents))}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('kpiRemainingUnpaid')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">
          {cny(centsText(remainingCents))}
        </div>
      </div>
    </div>
  );
}
