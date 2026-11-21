import { type draftCombinations, sameId, validDecimal } from '../utils';

export type DraftCombination = ReturnType<typeof draftCombinations>[number];
export type FillTemplate = Partial<Product.SkuValues> & {
  codePrefix?: string;
  modelPrefix?: string;
};
export type DraftError = {
  key:
    | 'batchCodeLength'
    | 'batchModelLength'
    | 'quantityScaleInvalid'
    | 'decimalInvalid'
    | 'pricePair'
    | 'batchUnitInvalid'
    | 'batchSortInvalid'
    | 'batchCodeConflict'
    | 'batchRequired';
  values?: Record<string, string | number>;
};

const present = (value: unknown) =>
  value != null && String(value).trim() !== '';

export function validateDraftSku(
  sku: Product.SkuValues,
  units: Product.Unit[],
  required = false,
): DraftError[] {
  const errors: DraftError[] = [];
  if (required && (!sku.code?.trim() || !present(sku.unitId)))
    errors.push({ key: 'batchRequired' });
  if ((sku.code?.trim().length ?? 0) > 64)
    errors.push({ key: 'batchCodeLength' });
  if ((sku.model?.trim().length ?? 0) > 128)
    errors.push({ key: 'batchModelLength' });
  const scale = sku.quantityScale ?? 0;
  if (!Number.isInteger(scale) || scale < 0 || scale > 6)
    errors.push({ key: 'quantityScaleInvalid' });
  else if (
    present(sku.stockQuantity) &&
    !validDecimal(sku.stockQuantity, scale)
  )
    errors.push({ key: 'decimalInvalid', values: { scale } });
  if (present(sku.unitId) && !units.some((unit) => sameId(unit.id, sku.unitId)))
    errors.push({ key: 'batchUnitInvalid' });
  if (
    sku.sortOrder != null &&
    (!Number.isInteger(sku.sortOrder) ||
      sku.sortOrder < -2147483648 ||
      sku.sortOrder > 2147483647)
  )
    errors.push({ key: 'batchSortInvalid' });
  for (const kind of ['Purchase', 'Sale'] as const) {
    const amount = sku[`reference${kind}Price`];
    const currency = sku[`reference${kind}Currency`];
    if (
      present(amount) !== present(currency) ||
      (present(currency) && currency !== 'CNY' && currency !== 'TWD')
    )
      errors.push({ key: 'pricePair' });
    if (present(amount) && !validDecimal(amount))
      errors.push({ key: 'decimalInvalid', values: { scale: 6 } });
  }
  return [
    ...new Map(errors.map((error) => [JSON.stringify(error), error])).values(),
  ];
}

export function proposeBatchFill(
  combinations: DraftCombination[],
  drafts: Product.SkuValues[],
  filters: Record<string, string | undefined>,
  template: FillTemplate,
  units: Product.Unit[],
) {
  const patch: Partial<Product.SkuValues> = {};
  const fields: (keyof Product.SkuValues)[] = [];
  for (const key of [
    'unitId',
    'quantityScale',
    'stockQuantity',
    'status',
    'sortOrder',
  ] as const) {
    if (present(template[key])) {
      Object.assign(patch, { [key]: template[key] });
      fields.push(key);
    }
  }
  for (const kind of ['Purchase', 'Sale'] as const) {
    const price = `reference${kind}Price` as const;
    const currency = `reference${kind}Currency` as const;
    if (present(template[price]) || present(template[currency])) {
      patch[price] = String(template[price] ?? '').trim() || null;
      patch[currency] = template[currency] ?? null;
      fields.push(price, currency);
    }
  }
  if (template.images?.length) {
    patch.images = template.images;
    fields.push('images');
  }
  if (template.codePrefix?.trim()) fields.push('code');
  if (template.modelPrefix?.trim()) fields.push('model');
  const rows: {
    index: number;
    key: string;
    label: string;
    sequence: string;
    before: Product.SkuValues;
    after: Product.SkuValues;
    errors: DraftError[];
  }[] = [];
  // Iterate the generated drafts, never the filters, selection or display order.
  const merged = combinations.map((row, index) => {
    const before = drafts[index];
    const matches = Object.entries(filters).every(
      ([specKey, valueKey]) =>
        !valueKey ||
        row.selections.some(
          (selection) =>
            selection.specClientKey === specKey &&
            selection.valueClientKey === valueKey,
        ),
    );
    if (!matches) return before;
    const sequence = String(rows.length + 1).padStart(2, '0');
    const after = { ...before, ...patch };
    if (template.codePrefix?.trim())
      after.code = `${template.codePrefix.trim()}-${sequence}`;
    if (template.modelPrefix?.trim())
      after.model = `${template.modelPrefix.trim()}-${sequence}`;
    if (patch.images)
      after.images = patch.images.map((image) => ({ ...image }));
    rows.push({ ...row, index, sequence, before, after, errors: [] });
    return after;
  });
  const owners = new Map<string, number[]>();
  merged.forEach((sku, index) => {
    const code = sku.code?.trim();
    if (code) owners.set(code, [...(owners.get(code) ?? []), index]);
  });
  let overwrite = 0;
  for (const row of rows) {
    row.errors = validateDraftSku(row.after, units);
    const other = owners
      .get(row.after.code?.trim())
      ?.find((i) => i !== row.index);
    if (other != null)
      row.errors.push({
        key: 'batchCodeConflict',
        values: { code: row.after.code.trim(), row: combinations[other].label },
      });
    if (
      fields.some(
        (key) =>
          present(row.before[key]) &&
          (key !== 'images' || !!row.before.images?.length) &&
          JSON.stringify(row.before[key]) !== JSON.stringify(row.after[key]),
      )
    )
      overwrite++;
  }
  return {
    rows,
    fields,
    overwrite,
    errorCount: rows.filter((row) => row.errors.length).length,
  };
}
