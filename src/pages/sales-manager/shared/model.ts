export type DiscountInput = { mode: 'none' | 'fold' | 'fixed'; value: string };

export type DraftLine = {
  key: string;
  skuId: Sales.Id;
  sourceItemId?: Sales.Id;
  productVersion?: Sales.Version;
  skuVersion?: Sales.Version;
  name: string;
  code: string;
  model?: string | null;
  specification?: string | null;
  images?: Sales.SkuOption['images'];
  currency: Sales.Currency;
  price: string;
  unit: string;
  scale: number;
  quantity: string;
  discount: DiscountInput;
  remark: string;
};

export type Draft = {
  reference?: Sales.VersionedId;
  sourceId?: Sales.Id;
  sourceVersion?: Sales.Version;
  title: string;
  quotedAt: string;
  customer: Sales.Customer;
  remark: string;
  discount: DiscountInput;
  lines: DraftLine[];
  currency?: Sales.Currency;
};

export const noDiscount: DiscountInput = { mode: 'none', value: '' };

export const trimDecimal = (value: string) =>
  value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value;

export function scaled(
  value: string,
  scale: number,
  wholeLimit = 14,
): bigint | undefined {
  if (!/^\d+(\.\d+)?$/.test(value)) return;
  const [whole, fraction = ''] = value.split('.');
  if (whole.replace(/^0+/, '').length > wholeLimit || fraction.length > scale)
    return;
  return BigInt(whole + fraction.padEnd(scale, '0'));
}

