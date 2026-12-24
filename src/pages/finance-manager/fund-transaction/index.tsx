import { useAccess } from '@umijs/max';
import { Alert } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { useFinanceScopeKey, useFinanceWriter } from '../role';
import FundLedgerList from './FundLedgerList';

export default function FundTransactionsPage() {
  const scopeKey = useFinanceScopeKey();
  return <FundTransactions key={scopeKey} />;
}

function FundTransactions() {
  const t = useI18n();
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
      title={t('finance.fundTransactionsTitle', '资金流水')}
      subtitle={t(
        'finance.fundTransactionsSubtitle',
        '每一笔实际 CNY 收支，都可回查来源单据和凭证。',
      )}
    >
      {canQuery ? (
        <FundLedgerList
          canBalance={canBalance}
          canCorrect={canCorrect}
          canRefund={canRefund}
        />
      ) : (
        <Alert
          showIcon
          type="warning"
          title={t('finance.noAccess', '当前账号没有财务管理页面的访问权限。')}
        />
      )}
    </WorkspacePage>
  );
}
