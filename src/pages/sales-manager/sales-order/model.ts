import {
  type DiscountInput,
  decimalText,
  foldToRate,
  fromDiscount,
  noDiscount,
  rateToFold,
  scaled,
  trimDecimal,
} from '../shared/model';

export {
  type DiscountInput,
  decimalText,
  foldToRate,
  fromDiscount,
  noDiscount,
  rateToFold,
};

export type DiscountError = 'foldInvalid' | 'fixedInvalid';

export type LineCalculation = {
  original?: string;
  amount?: string;
  saved?: string;
  error?: DiscountError;
};

export type OrderRow = {
  key: string;
  source: 'SKU' | 'MANUAL';
  skuId?: string;
  productId?: string;
  priceEdited?: boolean;
  productVersion?: Sales.Version;
  skuVersion?: Sales.Version;
  productName: string;
  code?: string;
  specification?: string | null;
  unitName?: string | null;
  quantityScale: number;
  reference?: number | null;
  referenceCurrency?: Sales.Currency | null;
  images?: Sales.OrderSnapshot['images'];
  quantity: string;
  unitPrice: string;
  discount: DiscountInput;
  remark: string;
  discountText?: string | null;
};

const decimal = /^\d+(\.\d+)?$/;

function roundDiv(numerator: bigint, denominator: bigint) {
  return (numerator * 2n + denominator) / (2n * denominator);
}

function raw(value: string): { digits: bigint; scale: number } | undefined {
  if (!decimal.test(value)) return;
  const [whole, fraction = ''] = value.split('.');
  if (whole.replace(/^0+/, '').length > 14 || fraction.length > 6) return;
  return { digits: BigInt(whole + fraction), scale: fraction.length };
}

function lineOriginalCents(row: OrderRow): bigint | undefined {
  if (scaled(row.quantity, row.quantityScale) === undefined) return;
  const price = raw(row.unitPrice);
  const quantity = raw(row.quantity);
  if (price === undefined || quantity === undefined || quantity.digits === 0n)
    return;
  const denominator = 10n ** BigInt(price.scale + quantity.scale);
  return roundDiv(price.digits * quantity.digits * 100n, denominator);
}

/** 校验并应用单级优惠；选择优惠方式但未填数值时按无优惠维持原金额。 */
function applyDiscount(
  before: bigint | undefined,
  discount?: DiscountInput,
): { amount?: bigint; error?: DiscountError } {
  const mode = discount?.mode ?? 'none';
  const text = (discount?.value ?? '').trim();
  if (mode === 'none' || text === '') return { amount: before };
  if (mode === 'fold') {
    const rate = foldToRate(text);
    if (rate === undefined) return { error: 'foldInvalid' };
    if (before === undefined) return {};
    const rateUnits = BigInt(rate.replace('.', ''));
    return { amount: roundDiv(before * rateUnits, 10000n) };
  }
  const cents = scaled(text, 2, 18);
  // shortcut: 拒绝无法无损编码为 JSON 数值的优惠金额，接口支持十进制字符串后再放开。
  if (
    cents === undefined ||
    scaled(String(Number(text)), 2, 18) !== cents ||
    (before !== undefined && cents > before)
  ) {
    return { error: 'fixedInvalid' };
  }
  return { amount: before === undefined ? undefined : cents };
}

function hasDiscountInput(discount?: DiscountInput) {
  return (
    Boolean(discount) &&
    discount?.mode !== 'none' &&
    discount?.value.trim() !== ''
  );
}

/** 每行原价按输入精度相乘，四舍五入到分。 */
export function lineOriginal(row: OrderRow) {
  const cents = lineOriginalCents(row);
  return cents === undefined ? undefined : decimalText(cents);
}

/** 每行按原价与行优惠计算成交额、优惠差额与校验状态。 */
export function lineCalc(row: OrderRow): LineCalculation {
  const originalCents = lineOriginalCents(row);
  const result = applyDiscount(originalCents, row.discount);
  return {
    original:
      originalCents === undefined ? undefined : decimalText(originalCents),
    amount:
      result.amount === undefined ? undefined : decimalText(result.amount),
    saved:
      originalCents !== undefined && result.amount !== undefined
        ? decimalText(originalCents - result.amount)
        : undefined,
    error: result.error,
  };
}

/** 每行应用行优惠后的成交额（四舍五入到分）。 */
export function lineAmount(row: OrderRow) {
  return lineCalc(row).amount;
}

