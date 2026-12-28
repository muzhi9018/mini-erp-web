import { Button, Input, Select, Space } from 'antd';
import { useRef } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { currencySymbol, money } from '../../shared/ui';
import {
  type DiscountError,
  type DiscountInput,
  lineCalc,
  lineError,
  type OrderRow,
} from '../model';
import SkuSelect from '../SkuSelect';
import { Thumbnail } from '../shared';
import { useOrderStyles } from '../style';

export function formatDiscountError(
  error: DiscountError | undefined,
  maxAmount: string | undefined,
  currency: Sales.Currency,
  t: ReturnType<typeof useI18n>,
) {
  if (error === 'foldInvalid') {
    return t('order.discountFoldInvalid', '折扣须为 0～10 折，最多三位小数。');
  }
  if (error === 'fixedInvalid') {
    if (maxAmount !== undefined) {
      return t(
        'order.discountAmountRangeInvalid',
        '金额须为 {min}～{max}，最多两位小数。',
        {
          min: money('0.00', currency),
          max: money(maxAmount, currency),
        },
      );
    }
    return t('order.discountAmountInvalid', '优惠后金额须非负，最多两位小数。');
  }
  return undefined;
}

export function CompactDiscountControl({
  id,
  value,
  currency,
  modeLabel,
  valueLabel,
  error,
  onChange,
}: {
  id?: string;
  value: DiscountInput;
  currency: Sales.Currency;
  modeLabel?: string;
  valueLabel: string;
  error?: string;
  onChange: (next: DiscountInput) => void;
}) {
  const t = useI18n();
  const { styles } = useOrderStyles();
  const symbol = currencySymbol(currency) ?? currency;
  const isNone = value.mode === 'none';
  return (
    <Space.Compact block className={styles.compactControl}>
      <Select
        id={id}
        aria-label={modeLabel}
        style={
          isNone
            ? { width: '100%', flex: 1 }
            : { width: 116, flex: '0 0 116px' }
        }
        popupMatchSelectWidth={false}
        value={value.mode}
        options={[
          { value: 'none', label: t('order.discountNone', '无优惠') },
          { value: 'fold', label: t('order.discountFold', '优惠折扣') },
          { value: 'fixed', label: t('order.discountFixed', '优惠后金额') },
        ]}
        onChange={(mode: DiscountInput['mode']) =>
          onChange({ mode, value: '' })
        }
      />
      {value.mode === 'fold' && (
        <Input
          aria-label={valueLabel}
          style={{ flex: 1, minWidth: 0 }}
          inputMode="decimal"
          maxLength={6}
          status={error ? 'error' : undefined}
          value={value.value}
          suffix={t('order.foldUnit', '折')}
          placeholder={t('order.foldPlaceholder', '如 9.5')}
          onChange={(event) =>
            onChange({ ...value, value: event.target.value })
          }
        />
      )}
      {value.mode === 'fixed' && (
        <Input
          aria-label={valueLabel}
          style={{ flex: 1, minWidth: 0 }}
          inputMode="decimal"
          maxLength={17}
          status={error ? 'error' : undefined}
          value={value.value}
          prefix={symbol}
          placeholder={t('order.fixedAmountPlaceholder', '请输入金额')}
          onChange={(event) =>
            onChange({ ...value, value: event.target.value })
          }
        />
      )}
    </Space.Compact>
  );
}

