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
  return (
    <WorkspacePage title={f('title')}>
      <Alert showIcon type="warning" title={f('noAccess')} />
    </WorkspacePage>
  );
}
