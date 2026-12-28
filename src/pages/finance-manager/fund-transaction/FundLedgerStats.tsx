import { Alert, Button } from 'antd';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { errorMessage } from '@/utils/error';
import { cny } from '../shared';

export function FundLedgerStats({
  stat,
  pending,
  error,
  onRefresh,
}: {
  stat?: Finance.FundTransactionStat;
  pending: boolean;
  error: unknown;
  onRefresh: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <>
      {error && (
        <Alert
          showIcon
          type="error"
          title={errorMessage(
            error,
            t('finance.actionFailed', '操作失败，请重试。'),
          )}
          action={
            <Button size="small" onClick={onRefresh}>
              {t('finance.refresh', '刷新')}
            </Button>
          }
        />
      )}
      <div className={styles.stats} aria-busy={pending}>
        {[
          {
            key: 'income',
            label: t('finance.statIncome', '筛选收入（CNY）'),
            value: stat ? cny(stat.income) : '—',
            hint: t('finance.statIncomeHint', 'CNY · 含更正，不含期初'),
          },
          {
            key: 'expense',
            label: t('finance.statExpense', '筛选支出（CNY）'),
            value: stat ? cny(stat.expense) : '—',
            hint: t('finance.statExpenseHint', 'CNY · 含退款及记账更正'),
          },
          {
            key: 'net',
            label: t('finance.statNet', '筛选净额（CNY）'),
            value: stat ? cny(stat.net) : '—',
            hint: t('finance.statNetHint', '收入 − 支出'),
          },
          {
            key: 'count',
            label: t('finance.statCount', '流水笔数'),
            value: stat?.count ?? '—',
            hint: t('finance.statCountHint', '原记录及更正均留存'),
          },
        ].map((item) => (
          <div key={item.key} className={styles.stat}>
            <span>{item.label}</span>
            <strong>{pending ? '…' : item.value}</strong>
            <small>{item.hint}</small>
          </div>
        ))}
      </div>
    </>
  );
}
