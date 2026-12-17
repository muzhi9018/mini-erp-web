import { useMutation, useQuery } from '@tanstack/react-query';
import { history, useSearchParams } from '@umijs/max';
import { Alert, App, Button, Input, Select, Space } from 'antd';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { getQuotation } from '@/services/sales/quotation';
import { createOrder, getOrderOwnership } from '@/services/sales/salesOrder';
import { createUuidV4 } from '@/utils/uuid';
import { useStyles } from '../../shared/style';
import {
  currencySymbol,
  errorMessage,
  Field,
  money,
  Panel,
  QueryStatus,
} from '../../shared/ui';
import {
  invoiceTotals,
  lineAmount,
  lineError,
  type OrderRow,
  orderTotals,
  switchSku,
  toOrderForm,
} from '../model';
import SkuPicker from '../SkuPicker';
import SkuSelect from '../SkuSelect';
import { orderDetailPath, orderPath, Thumbnail, useOrderText } from '../shared';
import { useOrderStyles } from '../style';

type Draft = {
  customerName: string;
  contactName: string;
  contactPhone: string;
  shippingRecipient: string;
  shippingPhone: string;
  shippingAddress: string;
  remark: string;
  currency: Sales.Currency;
  paymentMethod: Sales.PaymentMethod;
  invoiceType: Sales.InvoiceType;
  taxRate: string;
  taxAmount: string;
  rows: OrderRow[];
};

const emptyDraft: Draft = {
  customerName: '',
  contactName: '',
  contactPhone: '',
  shippingRecipient: '',
  shippingPhone: '',
  shippingAddress: '',
  remark: '',
  currency: 'CNY',
  paymentMethod: 'DEPOSIT_BALANCE',
  invoiceType: 'NONE',
  taxRate: '',
  taxAmount: '',
  rows: [],
};

let rowKey = 0;
function skuRow(
  product: Sales.OrderSkuOption,
  currency: Sales.Currency,
): OrderRow {
  return switchSku(
    {
      key: String(++rowKey),
      source: 'SKU',
      productName: '',
      quantityScale: 0,
      quantity: '1',
      unitPrice: '',
      remark: '',
    },
    product,
    currency,
  );
}

function manualRow(): OrderRow {
  return {
    key: String(++rowKey),
    source: 'MANUAL',
    productName: '',
    specification: '',
    unitName: '',
    quantityScale: 6,
    quantity: '1',
    unitPrice: '',
    remark: '',
  };
}