export function invoiceTotals(
  saleText: string | undefined,
  invoiceType: Sales.InvoiceType,
  taxRate: string,
  taxAmount: string,
) {
  const cents = saleText === undefined ? undefined : scaled(saleText, 2, 18);
  let tax = '0.00';
  let taxValid = true;
  if (invoiceType === 'TAX_RATE') {
    const rate = scaled(taxRate, 2, 3);
    taxValid = rate !== undefined && rate <= 10000n;
    if (taxValid && cents !== undefined)
      tax = decimalText(roundDiv(cents * (rate as bigint), 10000n));
  } else if (invoiceType === 'TAX_AMOUNT') {
    const amount = scaled(taxAmount, 2, 18);
    taxValid =
      amount !== undefined &&
      scaled(String(Number(taxAmount)), 2, 18) === amount;
    if (taxValid) tax = decimalText(amount as bigint);
  }
  const receivable =
    taxValid && cents !== undefined
      ? decimalText(cents + BigInt(tax.replace('.', '')))
      : undefined;
  return {
    sale: cents === undefined ? undefined : decimalText(cents),
    tax,
    taxValid,
    receivable,
    valid: cents !== undefined && taxValid,
  };
}

/** 按精确顺序汇总：行原价 → 行优惠 → 整单优惠前小计 → 整单优惠得到总售价 → 叠加税金得到应收。 */
export function orderTotals(
  rows: OrderRow[],
  invoiceType: Sales.InvoiceType,
  taxRate: string,
  taxAmount: string,
  discount: DiscountInput = noDiscount,
) {
  const lines = rows.map(lineCalc);
  let originalsValid = true;
  let linesValid = rows.length > 0;
  let originalCents = 0n;
  let subtotalCents = 0n;
  for (const line of lines) {
    if (line.original === undefined) {
      originalsValid = false;
    } else {
      originalCents += BigInt(line.original.replace('.', ''));
    }
    if (line.amount === undefined || line.error !== undefined) {
      linesValid = false;
    } else {
      subtotalCents += BigInt(line.amount.replace('.', ''));
    }
  }
  const original = originalsValid ? decimalText(originalCents) : undefined;
  const subtotal =
    rows.length === 0
      ? '0.00'
      : linesValid
        ? decimalText(subtotalCents)
        : undefined;
  const orderDiscountResult = applyDiscount(
    subtotal === undefined ? undefined : BigInt(subtotal.replace('.', '')),
    discount,
  );
  const saleCents = orderDiscountResult.amount;
  const saleText = saleCents === undefined ? undefined : decimalText(saleCents);
  const lineDiscountCents =
    original !== undefined && subtotal !== undefined
      ? originalCents - subtotalCents
      : undefined;
  const orderDiscountCents =
    subtotal !== undefined && saleCents !== undefined
      ? BigInt(subtotal.replace('.', '')) - saleCents
      : undefined;
  const totals = invoiceTotals(saleText, invoiceType, taxRate, taxAmount);
  const hasDiscount =
    (lineDiscountCents !== undefined && lineDiscountCents > 0n) ||
    (orderDiscountCents !== undefined && orderDiscountCents > 0n) ||
    hasDiscountInput(discount) ||
    rows.some((row) => hasDiscountInput(row.discount));
  return {
    lines,
    original,
    lineDiscount:
      lineDiscountCents === undefined
        ? undefined
        : decimalText(lineDiscountCents),
    subtotal,
    orderDiscount:
      orderDiscountCents === undefined
        ? undefined
        : decimalText(orderDiscountCents),
    orderDiscountError: orderDiscountResult.error,
    hasDiscount,
    ...totals,
    valid: linesValid && !orderDiscountResult.error && totals.valid,
  };
}

/** 数量按行精度校验，价格允许 0 但必须填写。 */
export function lineError(row: OrderRow) {
  const quantity = scaled(row.quantity, row.quantityScale);
  if (row.quantity === '' || quantity === undefined || quantity === 0n)
    return 'quantity';
  const price = scaled(row.unitPrice, 6);
  if (row.unitPrice === '' || price === undefined) return 'price';
  // shortcut: 拒绝无法无损编码为 JSON 数值的输入，接口支持十进制字符串后再放开。
  if (
    scaled(String(Number(row.quantity)), row.quantityScale) !== quantity ||
    scaled(String(Number(row.unitPrice)), 6) !== price
  )
    return 'precision';
  if (row.source === 'MANUAL' && !row.productName.trim()) return 'name';
  return;
}

/** 将界面优惠输入转为后端提交字段；无优惠或空值不传。 */
export function toDiscountPayload(
  discount?: DiscountInput,
): Sales.Discount | undefined {
  if (!discount || discount.mode === 'none') return undefined;
  const text = discount.value.trim();
  if (!text) return undefined;
  if (discount.mode === 'fold') {
    const rate = foldToRate(text);
    return rate === undefined ? undefined : { discountRate: Number(rate) };
  }
  const cents = scaled(text, 2, 18);
  return cents === undefined
    ? undefined
    : { discountedAmount: Number(decimalText(cents)) };
}

