import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { useState } from 'react';
import { useProductCategories } from '@/pages/product-manager/useProductCategories';
import { flattenCategoryOptions } from '@/pages/product-manager/utils';
import { toggleSkuSelection } from '@/pages/sales-manager/shared/model';
import ProductPicker from '@/pages/sales-manager/shared/ProductPicker';
import { listOrderSkus } from '@/services/sales/salesOrder';
import { useOrderText } from './shared';

export default function SkuPicker({
  currency,
  onCancel,
  onSelect,
}: {
  currency: Sales.Currency;
  onCancel: () => void;
  onSelect: (products: Sales.OrderSkuOption[]) => void;
}) {
  const t = useOrderText();
  const { hasPermission } = useAccess();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string>();
  const [selected, setSelected] = useState<Sales.OrderSkuOption[]>([]);
  const categories = useProductCategories();
  const params: Sales.OrderSkuQuery = {
    pageNum: page,
    pageSize: 15,
    categoryId: category,
  };
  const query = useQuery({
    queryKey: ['order-skus', params],
    queryFn: () => listOrderSkus(params),
    retry: false,
  });
  const categoryOptions = flattenCategoryOptions(categories.data ?? []);
  const missing = selected.filter(
    (product) =>
      product.referenceSalePrice == null ||
      product.referenceSaleCurrency !== currency,
  ).length;
  return (
    <ProductPicker
      title={t('pickTitle')}
      hint={t('pickHint', { currency })}
      currency={currency}
      products={query.data?.records ?? []}
      total={query.data?.total ?? 0}
      page={page}
      onPageChange={setPage}
      pending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      categories={categoryOptions}
      category={category}
      onCategoryChange={(value) => {
        setCategory(value);
        setPage(1);
      }}
      categoryDisabled={
        !hasPermission('product-manager:product-category:query')
      }
      selected={selected}
      onToggle={(product) =>
        setSelected((current) =>
          toggleSkuSelection(current, product as Sales.OrderSkuOption),
        )
      }
      onCancel={onCancel}
      onConfirm={() => onSelect(selected)}
      confirmLabel={t('addSelected')}
      note={
        missing > 0 ? t('priceMissingCount', { count: missing }) : undefined
      }
    />
  );
}