export default function CreateOrder() {
  const t = useOrderText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [searchParams] = useSearchParams();
  const quotationId = searchParams.get('quotationId') ?? undefined;
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [dirty, setDirty] = useState(false);
  const [picking, setPicking] = useState(false);
  const pickerTrigger = useRef<HTMLElement>(null);
  const pickerHeader = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  useEffect(() => {
    if (!picking && pickerTrigger.current) {
      const trigger = pickerTrigger.current?.isConnected
        ? pickerTrigger.current
        : pickerHeader.current;
      trigger?.focus();
    }
  }, [picking]);
  const [error, setError] = useState<string>();
  const [uncertain, setUncertain] = useState(false);
  const submitted = useRef<Sales.OrderForm | undefined>(undefined);
  const ownership = useQuery({
    queryKey: ['order-ownership'],
    queryFn: getOrderOwnership,
    retry: false,
  });
  const initialized = useRef<string | undefined>(undefined);
  const quoteQuery = useQuery({
    queryKey: ['order-quotation', quotationId],
    queryFn: () => getQuotation(quotationId as string),
    enabled: Boolean(quotationId),
    retry: false,
    gcTime: 0,
  });
  const quote = quoteQuery.data;
  useEffect(() => {
    if (!quote || initialized.current === String(quote.id)) return;
    initialized.current = String(quote.id);
    setDraft((current) => ({
      ...current,
      currency: quote.currency,
      customerName: quote.customerName ?? '',
      contactName: quote.contactName ?? '',
      contactPhone: quote.contactPhone ?? '',
      shippingRecipient: quote.contactName ?? '',
      shippingPhone: quote.contactPhone ?? '',
      shippingAddress: quote.shippingAddress ?? '',
      remark: quote.remark ?? '',
    }));
  }, [quote]);
  const mutation = useMutation({
    mutationFn: createOrder,
    retry: false,
    onSettled: () => {
      submitting.current = false;
    },
    onSuccess: (order) => {
      allowNavigation();
      message.success(t('orderCreated'));
      history.replace(orderDetailPath(order.id));
    },
    onError: (cause) => {
      setError(errorMessage(cause, t('saveFailed')));
      const unknown =
        !(cause instanceof Error) || cause.name !== 'BusinessError';
      setUncertain(unknown);
      if (!unknown && quotationId) void quoteQuery.refetch();
    },
  });
  const allowNavigation = useUnsavedChanges(
    dirty || mutation.isPending || uncertain,
    undefined,
    mutation.isPending,
  );
  const update = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
    setError(undefined);
  };
  const updateRow = (index: number, patch: Partial<OrderRow>) => {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row, position) =>
        position === index ? { ...row, ...patch } : row,
      ),
    }));
    setDirty(true);
    setError(undefined);
  };
  const directTotals = orderTotals(
    draft.rows,
    draft.invoiceType,
    draft.taxRate,
    draft.taxAmount,
  );
  const quoteTotals = quote
    ? invoiceTotals(
        String(quote.totalAmount),
        draft.invoiceType,
        draft.taxRate,
        draft.taxAmount,
      )
    : undefined;
  const totals = quote ? quoteTotals : directTotals;
  const saleReady = quote
    ? true
    : draft.rows.length > 0 &&
      draft.rows.every((row) => lineAmount(row) !== undefined);
  const amount = (value?: string) =>
    saleReady ? money(value, draft.currency) : '—';
  const changeCurrency = (next: Sales.Currency) => {
    if (next === draft.currency) return;
    if (!draft.rows.length) {
      update({ currency: next });
      return;
    }
    modal.confirm({
      title: t('currencyConfirm'),
      content: t('currencyConfirmHint'),
      okText: t('confirm'),
      cancelText: t('cancel'),
      onOk: () =>
        update({
          currency: next,
          rows: draft.rows.map((row) => ({
            ...row,
            unitPrice: '',
            priceEdited: false,
          })),
        }),
    });
  };
  const changeInvoice = (next: Sales.InvoiceType) => {
    if (next === draft.invoiceType) return;
    const apply = () =>
      update({ invoiceType: next, taxRate: '', taxAmount: '' });
    if (draft.taxRate !== '' || draft.taxAmount !== '') {
      modal.confirm({
        title: t('invoiceChangeConfirm'),
        content: t('invoiceChangeHint'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: apply,
      });
    } else apply();
  };
  const submit = () => {
    if (submitting.current || mutation.isPending) return;
    if (uncertain && submitted.current) {
      submitting.current = true;
      mutation.mutate(submitted.current);
      return;
    }
    if (!ownership.data || ownership.isError) return;
    const customerName = draft.customerName.trim();
    if (!quote) {
      if (!draft.rows.length) {
        setError(t('goodsRequired'));
        return;
      }
      for (let index = 0; index < draft.rows.length; index++) {
        const invalid = lineError(draft.rows[index]);
        if (invalid) {
          setError(
            t(
              invalid === 'name'
                ? 'manualNameRequired'
                : invalid === 'price'
                  ? 'priceRequired'
                  : invalid === 'precision'
                    ? 'decimalPrecisionInvalid'
                    : 'quantityInvalid',
              { line: index + 1 },
            ),
          );
          return;
        }
      }
      if (!directTotals.valid) {
        setError(t('totalsInvalid'));
        return;
      }
    } else if (!quoteTotals?.valid) {
      setError(t('totalsInvalid'));
      return;
    }
    let requestId: string;
    try {
      requestId = createUuidV4();
    } catch {
      setError(t('secureRandomUnavailable'));
      return;
    }
    const form: Sales.OrderForm = {
      requestId,
      ...(quote
        ? { quotationId: quote.id, quotationVersion: quote.version }
        : { currency: draft.currency, items: toOrderForm(draft.rows) }),
      paymentMethod: draft.paymentMethod,
      invoiceType: draft.invoiceType,
      ...(draft.invoiceType === 'TAX_RATE'
        ? { taxRate: Number(draft.taxRate) }
        : draft.invoiceType === 'TAX_AMOUNT'
          ? { taxAmount: Number(draft.taxAmount) }
          : {}),
      customerName,
      contactName: draft.contactName.trim(),
      contactPhone: draft.contactPhone.trim(),
      shippingRecipient: draft.shippingRecipient.trim() || null,
      shippingPhone: draft.shippingPhone.trim() || null,
      shippingAddress: draft.shippingAddress.trim(),
      remark: draft.remark.trim(),
    };
    submitting.current = true;
    submitted.current = form;
    mutation.mutate(form);
  };
  const quotePending = Boolean(quotationId) && quoteQuery.isPending;
  const blocked =
    quotePending || Boolean(quoteQuery.error) || Boolean(quote?.orderGenerated);
  return (
    <WorkspacePage
      title={t('newOrder')}
      subtitle={
        quote
          ? t('quotationIntro', { number: quote.quoteNumber })
          : t('newOrderIntro')
      }
      actions={
        <>
          <Button onClick={() => history.push(orderPath)}>{t('cancel')}</Button>
          <Button
            type="primary"
            loading={mutation.isPending}
            disabled={
              !uncertain &&
              (blocked || ownership.isPending || ownership.isError)
            }
            onClick={submit}
          >
            {t(uncertain ? 'retrySubmission' : 'createOrder')}
          </Button>
        </>
      }
    >
      {uncertain && (
        <Alert
          className="mb-4"
          showIcon
          type="warning"
          title={t('submissionUncertain')}
        />
      )}
      {ownership.isError && (
        <QueryStatus
          error={ownership.error}
          retry={() => ownership.refetch()}
        />
      )}
      {quotePending ? (
        <QueryStatus pending />
      ) : quoteQuery.error ? (
        <Alert
          showIcon
          type="error"
          title={errorMessage(quoteQuery.error, t('quotationMissing'))}
          action={
            <Button onClick={() => history.push(orderPath)}>{t('back')}</Button>
          }
        />
      ) : quote?.orderGenerated ? (
        <Alert
          showIcon
          type="warning"
          title={t('quotationLocked')}
          action={
            <Button onClick={() => history.push(orderPath)}>{t('back')}</Button>
          }
        />
      ) : (
        <div className={styles.stack} inert={mutation.isPending || uncertain}>
          <Alert
            showIcon
            type="info"
            title={t('ownerNote')}
            description={
              quote
                ? t('quotationInheritHint')
                : t('currencyHint', { currency: draft.currency })
            }
          />
          {ownership.data && (
            <Panel title={t('ownershipPreview')}>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt>{t('salesperson')}</dt>
                  <dd>{ownership.data.salespersonName}</dd>
                </div>
                <div>
                  <dt>{t('agent')}</dt>
                  <dd>{ownership.data.agentName || t('noAgent')}</dd>
                </div>
                <div>
                  <dt>{t('commissionRate')}</dt>
                  <dd>
                    {ownership.data.salespersonCommissionRate == null
                      ? '—'
                      : `${ownership.data.salespersonCommissionRate}%`}
                  </dd>
                </div>
                <div>
                  <dt>{t('agentRates')}</dt>
                  <dd>
                    {ownership.data.agentId
                      ? `${ownership.data.agentCommissionShareRate ?? '—'}% / ${ownership.data.agentProfitShareRate ?? '—'}%`
                      : t('notApplicable')}
                  </dd>
                </div>
              </dl>
            </Panel>
          )}
          <section className={`${styles.panel} ${styles.padded}`}>
            <h2>{t('customerShipping')}</h2>
            <div className={`${styles.fields} ${styles.customers}`}>
              <Field label={t('customerName')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={256}
                    value={draft.customerName}
                    onChange={(event) =>
                      update({ customerName: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('contactName')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.contactName}
                    onChange={(event) =>
                      update({ contactName: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('contactPhone')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.contactPhone}
                    onChange={(event) =>
                      update({ contactPhone: event.target.value })
                    }
                  />
                )}
              </Field>
              <div className="flex items-end">
                <Button
                  type="link"
                  onClick={() =>
                    update({
                      shippingRecipient: draft.contactName,
                      shippingPhone: draft.contactPhone,
                    })
                  }
                >
                  {t('sameAsCustomer')}
                </Button>
              </div>
              <Field label={t('recipient')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.shippingRecipient}
                    onChange={(event) =>
                      update({ shippingRecipient: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('recipientPhone')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.shippingPhone}
                    onChange={(event) =>
                      update({ shippingPhone: event.target.value })
                    }
                  />
                )}
              </Field>
              <div style={{ gridColumn: '1 / -1' }}>
                <Field label={t('address')}>
                  {(id) => (
                    <Input
                      id={id}
                      maxLength={512}
                      value={draft.shippingAddress}
                      onChange={(event) =>
                        update({ shippingAddress: event.target.value })
                      }
                    />
                  )}
                </Field>
              </div>
            </div>
          </section>
          <Panel
            title={t('orderGoods')}
            hint={t('goodsHint')}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <span className={styles.muted}>{t('currency')}</span>
                <Select
                  aria-label={t('currency')}
                  className="w-[118px]"
                  value={draft.currency}
                  disabled={Boolean(quote)}
                  options={(['CNY', 'TWD'] as const).map((value) => ({
                    value,
                    label: value,
                  }))}
                  onChange={changeCurrency}
                />
                {!quote && (
                  <>
                    <Button
                      ref={pickerHeader}
                      onClick={(event) => {
                        pickerTrigger.current = event.currentTarget;
                        setPicking(true);
                      }}
                    >
                      {t('selectProducts')}
                    </Button>
                    <Button
                      onClick={() =>
                        update({ rows: [...draft.rows, manualRow()] })
                      }
                    >
                      {t('addManual')}
                    </Button>
                  </>
                )}
              </div>
            }
          >
            {quote ? (
              <QuoteLines quote={quote} />
            ) : draft.rows.length ? (
              <GoodsEditor
                rows={draft.rows}
                currency={draft.currency}
                onUpdate={updateRow}
                onRemove={(index) =>
                  update({
                    rows: draft.rows.filter(
                      (_row, position) => position !== index,
                    ),
                  })
                }
              />
            ) : (
              <div className="px-6 py-12 text-center">
                <h3 className="font-semibold">{t('emptyGoods')}</h3>
                <p className={`${styles.muted} mt-1`}>{t('emptyGoodsHint')}</p>
                <Button
                  type="primary"
                  className="mt-3"
                  onClick={(event) => {
                    pickerTrigger.current = event.currentTarget;
                    setPicking(true);
                  }}
                >
                  {t('selectProducts')}
                </Button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-current/10 px-4 py-3">
              <span className={styles.muted}>
                {quote
                  ? t('itemCount', { count: quote.items.length })
                  : t('itemCount', { count: draft.rows.length })}
              </span>
              <strong>
                {quote ? t('quoteTotal') : t('goodsTotal')}{' '}
                <span className={styles.money}>{amount(totals?.sale)}</span>
              </strong>
            </div>
          </Panel>
          <Panel title={t('paymentInvoice')}>
            <div className={`${styles.fields} ${styles.customers}`}>
              <Field label={t('paymentMethodLabel')}>
                {(id) => (
                  <Select
                    id={id}
                    value={draft.paymentMethod}
                    options={(
                      ['DEPOSIT_BALANCE', 'FULL', 'CASH_ON_DELIVERY'] as const
                    ).map((value) => ({
                      value,
                      label: t(
                        value === 'FULL'
                          ? 'fullPayment'
                          : value === 'CASH_ON_DELIVERY'
                            ? 'cashOnDelivery'
                            : 'depositBalance',
                      ),
                    }))}
                    onChange={(value) => update({ paymentMethod: value })}
                  />
                )}
              </Field>
              <Field label={t('invoiceType')}>
                {(id) => (
                  <Space.Compact block>
                    <Select
                      id={id}
                      className="w-full"
                      value={draft.invoiceType}
                      options={(
                        ['NONE', 'TAX_RATE', 'TAX_AMOUNT'] as const
                      ).map((value) => ({
                        value,
                        label: t(
                          value === 'TAX_RATE'
                            ? 'invoiceRate'
                            : value === 'TAX_AMOUNT'
                              ? 'invoiceAmount'
                              : 'invoiceNone',
                        ),
                      }))}
                      onChange={changeInvoice}
                    />
                    {draft.invoiceType === 'TAX_RATE' && (
                      <Input
                        aria-label={t('taxRate')}
                        style={{ width: 130 }}
                        value={draft.taxRate}
                        suffix="%"
                        placeholder="5"
                        onChange={(event) =>
                          update({ taxRate: event.target.value })
                        }
                      />
                    )}
                    {draft.invoiceType === 'TAX_AMOUNT' && (
                      <Input
                        aria-label={t('taxAmount')}
                        style={{ width: 150 }}
                        value={draft.taxAmount}
                        suffix={currencySymbol(draft.currency)}
                        onChange={(event) =>
                          update({ taxAmount: event.target.value })
                        }
                      />
                    )}
                  </Space.Compact>
                )}
              </Field>
              <div style={{ gridColumn: '1 / -1' }}>
                <Field label={t('orderNote')}>
                  {(id) => (
                    <Input.TextArea
                      id={id}
                      rows={2}
                      maxLength={1024}
                      value={draft.remark}
                      onChange={(event) =>
                        update({ remark: event.target.value })
                      }
                    />
                  )}
                </Field>
              </div>
            </div>
            <dl className={styles.total}>
              <div>
                <dt>{t('totalSale')}</dt>
                <dd>{amount(totals?.sale)}</dd>
              </div>
              <div>
                <dt>{t('tax')}</dt>
                <dd>
                  {saleReady && totals?.valid
                    ? money(totals.tax, draft.currency)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>{t('receivable')}</dt>
                <dd>
                  <strong className={styles.longTotal}>
                    {money(
                      saleReady && totals?.valid
                        ? totals.receivable
                        : undefined,
                      draft.currency,
                    )}
                  </strong>
                </dd>
              </div>
            </dl>
          </Panel>
          {quote && (
            <Alert
              showIcon
              type="warning"
              title={t('quotationLockedHint', {
                number: quote.quoteNumber,
              })}
            />
          )}
          {error && <Alert showIcon type="error" title={error} />}
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => history.push(orderPath)}>
              {t('cancel')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              disabled={
                blocked || ownership.isPending || ownership.isError || uncertain
              }
              onClick={submit}
            >
              {t('createOrder')}
            </Button>
          </div>
        </div>
      )}
      {picking && (
        <SkuPicker
          currency={draft.currency}
          onCancel={() => setPicking(false)}
          onSelect={(products) => {
            setPicking(false);
            update({
              rows: [
                ...draft.rows,
                ...products.map((product) => skuRow(product, draft.currency)),
              ],
            });
            const missing = products.filter(
              (product) =>
                product.referenceSalePrice == null ||
                product.referenceSaleCurrency !== draft.currency,
            ).length;
            message.success(
              t(missing ? 'addedWithMissingPrice' : 'added', {
                count: products.length,
                missing,
              }),
            );
          }}
        />
      )}
    </WorkspacePage>
  );
}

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
              {row.unitPrice === '' && (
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
        status={lineError(row) === 'price' ? 'error' : undefined}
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

function QuoteLines({ quote }: { quote: Sales.Detail }) {
  return (
    <GoodsEditor
      readOnly
      currency={quote.currency}
      amounts={quote.items.map((line) => line.lineAmount)}
      rows={quote.items.map((line, index) => ({
        key: String(line.id ?? index),
        source: 'SKU',
        productName: line.productName,
        code: line.skuCode,
        specification: line.specificationText,
        quantity: String(line.quantity),
        unitPrice: String(line.unitPrice),
        unitName: line.unitName,
        quantityScale: line.quantityScale,
        productVersion: line.productVersion,
        skuVersion: line.skuVersion,
        images: line.images,
        remark: line.remark ?? '',
      }))}
    />
  );
}
