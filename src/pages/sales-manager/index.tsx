import { Navigate, useAccess } from '@umijs/max';

export default function QuotationManagement() {
  const { hasPermission } = useAccess();
  return (
    <Navigate
      replace
      to={
        hasPermission('sales-manager:quotation')
          ? '/sales-manager/quotation'
          : '/sales-manager/quotation-template'
      }
    />
  );
}