export function GoodsEditor({
  rows,
  currency,
  onUpdate,
  onRemove,
  readOnly = false,
  amounts,
  originals,
}: {
  rows: OrderRow[];
  currency: Sales.Currency;
  onUpdate?: (index: number, patch: Partial<OrderRow>) => void;
  onRemove?: (index: number) => void;
  readOnly?: boolean;
  amounts?: number[];
  originals?: number[];
}) {
  const t = useI18n();
  const { styles } = useOrderStyles();
  const symbol = currencySymbol(currency) ?? currency;
  return (
    <div className={styles.goods}>
      <div className="order-head" aria-hidden="true">
        <span className="order-product-head">
          {t('order.productInfo', '商品信息')}
        </span>
        <span>{t('order.skuSpecification', '规格 / SKU')}</span>
        <span>{t('order.quantity', '数量')}</span>
        <span>
          {t('order.unitPrice', '成交单价')} ({currency})
        </span>
        <span>{t('order.discount', '优惠')}</span>
        <span className="order-subtotal-head">
          {t('order.subtotal', '小计')}
        </span>
        <span>{t('order.actions', '操作')}</span>
      </div>
      {rows.map((row, index) => {
        const update = (patch: Partial<OrderRow>) => onUpdate?.(index, patch);
        const invalid = lineError(row);
        const calc = readOnly ? undefined : lineCalc(row);
        const discountError = readOnly
          ? undefined
          : formatDiscountError(calc?.error, calc?.original, currency, t);
        const dealValue = readOnly
          ? amounts?.[index]
          : invalid === 'quantity'
            ? undefined
            : calc?.amount;
        const originalValue = readOnly ? originals?.[index] : calc?.original;
        const showOriginal = readOnly
          ? originalValue != null &&
            dealValue != null &&
            Number(originalValue) > Number(dealValue)
          : Boolean(
              calc?.saved &&
                calc.saved !== '0.00' &&
                calc.original !== undefined,
            );
        return (
          <div className="order-row" key={row.key}>
            <div className="order-image">
              <Thumbnail
                images={row.source === 'SKU' ? row.images : undefined}
                label={row.productName || t('order.noImage', '暂无图片')}
                size={108}
              />
            </div>
            <div className="order-product">
              {readOnly || row.source === 'SKU' ? (
                <strong>{row.productName}</strong>
              ) : (
                <Input
                  aria-label={t('order.productName', '商品名称')}
                  placeholder={t('order.productName', '商品名称')}
                  maxLength={256}
                  value={row.productName}
                  onChange={(event) =>
                    update({ productName: event.target.value })
                  }
                />
              )}
              <small>
                {row.source === 'SKU'
                  ? t('order.systemItem', '系统商品')
                  : t('order.manualItem', '手动录入')}{' '}
                · {row.code || '—'}
              </small>
              {row.source === 'SKU' && (
                <small>
                  {t('order.snapshotVersion', '商品 V{product} / SKU V{sku}', {
                    product: row.productVersion ?? '—',
                    sku: row.skuVersion ?? '—',
                  })}{' '}
                  ·{' '}
                  {t('order.scale', '精度 {count} 位', {
                    count: row.quantityScale,
                  })}
                </small>
              )}
              {invalid === 'name' && (
                <small className="order-error">
                  {t(
                    'order.manualNameRequired',
                    '第 {line} 行请填写商品名称。',
                    { line: index + 1 },
                  )}
                </small>
              )}
            </div>
            <div className="order-spec">
              <span className="order-label">
                {t('order.skuSpecification', '规格 / SKU')}
              </span>
              {readOnly ? (
                <span>{row.specification || '—'}</span>
              ) : row.source === 'SKU' ? (
                <SkuSelect row={row} currency={currency} onChange={update} />
              ) : (
                <Input
                  aria-label={t('order.specification', '规格')}
                  placeholder={t('order.specification', '规格')}
                  maxLength={512}
                  value={row.specification ?? ''}
                  onChange={(event) =>
                    update({ specification: event.target.value })
                  }
                />
              )}
            </div>
            <div className="order-quantity">
              <span className="order-label">{t('order.quantity', '数量')}</span>
              <div className="flex min-w-0 items-center gap-1">
                {readOnly ? (
                  <span>{row.quantity}</span>
                ) : (
                  <Input
                    aria-label={t('order.quantity', '数量')}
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
                    aria-label={t('order.unit', '单位')}
                    placeholder={t('order.unit', '单位')}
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
                  {t(
                    'order.quantityScaleHint',
                    '数量最多 {count} 位小数，请修正；原数量已保留。',
                    { count: row.quantityScale },
                  )}
                </small>
              )}
            </div>
            <div className="order-price">
              <span className="order-label">
                {t('order.unitPrice', '成交单价')} ({currency})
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
                  {t('order.reference', '参考')}{' '}
                  {money(row.reference, row.referenceCurrency ?? undefined)}
                </small>
              )}
              {row.unitPrice === '' && row.priceEdited && (
                <small className="order-error">
                  {t('order.priceRequired', '请填写本单成交价')}
                </small>
              )}
            </div>
            <div className="order-discount">
              <span className="order-label">{t('order.discount', '优惠')}</span>
              {readOnly ? (
                <span className="order-discount-readonly">
                  {row.discountText || '—'}
                </span>
              ) : (
                <>
                  <CompactDiscountControl
                    value={row.discount}
                    currency={currency}
                    modeLabel={t(
                      'order.lineDiscountMode',
                      '第 {line} 行优惠方式',
                      { line: index + 1 },
                    )}
                    valueLabel={t(
                      'order.lineDiscountValue',
                      '第 {line} 行优惠值',
                      { line: index + 1 },
                    )}
                    error={discountError}
                    onChange={(discount) => update({ discount })}
                  />
                  {discountError && (
                    <small role="alert" className="order-error">
                      {discountError}
                    </small>
                  )}
                </>
              )}
            </div>
            <div className="order-subtotal">
              <span className="order-label">{t('order.subtotal', '小计')}</span>
              <strong>{money(dealValue, currency)}</strong>
              {showOriginal && (
                <small className="order-orig">
                  {t('order.originalShort', '原价 {amount}', {
                    amount: money(originalValue, currency),
                  })}
                </small>
              )}
            </div>
            <div className="order-remove">
              {!readOnly && (
                <Button type="link" danger onClick={() => onRemove?.(index)}>
                  {t('order.remove', '移除')}
                </Button>
              )}
            </div>
            <div className="order-remark">
              <label className="sr-only" htmlFor={`remark-${row.key}`}>
                {t('order.lineRemark', '行备注')}
              </label>
              {readOnly ? (
                <span>{row.remark || '—'}</span>
              ) : (
                <Input
                  id={`remark-${row.key}`}
                  placeholder={t('order.lineRemark', '行备注')}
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
  const t = useI18n();
  const ref = useRef<import('antd').InputRef>(null);
  return (
    <div className="order-price-input">
      <Input
        ref={ref}
        aria-label={t('order.unitPrice', '成交单价')}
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
              aria-label={t('order.clearPrice', '清空成交单价')}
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
