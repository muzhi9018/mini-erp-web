import { PictureOutlined } from '@ant-design/icons';
import { Button, Input, Modal, Select } from 'antd';
import { useState } from 'react';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { money } from '@/utils/money';
import { useStyles } from './style';
import { Paginator, QueryStatus, useText } from './ui';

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
  const t = useText();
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
            ? t('sku', {})
            : t('productImage')
          : t('noImage')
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
          {t('noImage')}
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
  const t = useText();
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
            {t('selectedCount', { count: selected.length })}
            {note ? ` · ${note}` : ''}
          </span>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('cancel')}</Button>
            <Button
              type="primary"
              disabled={!selected.length}
              onClick={onConfirm}
            >
              {confirmLabel ?? t('addSelected')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.pickerContent}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {[
            replace ? hint : t('independentSearchUnavailable'),
            replace ? t('independentSearchUnavailable') : undefined,
            currencyNote,
          ]
            .filter(Boolean)
            .join(' ')}
        </div>
        <div className={styles.pickerFilters}>
          <div className={styles.pickerField}>
            <span>{t('pickerCategoryColumn')}</span>
            <Select
              aria-label={t('category')}
              placeholder={t('allCategories')}
              options={categories}
              allowClear
              disabled={categoryDisabled}
              value={category}
              onChange={(value) => onCategoryChange(value)}
            />
          </div>
          <div className={styles.pickerField}>
            <span>{t('productName')}</span>
            <Input
              aria-label={t('findProductName')}
              placeholder={t('findProductName')}
              disabled
            />
          </div>
          <div className={styles.pickerField}>
            <span>{t('pickerSkuColumn')}</span>
            <Input
              aria-label={t('findSkuCode')}
              placeholder={t('findSkuCode')}
              disabled
            />
          </div>
          <Button onClick={reset}>{t('reset')}</Button>
        </div>
        {products.length ? (
          <>
            <div className={styles.pickerTableWrap}>
              <table className={styles.pickerTable}>
                <thead>
                  <tr>
                    <th scope="col">{t('selection')}</th>
                    <th scope="col">{t('productImage')}</th>
                    <th scope="col">{t('productName')}</th>
                    <th scope="col">{t('pickerSkuColumn')}</th>
                    <th scope="col">{t('pickerCategoryColumn')}</th>
                    <th scope="col">{t('specification')}</th>
                    <th scope="col">{t('referenceStock')}</th>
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
                    const label = t('selectSku', {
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
                              {t(
                                needsPrice ||
                                  product.referenceSalePrice == null ||
                                  product.referenceSaleCurrency == null
                                  ? 'needsPrice'
                                  : 'skuNotQuotable',
                              )}
                            </span>
                          )}
                          <small className={styles.pickerMeta}>
                            {t('pickerStockLine', {
                              stock:
                                product.stockQuantity == null
                                  ? '—'
                                  : String(product.stockQuantity),
                              scale: product.quantityScale ?? 0,
                              unit: product.unitName ?? '—',
                            })}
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
            empty={t('noSku')}
            emptyAction={
              <Button type="link" onClick={reset}>
                {t('reset')}
              </Button>
            }
          />
        )}
      </div>
    </Modal>
  );
}
