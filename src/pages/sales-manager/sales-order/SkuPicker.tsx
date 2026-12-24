import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useProductCategories } from '@/pages/product-manager/useProductCategories';
import { flattenCategoryOptions } from '@/pages/product-manager/utils';
import { toggleSkuSelection } from '@/pages/sales-manager/shared/model';
import ProductPicker from '@/pages/sales-manager/shared/ProductPicker';
import { listOrderSkus } from '@/services/sales/salesOrder';

export default function SkuPicker({
  currency,
  onCancel,
  onSelect,
}: {
  currency: Sales.Currency;
  onCancel: () => void;
  onSelect: (products: Sales.OrderSkuOption[]) => void;
}) {
  const t = useI18n();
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
      title={t('order.pickTitle', '选取商品 SKU')}
      hint={t(
        'order.pickHint',
        '按分类或关键字筛选。参考币种与订单币种不一致或缺少参考价的行，加入后需人工填写成交价。当前订单币种：{currency}。',
        { currency },
      )}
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
      confirmLabel={t('order.addSelected', '添加所选')}
      note={
        missing > 0
          ? t('order.priceMissingCount', '{count} 项需补价', { count: missing })
          : undefined
      }
    />
  );
}