export function decimalText(value: bigint, scale = 2) {
  const digits = value.toString().padStart(scale + 1, '0');
  return scale === 0
    ? digits
    : `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

export function isSkuSelected<T extends { skuId: Sales.Id }>(
  selected: readonly T[],
  skuId: Sales.Id,
) {
  return selected.some((row) => String(row.skuId) === String(skuId));
}

export function toggleSkuSelection<T extends { skuId: Sales.Id }>(
  selected: T[],
  product: T,
  replace = false,
) {
  if (isSkuSelected(selected, product.skuId)) {
    return selected.filter(
      (row) => String(row.skuId) !== String(product.skuId),
    );
  }
  return replace ? [product] : [...selected, product];
}

export function foldToRate(value: string) {
  const fold = scaled(value, 3, 2);
  return fold !== undefined && fold <= 10000n ? decimalText(fold) : undefined;
}

export function rateToFold(value: string) {
  const rate = scaled(trimDecimal(value), 2, 3);
  return rate === undefined ? '' : trimDecimal(decimalText(rate, 3));
}

export function fromDiscount(discount?: Sales.Discount | null): DiscountInput {
  if (discount?.discountRate != null)
    return { mode: 'fold', value: rateToFold(String(discount.discountRate)) };
  if (discount?.discountedAmount != null)
    return { mode: 'fixed', value: String(discount.discountedAmount) };
  return noDiscount;
}

function toDiscount({
  mode,
  value,
}: DiscountInput): Sales.Discount | undefined {
  if (mode === 'fold') return { discountRate: Number(foldToRate(value)) };
  if (mode === 'fixed') return { discountedAmount: Number(value) };
  return undefined;
}

let nextLineKey = 0;

export function selectLine(
  product: Sales.SkuOption,
  previous?: DraftLine,
): DraftLine {
  return {
    key: previous?.key ?? String(++nextLineKey),
    skuId: String(product.skuId),
    productVersion: product.productVersion,
    skuVersion: product.skuVersion,
    name: product.productName,
    code: product.code,
    model: product.model,
    specification: product.specificationText,
    images: product.images,
    currency: product.referenceSaleCurrency,
    price: String(product.referenceSalePrice),
    unit: product.unitName,
    scale: product.quantityScale,
    quantity: previous?.quantity ?? '1',
    discount: previous?.discount ?? noDiscount,
    remark: previous?.remark ?? '',
  };
}

function fromLine(line: Sales.QuotationLine): DraftLine {
  return {
    key: String(++nextLineKey),
    skuId: String(line.skuId),
    sourceItemId: line.id == null ? undefined : String(line.id),
    productVersion: line.productVersion,
    skuVersion: line.skuVersion,
    name: line.productName,
    code: line.skuCode,
    model: line.model,
    specification: line.specificationText,
    images: (line as Sales.DocumentLine).images?.map(
      ({ url, isCover, imageSource }) => ({
        url,
        isCover,
        imageSource: imageSource ?? undefined,
      }),
    ),
    currency: line.currency,
    price: String(line.unitPrice),
    unit: line.unitName,
    scale: line.quantityScale,
    quantity: String(line.quantity),
    discount: fromDiscount(line),
    remark: line.remark ?? '',
  };
}

export function fromDetail(detail: Sales.Document, editing: boolean): Draft {
  return {
    reference:
      editing && detail.id != null && detail.version != null
        ? { id: String(detail.id), version: detail.version }
        : undefined,
    sourceId: detail.sourceId == null ? undefined : String(detail.sourceId),
    sourceVersion: detail.sourceVersion,
    title: detail.title,
    quotedAt: detail.quotedAt,
    customer: {
      customerName: detail.customerName,
      contactName: detail.contactName,
      contactPhone: detail.contactPhone,
      shippingAddress: detail.shippingAddress,
    },
    remark: detail.remark ?? '',
    discount: fromDiscount(detail),
    currency: editing ? detail.currency : undefined,
    lines: detail.items.map(fromLine),
  };
}

export function replaceWithTemplate(
  draft: Draft,
  template: Sales.AppliedTemplate,
  { keepOrderRemark = false } = {},
): Draft {
  return {
    ...draft,
    title: template.title,
    remark: keepOrderRemark ? draft.remark : (template.remark ?? ''),
    discount: fromDiscount(template),
    lines: template.items.map(fromLine),
  };
}

export const getCurrency = (draft: Draft) =>
  draft.currency ?? draft.lines[0]?.currency;

function discounted(before: bigint | undefined, input: DiscountInput) {
  if (input.mode === 'none') return { amount: before };
  if (input.mode === 'fold') {
    const rate = foldToRate(input.value);
    if (rate === undefined) return { error: 'foldInvalid' } as const;
    return {
      amount:
        before === undefined
          ? undefined
          : (before * BigInt(rate.replace('.', '')) + 5000n) / 10000n,
    };
  }
  const cents = scaled(input.value, 2);
  if (cents === undefined || (before !== undefined && cents > before))
    return { error: 'fixedInvalid' } as const;
  return { amount: before === undefined ? undefined : cents };
}

export type Amounts = { [Key in keyof Sales.Totals]: string | number };

export function discountAmounts(values: Amounts) {
  const original = scaled(trimDecimal(String(values.originalAmount)), 2);
  const subtotal = scaled(trimDecimal(String(values.subtotalAmount)), 2);
  const total = scaled(trimDecimal(String(values.totalAmount)), 2);
  return {
    lineDiscountAmount:
      original === undefined || subtotal === undefined
        ? ''
        : decimalText(original - subtotal),
    orderDiscountAmount:
      subtotal === undefined || total === undefined
        ? ''
        : decimalText(subtotal - total),
  };
}

export function calculate(draft: Draft) {
  const lines = draft.lines.map((line) => {
    const quantity = scaled(trimDecimal(line.quantity), line.scale);
    const [whole, fraction = ''] = line.price.split('.');
    const denominator = 10n ** BigInt(line.scale + fraction.length);
    const original =
      quantity && /^\d+$/.test(whole + fraction)
        ? (BigInt(whole + fraction) * quantity * 100n + denominator / 2n) /
          denominator
        : undefined;
    return {
      quantityValid: Boolean(quantity),
      original,
      ...discounted(original, line.discount),
    };
  });
  const valid =
    lines.length > 0 &&
    lines.every(
      (line) => line.original !== undefined && line.amount !== undefined,
    );
  const original = valid
    ? lines.reduce((sum, line) => sum + (line.original ?? 0n), 0n)
    : undefined;
  const subtotal = valid
    ? lines.reduce((sum, line) => sum + (line.amount ?? 0n), 0n)
    : undefined;
  const order = discounted(subtotal, draft.discount);
  const text = (amount?: bigint) =>
    amount === undefined ? '' : decimalText(amount);
  const totals: Amounts = {
    originalAmount: text(original),
    subtotalAmount: text(subtotal),
    totalAmount: text(order.amount),
  };
  return {
    lines,
    totals,
    orderError: order.error,
    valid: valid && !order.error,
  };
}

export function toForm(draft: Draft): Sales.Form {
  return {
    ...draft.reference,
    sourceId: draft.sourceId,
    sourceVersion: draft.sourceVersion,
    title: draft.title.trim(),
    quotedAt: draft.quotedAt,
    ...draft.customer,
    remark: draft.remark || null,
    ...toDiscount(draft.discount),
    items: draft.lines.map((line) => {
      const fields = {
        quantity: Number(line.quantity),
        ...toDiscount(line.discount),
        remark: line.remark || null,
      };
      if (line.sourceItemId) return { ...fields, id: line.sourceItemId };
      return {
        ...fields,
        skuId: line.skuId,
        productVersion: line.productVersion ?? 0,
        skuVersion: line.skuVersion ?? 0,
      };
    }),
  };
}

export function templateFromDraft(
  draft: Draft,
  name: string,
): Sales.TemplateInput {
  const rate = (discount: DiscountInput) =>
    discount.mode === 'fold' ? toDiscount(discount)?.discountRate : undefined;
  return {
    name: name.trim(),
    title: draft.title.trim(),
    discountRate: rate(draft.discount) ?? null,
    remark: draft.remark || null,
    items: draft.lines.map((line) => ({
      skuId: line.skuId,
      discountRate: rate(line.discount) ?? null,
      remark: line.remark || null,
    })),
  };
}
