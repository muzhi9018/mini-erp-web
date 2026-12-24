import { Button, Input } from 'antd';
import { useRef } from 'react';
import { currencySymbol, money } from '../../shared/ui';
import { lineAmount, lineError, type OrderRow } from '../model';
import SkuSelect from '../SkuSelect';
import { Thumbnail, useOrderText } from '../shared';
import { useOrderStyles } from '../style';

export function GoodsEditor({
  rows,
  currency,
  onUpdate,
  onRemove,
  readOnly = false,
  amounts,
}: {
  rows: OrderRow[];
  currency: Sales.Currency;
  onUpdate?: (index: number, patch: Partial<OrderRow>) => void;
  onRemove?: (index: number) => void;
  readOnly?: boolean;
  amounts?: number[];
}) {
  const t = useOrderText();
  const { styles } = useOrderStyles();
  const symbol = currencySymbol(currency) ?? currency;
  return (
    <div className={styles.goods}>
      <div className="order-head" aria-hidden="true">
        <span className="order-product-head">{t('productInfo')}</span>
        <span>{t('skuSpecification')}</span>
        <span>{t('quantity')}</span>
        <span>
          {t('unitPrice')} ({currency})
        </span>
        <span>{t('subtotal')}</span>
        <span>{t('actions')}</span>
      </div>
      {rows.map((row, index) => {
        const update = (patch: Partial<OrderRow>) => onUpdate?.(index, patch);
        const invalid = lineError(row);
        return (
          <div className="order-row" key={row.key}>
            <div className="order-image">
              <Thumbnail
                images={row.source === 'SKU' ? row.images : undefined}
                label={row.productName || t('noImage')}
                size={120}
              />
            </div>
            <div className="order-product">
              {readOnly || row.source === 'SKU' ? (
                <strong>{row.productName}</strong>
              ) : (
                <Input
                  aria-label={t('productName')}
                  placeholder={t('productName')}
                  maxLength={256}
                  value={row.productName}
                  onChange={(event) =>
                    update({ productName: event.target.value })
                  }
                />
              )}
              <small>
                {t(row.source === 'SKU' ? 'systemItem' : 'manualItem')} ·{' '}
                {row.code || '—'}
              </small>
              {row.source === 'SKU' && (
                <small>
                  {t('snapshotVersion', {
                    product: row.productVersion ?? '—',
                    sku: row.skuVersion ?? '—',
                  })}{' '}
                  · {t('scale', { count: row.quantityScale })}
                </small>
              )}
              {invalid === 'name' && (
                <small className="order-error">
                  {t('manualNameRequired', { line: index + 1 })}
                </small>
              )}
            </div>
            <div className="order-spec">
              <span className="order-label">{t('skuSpecification')}</span>
              {readOnly ? (
                <span>{row.specification || '—'}</span>
              ) : row.source === 'SKU' ? (
                <SkuSelect row={row} currency={currency} onChange={update} />
              ) : (
                <Input
                  aria-label={t('specification')}
                  placeholder={t('specification')}
                  maxLength={512}
                  value={row.specification ?? ''}
                  onChange={(event) =>
                    update({ specification: event.target.value })
                  }
                />
              )}
            </div>
            <div className="order-quantity">
              <span className="order-label">{t('quantity')}</span>
              <div className="flex min-w-0 items-center gap-1">
                {readOnly ? (
                  <span>{row.quantity}</span>
                ) : (
                  <Input
                    aria-label={t('quantity')}
                    inputMode="decimal"
                    status={invalid === 'quantity' ? 'error' : undefined}
                    value={row.quantity}
                    onChange={(event) =>
                      update({ quantity: event.target.value })
                    }
                  />
                )}
                {!readOnly && row.source === 'MANUAL' ? (
                  <Input
                    aria-label={t('unit')}
                    placeholder={t('unit')}
                    maxLength={32}
                    value={row.unitName ?? ''}
                    onChange={(event) =>
                      update({ unitName: event.target.value })
                    }
                  />
                ) : (
                  <span>{row.unitName}</span>
                )}
              </div>
              {invalid === 'quantity' && (
                <small role="alert" className="order-error">
                  {t('quantityScaleHint', { count: row.quantityScale })}
                </small>
              )}
            </div>
            <div className="order-price">
              <span className="order-label">
                {t('unitPrice')} ({currency})
              </span>
              {readOnly ? (
                <span>{money(row.unitPrice, currency)}</span>
              ) : (
                <PriceInput
                  row={row}
                  symbol={symbol}
                  onChange={(unitPrice) =>
                    update({ unitPrice, priceEdited: true })
                  }
                />
              )}
              {row.reference != null && (
                <small>
                  {t('reference')}{' '}
                  {money(row.reference, row.referenceCurrency ?? undefined)}
                </small>
              )}
              {row.unitPrice === '' && row.priceEdited && (
                <small className="order-error">{t('priceRequired')}</small>
              )}
            </div>
            <div className="order-subtotal">
              <span className="order-label">{t('subtotal')}</span>
              <strong>
                {money(
                  amounts?.[index] ??
                    (invalid === 'quantity' ? undefined : lineAmount(row)),
                  currency,
                )}
              </strong>
              {row.discountText && (
                <small>
                  {t('lineDiscountLabel')} {row.discountText}
                </small>
              )}
            </div>
            <div className="order-remove">
              {!readOnly && (
                <Button type="link" danger onClick={() => onRemove?.(index)}>
                  {t('remove')}
                </Button>
              )}
            </div>
            <div className="order-remark">
              <label className="sr-only" htmlFor={`remark-${row.key}`}>
                {t('lineRemark')}
              </label>
              {readOnly ? (
                <span>{row.remark || '—'}</span>
              ) : (
                <Input
                  id={`remark-${row.key}`}
                  placeholder={t('lineRemark')}
                  maxLength={1024}
                  value={row.remark}
                  onChange={(event) => update({ remark: event.target.value })}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PriceInput({
  row,
  symbol,
  onChange,
}: {
  row: OrderRow;
  symbol: string;
  onChange: (value: string) => void;
}) {
  const t = useOrderText();
  const ref = useRef<import('antd').InputRef>(null);
  return (
    <div className="order-price-input">
      <Input
        ref={ref}
        aria-label={t('unitPrice')}
        inputMode="decimal"
        prefix={symbol}
        value={row.unitPrice}
        status={
          row.priceEdited && lineError(row) === 'price' ? 'error' : undefined
        }
        onChange={(event) => onChange(event.target.value)}
        suffix={
          row.unitPrice !== '' ? (
            <button
              type="button"
              aria-label={t('clearPrice')}
              onClick={() => {
                onChange('');
                ref.current?.focus();
              }}
            >
              ×
            </button>
          ) : undefined
        }
      />
    </div>
  );
}
