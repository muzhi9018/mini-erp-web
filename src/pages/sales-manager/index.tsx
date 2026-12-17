import { Navigate, useAccess } from '@umijs/max';

export default function QuotationManagement() {
  const { hasPermission } = useAccess();
  return (
    <Navigate
      replace
      to={
        hasPermission('sales-manager:quotation')
          ? '/sales-manager/quotation'
          : hasPermission('sales-manager:quotation-template')
            ? '/sales-manager/quotation-template'
            : hasPermission('sales-manager:sales-order')
              ? '/sales-manager/sales-order'
              : '/sales-manager/quotation'
      }
    />
  );
}
