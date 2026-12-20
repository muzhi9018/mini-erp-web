import { Alert, Button, Card, Statistic } from 'antd';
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="small">
          <Statistic
            title={f('statIncome')}
            value={stat ? cny(stat.income) : '—'}
            loading={pending}
          />
          <div className={styles.muted}>{f('statIncomeHint')}</div>
        </Card>
        <Card size="small">
          <Statistic
            title={f('statExpense')}
            value={stat ? cny(stat.expense) : '—'}
            loading={pending}
          />
          <div className={styles.muted}>{f('statExpenseHint')}</div>
        </Card>
        <Card size="small">
          <Statistic
            title={f('statNet')}
            value={stat ? cny(stat.net) : '—'}
            loading={pending}
          />
          <div className={styles.muted}>{f('statNetHint')}</div>
        </Card>
        <Card size="small">
          <Statistic
            title={f('statCount')}
            value={stat?.count ?? '—'}
            loading={pending}
          />
          <div className={styles.muted}>{f('statCountHint')}</div>
        </Card>
      </div>
    </>
  );
}
