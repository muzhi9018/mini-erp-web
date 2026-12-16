import { useAccess } from '@umijs/max';
import { Alert } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useFinanceScopeKey, useFinanceWriter } from '../role';
import { useFinanceText } from '../shared';
import FundLedgerList from './FundLedgerList';

export default function FundTransactionsPage() {
  const scopeKey = useFinanceScopeKey();
  return <FundTransactions key={scopeKey} />;
}

function FundTransactions() {
  const f = useFinanceText();
  const { hasPermission } = useAccess();
  const writer = useFinanceWriter();
  const canQuery = hasPermission('finance-manager:fund-transaction:query');
  const canBalance = hasPermission(
    'finance-manager:company-account:balance-query',
  );
  const canCorrect =
    writer && hasPermission('finance-manager:fund-transaction:correct');
  const canRefund =
    writer && hasPermission('finance-manager:fund-transaction:refund');
  return (
    <WorkspacePage
      title={f('fundTransactionsTitle')}
      subtitle={f('fundTransactionsSubtitle')}
    >
      {canQuery ? (
        <FundLedgerList
          canBalance={canBalance}
          canCorrect={canCorrect}
          canRefund={canRefund}
        />
      ) : (
        <Alert showIcon type="warning" title={f('noAccess')} />
      )}
    </WorkspacePage>
  );
}
