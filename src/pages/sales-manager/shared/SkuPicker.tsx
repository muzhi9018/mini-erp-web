import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { useEffect, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useProductCategories } from '@/pages/product-manager/useProductCategories';
import { flattenCategoryOptions } from '@/pages/product-manager/utils';
import { toggleSkuSelection } from '@/pages/sales-manager/shared/model';
import { listQuotationSkus } from '@/services/sales/quotation';
import ProductPicker from './ProductPicker';

export default function SkuPicker({
  scope,
  currency,
  replace,
  onCancel,
  onSelect,
}: {
  scope?: Sales.Scope;
  currency?: Sales.Currency;
  replace?: boolean;
  onCancel: () => void;
  onSelect: (products: Sales.SkuOption[]) => void;
}) {
  const t = useI18n();
  const { hasPermission } = useAccess();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string>();
  const [selected, setSelected] = useState<Sales.SkuOption[]>([]);
  const categories = useProductCategories();
  // 模板范围切换或重新打开时清空已选，避免跨范围带入上一次勾选。
  useEffect(() => {
    setSelected([]);
    setCategory(undefined);
    setPage(1);
  }, [scope]);
  const params: Sales.SkuQuery = {
    pageNum: page,
    pageSize: 15,
    categoryId: category,
    referenceSaleCurrency: currency,
  };
  const query = useQuery({
    queryKey: ['quotation-skus', scope, params],
    queryFn: () => listQuotationSkus(params, scope),
    retry: false,
  });
  const selectedCurrency = selected[0]?.referenceSaleCurrency;
  const categoryOptions = flattenCategoryOptions(categories.data ?? []);
  return (
    <ProductPicker
      title={
        replace
          ? t('quotation.replaceSkuTitle', '替换商品 SKU')
          : t('quotation.pickerTitle', '选取商品 SKU')
      }
      hint={`${t('quotation.pickerHint', '按分类查找，分别填写商品名称和 SKU。切换筛选条件或翻页会保留已选商品。')}${replace ? t('quotation.replaceHint', '选择一项替换当前商品。') : ''}`}
      currencyNote={
        currency
          ? t(
              'quotation.pickerQuoteCurrency',
              '本单使用 {currency}，只显示同币种的可报价 SKU。',
              { currency },
            )
          : t(
              'quotation.pickerFirstCurrency',
              '首个 SKU 确定本次选择币种，不同币种不能混选。',
            )
      }
      replace={replace}
      lockCurrency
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
          toggleSkuSelection(current, product as Sales.SkuOption, replace),
        )
      }
      onCancel={onCancel}
      onConfirm={() => onSelect(selected)}
      confirmLabel={
        replace
          ? t('quotation.confirmReplace', '确认替换')
          : t('quotation.addSelected', '添加所选')
      }
      note={selectedCurrency || undefined}
    />
  );
}
