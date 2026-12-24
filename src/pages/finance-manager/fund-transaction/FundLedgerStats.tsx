import { Alert, Button } from 'antd';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { errorMessage } from '@/utils/error';
import { cny, useFinanceText } from '../shared';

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
  const f = useFinanceText();
  const { styles } = useStyles();
  return (
    <>
      {error && (
        <Alert
          showIcon
          type="error"
          title={errorMessage(error, f('actionFailed'))}
          action={
            <Button size="small" onClick={onRefresh}>
              {f('refresh')}
            </Button>
          }
        />
      )}
      <div className={styles.stats} aria-busy={pending}>
        {[
          {
            key: 'income',
            label: f('statIncome'),
            value: stat ? cny(stat.income) : '—',
            hint: f('statIncomeHint'),
          },
          {
            key: 'expense',
            label: f('statExpense'),
            value: stat ? cny(stat.expense) : '—',
            hint: f('statExpenseHint'),
          },
          {
            key: 'net',
            label: f('statNet'),
            value: stat ? cny(stat.net) : '—',
            hint: f('statNetHint'),
          },
          {
            key: 'count',
            label: f('statCount'),
            value: stat?.count ?? '—',
            hint: f('statCountHint'),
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