export function toOrderForm(rows: OrderRow[]): Sales.OrderLineInput[] {
  return rows.map((row) => {
    const discount = toDiscountPayload(row.discount);
    if (row.source === 'SKU')
      return {
        skuId: row.skuId,
        productVersion: row.productVersion,
        skuVersion: row.skuVersion,
        quantity: Number(row.quantity),
        unitPrice: Number(row.unitPrice),
        ...discount,
        remark: row.remark || null,
      };
    return {
      productName: row.productName.trim(),
      specification: row.specification?.trim() || null,
      unitName: row.unitName?.trim() || null,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unitPrice),
      ...discount,
      remark: row.remark || null,
    };
  });
}

/** 切换规格只替换 SKU 快照字段，保留本单数量、行优惠和备注。 */
export function switchSku(
  row: OrderRow,
  product: Sales.OrderSkuOption,
  currency: Sales.Currency,
): OrderRow {
  return {
    ...row,
    productId: String(product.productId),
    skuId: String(product.skuId),
    productVersion: product.productVersion,
    skuVersion: product.skuVersion,
    productName: product.productName,
    code: product.code,
    specification: product.specificationText,
    unitName: product.unitName,
    quantityScale: product.quantityScale ?? 0,
    reference: product.referenceSalePrice,
    referenceCurrency: product.referenceSaleCurrency,
    images: product.images,
    unitPrice:
      product.referenceSaleCurrency === currency &&
      product.referenceSalePrice != null
        ? String(product.referenceSalePrice)
        : '',
    priceEdited: false,
  };
}

function toCents(value?: number | null): bigint | undefined {
  if (value == null || !Number.isFinite(value)) return undefined;
  return scaled(trimDecimal(String(value)), 2, 18);
}

/** 按精确十进制拆解已保存订单或报价单的两级优惠，兼容旧版报价优惠字段。 */
export function summarizeOrderAmounts(source: {
  originalAmount?: number | null;
  subtotalAmount?: number | null;
  totalAmount: number;
  discountRate?: number | null;
  discountedAmount?: number | null;
  quotationDiscountRate?: number | null;
  quotationDiscountedAmount?: number | null;
  items?: Array<{
    originalAmount?: number | null;
    lineAmount?: number | null;
    discountRate?: number | null;
    discountedAmount?: number | null;
  }>;
}) {
  const saleCents = toCents(source.totalAmount) ?? 0n;
  const items = source.items ?? [];
  let subtotalCents = toCents(source.subtotalAmount);
  if (
    subtotalCents === undefined &&
    items.length > 0 &&
    items.every((item) => toCents(item.lineAmount) !== undefined)
  ) {
    const sumLines = items.reduce(
      (acc, item) => acc + (toCents(item.lineAmount) ?? 0n),
      0n,
    );
    if (sumLines >= saleCents) subtotalCents = sumLines;
  }
  const resolvedSubtotal = subtotalCents ?? saleCents;

  let originalCents = toCents(source.originalAmount);
  if (
    originalCents === undefined &&
    items.length > 0 &&
    items.every((item) => toCents(item.originalAmount) !== undefined)
  ) {
    const sumOriginals = items.reduce(
      (acc, item) => acc + (toCents(item.originalAmount) ?? 0n),
      0n,
    );
    if (sumOriginals >= resolvedSubtotal) originalCents = sumOriginals;
  }
  const resolvedOriginal = originalCents ?? resolvedSubtotal;

  const lineDiscountCents =
    resolvedOriginal > resolvedSubtotal
      ? resolvedOriginal - resolvedSubtotal
      : 0n;
  const orderDiscountCents =
    resolvedSubtotal > saleCents ? resolvedSubtotal - saleCents : 0n;
  const discountRate =
    source.discountRate ?? source.quotationDiscountRate ?? null;
  const discountedAmount =
    source.discountedAmount ?? source.quotationDiscountedAmount ?? null;
  const hasDiscount =
    lineDiscountCents > 0n ||
    orderDiscountCents > 0n ||
    discountRate != null ||
    discountedAmount != null ||
    items.some(
      (item) => item.discountRate != null || item.discountedAmount != null,
    );

  return {
    original: decimalText(resolvedOriginal),
    lineDiscount: decimalText(lineDiscountCents),
    hasLineDiscount: lineDiscountCents > 0n,
    subtotal: decimalText(resolvedSubtotal),
    orderDiscount: decimalText(orderDiscountCents),
    hasOrderDiscount: orderDiscountCents > 0n,
    sale: decimalText(saleCents),
    discountRate,
    discountedAmount,
    hasDiscount,
  };
}
