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

function scaled(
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
  if (mode === 'fold') return { discountRate: foldToRate(value) };
  if (mode === 'fixed') return { discountedAmount: value };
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
    currency: product.referenceSaleCurrency,
    price: String(product.referenceSalePrice),
    unit: product.unitName,
    scale: product.quantityScale,
    quantity: previous?.quantity ?? '1',
    discount: previous?.discount ?? noDiscount,
    remark: previous?.remark ?? '',
  };
}

export function fromDetail(detail: Sales.Copy, editing: boolean): Draft {
  const { form, document, skuIds } = detail;
  return {
    reference: form.reference
      ? { ...form.reference, id: String(form.reference.id) }
      : undefined,
    title: form.title ?? document.title,
    quotedAt: form.quotedAt ?? document.quotedAt,
    customer: form.customer ?? {},
    remark: form.remark ?? '',
    discount: fromDiscount(form.discount),
    currency: editing ? document.currency : undefined,
    lines: form.items.map((item, index) => {
      const line = document.items[index];
      return {
        key: `source-${index}`,
        skuId: String(skuIds[index]),
        sourceItemId:
          'sourceItemId' in item && item.sourceItemId != null
            ? String(item.sourceItemId)
            : undefined,
        productVersion:
          'productVersion' in item ? item.productVersion : undefined,
        skuVersion: 'skuVersion' in item ? item.skuVersion : undefined,
        name: line.productName,
        code: line.skuCode,
        model: line.model,
        specification: line.specificationText,
        currency: document.currency,
        price: line.unitPrice,
        unit: line.unitName,
        scale: line.quantityScale,
        quantity: String(item.quantity),
        discount: fromDiscount(item.discount),
        remark: item.remark ?? '',
      };
    }),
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
    lines: template.items.map((item) => ({
      ...selectLine(item.product),
      quantity: item.quantity ?? '1',
      discount: fromDiscount(item),
      remark: item.remark ?? '',
    })),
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
  const totals: Sales.Totals = {
    originalAmount: text(original),
    lineDiscountAmount: text(
      original !== undefined && subtotal !== undefined
        ? original - subtotal
        : undefined,
    ),
    subtotalAmount: text(subtotal),
    orderDiscountAmount: text(
      subtotal !== undefined && order.amount !== undefined
        ? subtotal - order.amount
        : undefined,
    ),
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
    reference: draft.reference,
    title: draft.title.trim(),
    quotedAt: draft.quotedAt,
    customer: draft.customer,
    remark: draft.remark || null,
    discount: toDiscount(draft.discount),
    items: draft.lines.map((line) => {
      const fields = {
        quantity: line.quantity,
        discount: toDiscount(line.discount),
        remark: line.remark || null,
      };
      if (line.sourceItemId)
        return { ...fields, sourceItemId: line.sourceItemId };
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
    discount.mode === 'fold' ? foldToRate(discount.value) : undefined;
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
