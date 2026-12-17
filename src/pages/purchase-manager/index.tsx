import { Navigate, useAccess } from '@umijs/max';
import { Alert } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { purchasePath, supplierPath, usePurchaseText } from './shared/ui';

export default function PurchaseManagement() {
  const p = usePurchaseText();
  const { hasPermission } = useAccess();
  if (hasPermission('purchase-manager:purchase-order:query')) {
    return <Navigate replace to={purchasePath} />;
  }
  if (hasPermission('purchase-manager:supplier:query')) {
    return <Navigate replace to={supplierPath} />;
  }
  return (
    <WorkspacePage title={p('title')}>
      <Alert showIcon type="warning" title={p('noAccess')} />
    </WorkspacePage>
  );
}
