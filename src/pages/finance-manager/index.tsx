import { Navigate, useAccess } from '@umijs/max';
import { Alert } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';

export default function FinanceManagement() {
  const t = useI18n();
  const { hasPermission } = useAccess();
  if (hasPermission('finance-manager:sales-order-payment:query'))
    return <Navigate replace to="/finance-manager/sales-order-payment" />;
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
  if (hasPermission('finance-manager:reimbursement-order:query'))
    return <Navigate replace to="/finance-manager/reimbursement-order" />;
  if (hasPermission('finance-manager:payment-order:query'))
    return <Navigate replace to="/finance-manager/payment-order" />;
  if (hasPermission('finance-manager:sales-commission:query'))
    return <Navigate replace to="/finance-manager/sales-commission" />;
  if (hasPermission('finance-manager:agent-commission:query'))
    return <Navigate replace to="/finance-manager/agent-commission" />;
  if (hasPermission('finance-manager:sales-payroll:query'))
    return <Navigate replace to="/finance-manager/sales-payroll" />;
  if (hasPermission('finance-manager:agent-payout:query'))
    return <Navigate replace to="/finance-manager/agent-payout" />;
  return (
    <WorkspacePage title={t('finance.title', '财务管理')}>
      <Alert
        showIcon
        type="warning"
        title={t('finance.noAccess', '当前账号没有财务管理页面的访问权限。')}
      />
    </WorkspacePage>
  );
}
