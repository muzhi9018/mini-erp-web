import { PictureOutlined } from '@ant-design/icons';
import { Button, Input, Modal, Select } from 'antd';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { money } from '@/utils/money';
import { useStyles } from './style';
import { Paginator, QueryStatus } from './ui';

export type PickerProduct = Pick<
  Sales.SkuOption,
  | 'skuId'
  | 'productId'
  | 'productName'
  | 'code'
  | 'model'
  | 'specificationText'
  | 'unitName'
  | 'quantityScale'
  | 'stockQuantity'
  | 'images'
> & {
  referenceSalePrice?: number | null;
  referenceSaleCurrency?: Sales.Currency | null;
  categoryName?: string | null;
};

function PickerThumbnail({
  product,
  label,
}: {
  product: PickerProduct;
  label: string;
}) {
  const { styles } = useStyles();
  const t = useI18n();
  const candidates = [
    ...(product.images ?? [])
      .filter((image) => image.url && image.imageSource !== 'PRODUCT')
      .map((image) => ({ url: image.url as string, source: 'SKU' })),
    ...(product.images ?? [])
      .filter((image) => image.url && image.imageSource === 'PRODUCT')
      .map((image) => ({ url: image.url as string, source: 'PRODUCT' })),
    ...(product.images ?? [])
      .filter((image) => image.url && !image.imageSource)
      .map((image) => ({ url: image.url as string, source: 'PRODUCT' })),
  ];
  const [failed, setFailed] = useState<string[]>([]);
  const current = candidates.find((item) => !failed.includes(item.url));
  return (
    <span
      className={styles.pickerThumb}
      role="img"
      aria-label={`${label} · ${
        current
          ? current.source === 'SKU'
            ? t('quotation.sku', '商品/SKU', {})
            : t('quotation.productImage', '商品图片')
          : t('quotation.noImage', '暂无图片')
      }`}
      title={label}
    >
      {current ? (
        <img
          src={current.url}
          alt=""
          loading="lazy"
          onError={() =>
            setFailed((previous) =>
              previous.includes(current.url)
                ? previous
                : [...previous, current.url],
            )
          }
        />
      ) : (
        <span aria-hidden="true">
          <PictureOutlined />
          {t('quotation.noImage', '暂无图片')}
        </span>
      )}
    </span>
  );
}

