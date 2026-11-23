import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, Button, Checkbox, Modal, Select } from 'antd';
import { useState } from 'react';
import { flattenCategories } from '@/pages/product-manager/utils';
import { listCategories } from '@/services/product/category';
import { listQuotationSkus } from '@/services/sales/quotation';
import { useStyles } from './style';
import {
  currencies,
  GridTable,
  money,
  Paginator,
  ProductLabel,
  pageSize,
  QueryStatus,
  Search,
  useSearch,
  useText,
} from './ui';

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
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const search = useSearch();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string>();
  const [currencyFilter, setCurrencyFilter] = useState<Sales.Currency>();
  const [spec, setSpec] = useState<string>();
  const [selected, setSelected] = useState<Sales.SkuOption[]>([]);
  const selectedCurrency = selected[0]?.referenceSaleCurrency;
  const categories = useQuery({
    queryKey: ['productCategories'],
    queryFn: listCategories,
    enabled: hasPermission('product-manager:product-category:query'),
  });
  const broadParams: Sales.SkuQuery = {
    pageNum: page,
    pageSize,
    keyword: search.keyword || undefined,
    categoryId: category,
    referenceSaleCurrency: currency ?? currencyFilter,
  };
  const available = useQuery({
    queryKey: ['quotation-skus', scope, broadParams],
    queryFn: () => listQuotationSkus(broadParams, scope),
    retry: false,
  });
  const [specId, specValueId] = spec?.split('/') ?? [];
  const filteredParams: Sales.SkuQuery = {
    ...broadParams,
    specs: specId && specValueId ? [{ specId, specValueId }] : undefined,
  };
  const filtered = useQuery({
    queryKey: ['quotation-skus', scope, filteredParams],
    queryFn: () => listQuotationSkus(filteredParams, scope),
    enabled: Boolean(spec),
    retry: false,
  });
  const query = spec ? filtered : available;
  const specs = new Map<string, string>();
  for (const row of available.data?.records ?? []) {
    for (const value of row.specs ?? []) {
      const label =
        value.textValue ??
        [value.numberValue, value.unitName]
          .filter((part) => part != null)
          .join(' ');
      specs.set(
        `${value.specId}/${value.specValueId}`,
        `${value.specName} · ${label}`,
      );
    }
  }
  const categoryOptions = flattenCategories(categories.data ?? []).map(
    ({ category, path }) => ({ value: String(category.id), label: path }),
  );
  const select = (product: Sales.SkuOption) => {
    const current = selected.some(
      (row) => String(row.skuId) === String(product.skuId),
    );
    if (current)
      setSelected(
        selected.filter((row) => String(row.skuId) !== String(product.skuId)),
      );
    else setSelected(replace ? [product] : [...selected, product]);
  };
  const rows = query.data?.records ?? [];
  return (
    <Modal
      open
      title={t(replace ? 'replaceSku' : 'skuPickerTitle')}
      width={850}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span aria-live="polite" className={styles.muted}>
            {t('selected', { count: selected.length })}
            {selectedCurrency && ` · ${selectedCurrency}`}
          </span>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('cancel')}</Button>
            <Button
              type="primary"
              disabled={!selected.length}
              onClick={() => onSelect(selected)}
            >
              {t(replace ? 'confirmReplace' : 'addSelected')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        {currency && (
          <Alert
            type="info"
            title={t('currencyFilter', { currency })}
            showIcon
          />
        )}
        <div className="flex flex-wrap gap-2.5">
          <Search
            label={t('findSku')}
            value={search.value}
            onChange={(value) => {
              search.setValue(value);
              setPage(1);
            }}
          />
          {categoryOptions.length > 0 && (
            <Select
              className="min-w-[125px]"
              aria-label={t('category')}
              placeholder={t('categories')}
              options={categoryOptions}
              allowClear
              value={category}
              onChange={(value) => {
                setCategory(value);
                setSpec(undefined);
                setPage(1);
              }}
            />
          )}
          <Select
            className="min-w-[130px]"
            aria-label={t('specs')}
            placeholder={t('allSpecs')}
            options={[...specs].map(([value, label]) => ({ value, label }))}
            allowClear
            value={spec}
            onChange={(value) => {
              setSpec(value);
              setPage(1);
            }}
          />
          <Select
            className="min-w-[140px]"
            aria-label={t('currency')}
            placeholder={t('allCurrency')}
            options={currencies.map((value) => ({ value, label: value }))}
            disabled={Boolean(currency)}
            allowClear={!currency}
            value={currency ?? currencyFilter}
            onChange={(value) => {
              setCurrencyFilter(value);
              setPage(1);
            }}
          />
        </div>
        {rows.length ? (
          <div>
            <GridTable
              minimum={620}
              headers={[
                t('selection'),
                t('sku'),
                t('unitPrecision'),
                t('referencePrice'),
              ]}
              alignRight={[3]}
            >
              {rows.map((product) => {
                const label = t('selectSku', {
                  name: `${product.code} ${product.productName}`,
                });
                const checked = selected.some(
                  (row) => String(row.skuId) === String(product.skuId),
                );
                return (
                  <tr key={String(product.skuId)}>
                    <td>
                      {replace ? (
                        <input
                          type="radio"
                          name="replacement-sku"
                          aria-label={label}
                          checked={checked}
                          onChange={() => select(product)}
                        />
                      ) : (
                        <Checkbox
                          aria-label={label}
                          checked={checked}
                          disabled={Boolean(
                            selectedCurrency &&
                              product.referenceSaleCurrency !==
                                selectedCurrency,
                          )}
                          onChange={() => select(product)}
                        />
                      )}
                    </td>
                    <td>
                      <ProductLabel
                        name={product.productName}
                        code={product.code}
                        model={product.model}
                        specification={product.specificationText}
                      />
                    </td>
                    <td>
                      {product.unitName}
                      <div className={styles.muted}>
                        {product.quantityScale
                          ? t('scale', { count: product.quantityScale })
                          : t('integer')}
                      </div>
                    </td>
                    <td className="quote-right">
                      <strong>
                        {money(
                          product.referenceSalePrice,
                          product.referenceSaleCurrency,
                        )}
                      </strong>
                      <div className={styles.amountCaption}>
                        {product.referenceSaleCurrency}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </GridTable>
            <Paginator
              page={page}
              total={query.data?.total ?? 0}
              onChange={setPage}
            />
          </div>
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
            empty={t('noSkus')}
          />
        )}
      </div>
    </Modal>
  );
}
