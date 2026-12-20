import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, Button, Checkbox, Input, Modal, Select } from 'antd';
import { useState } from 'react';
import { useFieldStyles } from '@/components/Field/index.style';
import { useProductCategories } from '@/pages/product-manager/useProductCategories';
import { flattenCategoryOptions } from '@/pages/product-manager/utils';
import {
  isSkuSelected,
  toggleSkuSelection,
} from '@/pages/sales-manager/shared/model';
import { listOrderSkus } from '@/services/sales/salesOrder';
import { useStyles } from '../shared/style';
import { GridTable, money, Paginator, QueryStatus } from '../shared/ui';
import { Thumbnail, useOrderText } from './shared';
import { useOrderStyles } from './style';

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
  const { styles } = useStyles();
  const { styles: fieldStyles } = useFieldStyles();
  const { styles: pickerStyles } = useOrderStyles();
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
    <Modal
      open
      width={1200}
      className={pickerStyles.picker}
      style={{ top: 24, maxWidth: 'calc(100vw - 32px)', paddingBottom: 0 }}
      styles={{
        container: {
          display: 'flex',
          flexDirection: 'column',
          maxHeight: 'min(800px, calc(100dvh - 48px))',
        },
        body: { overflowY: 'auto', minHeight: 0 },
      }}
      title={t('pickTitle')}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span aria-live="polite" className={styles.muted}>
            {t('selectedCount', { count: selected.length })}
            {missing > 0 && ` · ${t('priceMissingCount', { count: missing })}`}
          </span>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('cancel')}</Button>
            <Button
              type="primary"
              disabled={!selected.length}
              onClick={() => onSelect(selected)}
            >
              {t('addSelected')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="info" title={t('pickHint', { currency })} />
        <Alert
          showIcon
          type="warning"
          title={t('independentSearchUnavailable')}
        />
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          <Select
            className="min-w-[180px]"
            aria-label={t('category')}
            placeholder={t('allCategories')}
            options={categoryOptions}
            allowClear
            disabled={!hasPermission('product-manager:product-category:query')}
            value={category}
            onChange={(value) => {
              setCategory(value);
              setPage(1);
            }}
          />
          <Input
            className="w-full sm:w-[240px]"
            aria-label={t('findProductName')}
            placeholder={t('findProductName')}
            disabled
          />
          <Input
            className="w-full sm:w-[240px]"
            aria-label={t('findSkuCode')}
            placeholder={t('findSkuCode')}
            disabled
          />
          <Button
            onClick={() => {
              setCategory(undefined);
              setPage(1);
            }}
          >
            {t('reset')}
          </Button>
        </div>
        {query.data?.records.length ? (
          <>
            <div className="order-picker-table">
              <GridTable
                minimum={1080}
                alignRight={[6]}
                headers={[
                  t('selection'),
                  t('productImage'),
                  t('productName'),
                  t('sku'),
                  t('category'),
                  t('specification'),
                  t('referenceStock'),
                ]}
              >
                {query.data.records.map((product) => {
                  const checked = isSkuSelected(selected, product.skuId);
                  const incompatible =
                    product.referenceSalePrice == null ||
                    product.referenceSaleCurrency !== currency;
                  return (
                    <tr key={String(product.skuId)}>
                      <td>
                        <Checkbox
                          aria-label={t('selectSku', {
                            name: `${product.code} ${product.productName}`,
                          })}
                          checked={checked}
                          onChange={() =>
                            setSelected((current) =>
                              toggleSkuSelection(current, product),
                            )
                          }
                        />
                      </td>
                      <td>
                        <Thumbnail
                          images={product.images}
                          label={t('noImage')}
                          size={48}
                        />
                      </td>
                      <td>
                        <strong
                          title={product.productName}
                          className="block max-w-[220px] truncate"
                        >
                          {product.productName}
                        </strong>
                      </td>
                      <td className="font-mono">
                        <span title={product.code} className="block truncate">
                          {product.code}
                        </span>
                      </td>
                      <td>—</td>
                      <td>
                        <span
                          title={product.specificationText ?? ''}
                          className="block max-w-[280px] truncate"
                        >
                          {product.specificationText || '—'}
                        </span>
                      </td>
                      <td className="quote-right">
                        <strong>
                          {money(
                            product.referenceSalePrice,
                            product.referenceSaleCurrency ?? undefined,
                          )}
                        </strong>
                        {incompatible && (
                          <span className={`${fieldStyles.error} ml-2 text-xs`}>
                            {t('needsPrice')}
                          </span>
                        )}
                        <div className={`${styles.muted} order-stock`}>
                          {product.stockQuantity ?? '—'} {product.unitName} ·{' '}
                          {t('scale', { count: product.quantityScale ?? 0 })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </GridTable>
            </div>
            <Paginator
              page={page}
              total={query.data.total}
              onChange={setPage}
            />
          </>
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
            empty={t('noSku')}
          />
        )}
      </div>
    </Modal>
  );
}
