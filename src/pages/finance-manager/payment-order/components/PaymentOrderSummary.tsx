import { useStyles } from '@/components/WorkspacePage/index.style';
import { cny } from '@/pages/finance-manager/shared';
import { usePurchaseText } from '@/pages/purchase-manager/shared/ui';

export function PaymentOrderSummary({
  payableStat,
  allStat,
  canPayableQuery,
  canPaymentList,
}: {
  payableStat?: Finance.PurchasePayableStat;
  allStat?: Finance.PaymentOrderStat;
  canPayableQuery: boolean;
  canPaymentList: boolean;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('payStatPayableTotal')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">
          {canPayableQuery ? cny(payableStat?.totalAmount) : '—'}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('payStatWriteoff')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
          {canPayableQuery ? cny(payableStat?.paidAmount) : '—'}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('payStatPaymentCount')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">
          {canPaymentList ? (allStat?.totalCount ?? '—') : '—'}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{p('payStatExecutableCount')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
          {canPaymentList ? (allStat?.executableCount ?? '—') : '—'}
        </div>
      </div>
    </div>
  );
}
