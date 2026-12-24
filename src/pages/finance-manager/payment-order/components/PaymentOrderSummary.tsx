import { useStyles } from '@/components/WorkspacePage/index.style';
import { cny } from '@/pages/finance-manager/shared';
import { usePurchaseText } from '@/pages/purchase-manager/shared/ui';

export function PaymentOrderSummary({
  payableStat,
  allStat,
  canPayableQuery,
  canPaymentList,
  compensationCount,
}: {
  payableStat?: Finance.PurchasePayableStat;
  allStat?: Finance.PaymentOrderStat;
  canPayableQuery: boolean;
  canPaymentList: boolean;
  compensationCount?: number;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const cards = [
    {
      key: 'payable',
      label: p('payStatPayableTotal'),
      value: canPayableQuery ? cny(payableStat?.totalAmount) : '—',
      hint: p('payStatPayableHint'),
    },
    {
      key: 'writeoff',
      label: p('payStatWriteoff'),
      value: canPayableQuery ? cny(payableStat?.paidAmount) : '—',
      hint: p('payStatWriteoffHint'),
    },
    {
      key: 'count',
      label: p('payStatPaymentCount'),
      value: canPaymentList ? (allStat?.totalCount ?? '—') : '—',
      hint: p('payStatPaymentCountHint'),
    },
    {
      key: 'executable',
      label: p('payStatExecutableCount'),
      value: canPaymentList ? (allStat?.executableCount ?? '—') : '—',
      hint:
        compensationCount && compensationCount > 0
          ? p('payStatExecutableHintProblem', { count: compensationCount })
          : p('payStatExecutableHint'),
    },
  ];
  return (
    <div className={styles.stats}>
      {cards.map((card) => (
        <div key={card.key} className={styles.stat}>
          <span>{card.label}</span>
          <strong>{card.value}</strong>
          <small>{card.hint}</small>
        </div>
      ))}
    </div>
  );
}
