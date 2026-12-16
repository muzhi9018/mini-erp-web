import { Navigate, useAccess } from '@umijs/max';
import { Alert } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useFinanceText } from './shared';

export default function FinanceManagement() {
  const f = useFinanceText();
  const { hasPermission } = useAccess();
  if (hasPermission('finance-manager:payment-review:query'))
    return <Navigate replace to="/finance-manager/payment-review" />;
  if (hasPermission('finance-manager:payment-account:query'))
    return <Navigate replace to="/finance-manager/payment-account" />;
  if (hasPermission('finance-manager:cost-item:query'))
    return <Navigate replace to="/finance-manager/cost-item" />;
  if (
    hasPermission('finance-manager:company-account:query') ||
    hasPermission('finance-manager:company-account:balance-query')
  )
    return <Navigate replace to="/finance-manager/company-account" />;
  if (hasPermission('finance-manager:fund-transaction:query'))
    return <Navigate replace to="/finance-manager/fund-transaction" />;
  return (
    <WorkspacePage title={f('title')}>
      <Alert showIcon type="warning" title={f('noAccess')} />
    </WorkspacePage>
  );
}
