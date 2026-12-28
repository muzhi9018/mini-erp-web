import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';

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
  const t = useI18n();
  const { styles } = useStyles();
  const cards = [
    {
      key: 'payable',
      label: t('purchase.payStatPayableTotal', '供应商应付账面全额（CNY）'),
      value: canPayableQuery ? cny(payableStat?.totalAmount) : '—',
      hint: t('purchase.payStatPayableHint', '只有供应商应付，不建立员工应付'),
    },
    {
      key: 'writeoff',
      label: t('purchase.payStatWriteoff', '已实际核销（CNY）'),
      value: canPayableQuery ? cny(payableStat?.paidAmount) : '—',
      hint: t('purchase.payStatWriteoffHint', '付款执行后才生效'),
    },
    {
      key: 'count',
      label: t('purchase.payStatPaymentCount', '付款单'),
      value: canPaymentList ? (allStat?.totalCount ?? '—') : '—',
      hint: t(
        'purchase.payStatPaymentCountHint',
        '采购、报销、赔付及工资／佣金全类型汇总',
      ),
    },
    {
      key: 'executable',
      label: t('purchase.payStatExecutableCount', '待执行付款单'),
      value: canPaymentList ? (allStat?.executableCount ?? '—') : '—',
      hint:
        compensationCount && compensationCount > 0
          ? t(
              'purchase.payStatExecutableHintProblem',
              '含待赔付 {count} 笔 · 工资佣金按整单发放',
              { count: compensationCount },
            )
          : t(
              'purchase.payStatExecutableHint',
              '采购／赔付可分笔，工资／佣金整单发放',
            ),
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
