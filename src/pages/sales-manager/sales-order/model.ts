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
  remark: string;
};

const decimal = /^\d+(\.\d+)?$/;

function scaled(value: string, scale: number, wholeLimit = 14) {
  if (!decimal.test(value)) return;
  const [whole, fraction = ''] = value.split('.');
  if (whole.replace(/^0+/, '').length > wholeLimit) return;
  if (fraction.length > scale) return;
  return BigInt(whole + fraction.padEnd(scale, '0'));
}

export function decimalText(value: bigint, scale = 2) {
  const digits = value.toString().padStart(scale + 1, '0');
  return scale === 0
    ? digits
    : `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

function roundDiv(numerator: bigint, denominator: bigint) {
  return (numerator * 2n + denominator) / (2n * denominator);
}

function raw(value: string): { digits: bigint; scale: number } | undefined {
  if (!decimal.test(value)) return;
  const [whole, fraction = ''] = value.split('.');
  if (whole.replace(/^0+/, '').length > 14 || fraction.length > 6) return;
  return { digits: BigInt(whole + fraction), scale: fraction.length };
}

/** 每行金额按输入精度相乘，四舍五入到分。 */
export function lineAmount(row: OrderRow) {
  if (scaled(row.quantity, row.quantityScale) === undefined) return;
  const price = raw(row.unitPrice);
  const quantity = raw(row.quantity);
  if (price === undefined || quantity === undefined || quantity.digits === 0n)
    return;
  const denominator = 10n ** BigInt(price.scale + quantity.scale);
  return decimalText(
    roundDiv(price.digits * quantity.digits * 100n, denominator),
  );
}

export function invoiceTotals(
  saleText: string,
  invoiceType: Sales.InvoiceType,
  taxRate: string,
  taxAmount: string,
) {
  const cents = scaled(saleText, 2, 18);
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
    receivable,
    valid: cents !== undefined && taxValid,
  };
}

export function orderTotals(
  rows: OrderRow[],
  invoiceType: Sales.InvoiceType,
  taxRate: string,
  taxAmount: string,
) {
  let valid = rows.length > 0;
  let cents = 0n;
  for (const row of rows) {
    const amount = lineAmount(row);
    if (amount === undefined) {
      valid = false;
      continue;
    }
    cents += BigInt(amount.replace('.', ''));
  }
  const totals = invoiceTotals(
    decimalText(cents),
    invoiceType,
    taxRate,
    taxAmount,
  );
  return { ...totals, valid: valid && totals.valid };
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

export function toOrderForm(rows: OrderRow[]): Sales.OrderLineInput[] {
  return rows.map((row) => {
    if (row.source === 'SKU')
      return {
        skuId: row.skuId,
        productVersion: row.productVersion,
        skuVersion: row.skuVersion,
        quantity: Number(row.quantity),
        unitPrice: Number(row.unitPrice),
        remark: row.remark || null,
      };
    return {
      productName: row.productName.trim(),
      specification: row.specification?.trim() || null,
      unitName: row.unitName?.trim() || null,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unitPrice),
      remark: row.remark || null,
    };
  });
}

/** 切换规格只替换 SKU 快照字段，保留本单数量和备注。 */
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
