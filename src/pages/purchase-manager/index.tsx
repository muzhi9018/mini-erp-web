import { Navigate, useAccess } from '@umijs/max';
import { Alert } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { purchasePath, supplierPath } from './shared/ui';

export default function PurchaseManagement() {
  const t = useI18n();
  const { hasPermission } = useAccess();
  if (hasPermission('purchase-manager:purchase-order:query')) {
    return <Navigate replace to={purchasePath} />;
  }
  if (hasPermission('purchase-manager:supplier:query')) {
    return <Navigate replace to={supplierPath} />;
  }
  return (
    <WorkspacePage title={t('purchase.title', '采购管理')}>
      <Alert
        showIcon
        type="warning"
        title={t('purchase.noAccess', '当前身份暂无可用采购功能权限')}
      />
    </WorkspacePage>
  );
}