export default function ProductPicker({
  open = true,
  title,
  hint,
  currencyNote,
  currency,
  replace = false,
  lockCurrency = false,
  products,
  total,
  page,
  onPageChange,
  pending,
  error,
  onRetry,
  categories,
  category,
  onCategoryChange,
  categoryDisabled,
  selected,
  onToggle,
  onCancel,
  onConfirm,
  note,
  confirmLabel,
}: {
  open?: boolean;
  title: string;
  hint?: string;
  currencyNote?: string;
  currency?: Sales.Currency;
  replace?: boolean;
  lockCurrency?: boolean;
  products: PickerProduct[];
  total: number;
  page: number;
  onPageChange: (page: number) => void;
  pending: boolean;
  error: unknown;
  onRetry: () => void;
  categories: { value: string; label: string }[];
  category?: string;
  onCategoryChange: (value?: string) => void;
  categoryDisabled?: boolean;
  selected: PickerProduct[];
  onToggle: (product: PickerProduct) => void;
  onCancel: () => void;
  onConfirm: () => void;
  note?: string;
  confirmLabel?: string;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  useRestoreFocus();
  const selectedCurrency = selected[0]?.referenceSaleCurrency;
  const reset = () => {
    onCategoryChange(undefined);
  };
  const incompatible = (product: PickerProduct) =>
    lockCurrency &&
    (product.referenceSalePrice == null ||
      product.referenceSaleCurrency == null ||
      (Boolean(selectedCurrency) &&
        !replace &&
        product.referenceSaleCurrency !== selectedCurrency));
  const orderNeedsPrice = (product: PickerProduct) =>
    !lockCurrency &&
    Boolean(currency) &&
    (product.referenceSalePrice == null ||
      product.referenceSaleCurrency !== currency);
  return (
    <Modal
      open={open}
      width={1200}
      style={{ top: 24, maxWidth: 'calc(100vw - 32px)', paddingBottom: 0 }}
      styles={{
        container: {
          display: 'flex',
          flexDirection: 'column',
          maxHeight: 'min(800px, calc(100dvh - 48px))',
          borderRadius: 14,
          overflow: 'hidden',
          padding: 0,
        },
        header: { padding: '18px 22px', margin: 0 },
        body: { overflowY: 'auto', minHeight: 0, padding: 22 },
        footer: { padding: '16px 22px', marginTop: 0 },
      }}
      title={title}
      className={styles.pickerModal}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span aria-live="polite" className={styles.pickerCount}>
            {t('quotation.selectedCount', '已选 {count} 项', {
              count: selected.length,
            })}
            {note ? ` · ${note}` : ''}
          </span>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('quotation.cancel', '取消')}</Button>
            <Button
              type="primary"
              disabled={!selected.length}
              onClick={onConfirm}
            >
              {confirmLabel ?? t('quotation.addSelected', '添加所选')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.pickerContent}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {[
            replace
              ? hint
              : t(
                  'quotation.independentSearchUnavailable',
                  '当前支持按商品分类筛选，商品名称与 SKU 编码独立筛选暂未开放；切换筛选条件或翻页会保留已选商品。',
                ),
            replace
              ? t(
                  'quotation.independentSearchUnavailable',
                  '当前支持按商品分类筛选，商品名称与 SKU 编码独立筛选暂未开放；切换筛选条件或翻页会保留已选商品。',
                )
              : undefined,
            currencyNote,
          ]
            .filter(Boolean)
            .join(' ')}
        </div>
        <div className={styles.pickerFilters}>
          <div className={styles.pickerField}>
            <span>{t('quotation.pickerCategoryColumn', '商品分类')}</span>
            <Select
              aria-label={t('quotation.category', '商品类目')}
              placeholder={t('quotation.allCategories', '全部分类')}
              options={categories}
              allowClear
              disabled={categoryDisabled}
              value={category}
              onChange={(value) => onCategoryChange(value)}
            />
          </div>
          <div className={styles.pickerField}>
            <span>{t('quotation.productName', '商品名称')}</span>
            <Input
              aria-label={t(
                'quotation.findProductName',
                '按商品名称筛选（暂不可用）',
              )}
              placeholder={t(
                'quotation.findProductName',
                '按商品名称筛选（暂不可用）',
              )}
              disabled
            />
          </div>
          <div className={styles.pickerField}>
            <span>{t('quotation.pickerSkuColumn', 'SKU')}</span>
            <Input
              aria-label={t(
                'quotation.findSkuCode',
                '按 SKU 编码筛选（暂不可用）',
              )}
              placeholder={t(
                'quotation.findSkuCode',
                '按 SKU 编码筛选（暂不可用）',
              )}
              disabled
            />
          </div>
          <Button onClick={reset}>{t('quotation.reset', '重置')}</Button>
        </div>
        {products.length ? (
          <>
            <div className={styles.pickerTableWrap}>
              <table className={`${styles.pickerTable} erp-table-sku`}>
                <thead>
                  <tr>
                    <th scope="col">{t('quotation.selection', '选择')}</th>
                    <th scope="col">
                      {t('quotation.productImage', '商品图片')}
                    </th>
                    <th scope="col">
                      {t('quotation.productName', '商品名称')}
                    </th>
                    <th scope="col">{t('quotation.pickerSkuColumn', 'SKU')}</th>
                    <th scope="col">
                      {t('quotation.pickerCategoryColumn', '商品分类')}
                    </th>
                    <th scope="col">{t('quotation.specification', '规格')}</th>
                    <th scope="col">
                      {t('quotation.referenceStock', '参考价 / 库存')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => {
                    const checked = selected.some(
                      (item) => String(item.skuId) === String(product.skuId),
                    );
                    const blocked = incompatible(product);
                    const needsPrice = orderNeedsPrice(product);
                    const price = money(
                      product.referenceSalePrice ?? undefined,
                      product.referenceSaleCurrency ?? undefined,
                    );
                    const label = t('quotation.selectSku', '选择 {name}', {
                      name: `${product.code} ${product.productName}`,
                    });
                    return (
                      <tr key={String(product.skuId)}>
                        <td>
                          <label className={styles.pickerChoice}>
                            <input
                              type={replace ? 'radio' : 'checkbox'}
                              name={replace ? 'picker-replace-sku' : undefined}
                              aria-label={label}
                              checked={checked}
                              disabled={blocked && !checked}
                              onChange={() => onToggle(product)}
                            />
                          </label>
                        </td>
                        <td>
                          <PickerThumbnail
                            product={product}
                            label={product.productName}
                          />
                        </td>
                        <td>
                          <strong title={product.productName}>
                            {product.productName}
                          </strong>
                        </td>
                        <td>
                          <span title={product.code}>{product.code}</span>
                        </td>
                        <td>
                          <span title={product.categoryName ?? undefined}>
                            {product.categoryName || '—'}
                          </span>
                        </td>
                        <td>
                          <span title={product.specificationText ?? undefined}>
                            {product.specificationText || '—'}
                          </span>
                        </td>
                        <td>
                          <span
                            title={`${price}${product.referenceSaleCurrency ? ` · ${product.referenceSaleCurrency}` : ''}`}
                          >
                            <strong>{price}</strong>
                            {product.referenceSaleCurrency &&
                              ` · ${product.referenceSaleCurrency}`}
                          </span>
                          {(blocked || needsPrice) && !checked && (
                            <span className={styles.pickerUnavailable}>
                              {needsPrice ||
                              product.referenceSalePrice == null ||
                              product.referenceSaleCurrency == null
                                ? t('quotation.needsPrice', '需补价')
                                : t('quotation.skuNotQuotable', '当前不可报价')}
                            </span>
                          )}
                          <small className={styles.pickerMeta}>
                            {t(
                              'quotation.pickerStockLine',
                              '库存 {stock} · 数量精度 {scale} 位 · {unit}',
                              {
                                stock:
                                  product.stockQuantity == null
                                    ? '—'
                                    : String(product.stockQuantity),
                                scale: product.quantityScale ?? 0,
                                unit: product.unitName ?? '—',
                              },
                            )}
                          </small>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginator page={page} total={total} onChange={onPageChange} />
          </>
        ) : (
          <QueryStatus
            pending={pending}
            error={error}
            retry={onRetry}
            empty={t('quotation.noSku', '没有符合条件的商品。')}
            emptyAction={
              <Button type="link" onClick={reset}>
                {t('quotation.reset', '重置')}
              </Button>
            }
          />
        )}
      </div>
    </Modal>
  );
}
