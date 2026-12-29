import {
  centsText,
  financeRoleAllowed,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';

export type AdvanceMode = 'NONE' | 'PARTIAL' | 'FULL';

export type QuantityCheck =
  | { ok: true; value: number; scaled: bigint; scale: number }
  | { ok: false; reason: 'invalid' | 'scale'; maxScale: number };

/** 校验数量格式与精度：无 SKU 手工项最多 2 位小数，SKU 来源项沿用其 quantityScale，禁止静默舍入。 */
export function validateQuantity(raw: string, maxScale = 2): QuantityCheck {
  const text = raw.trim();
  const safeMax = Math.max(0, Math.min(6, Math.trunc(maxScale)));
  if (!/^\d+(?:\.\d+)?$/.test(text)) {
    return { ok: false, reason: 'invalid', maxScale: safeMax };
  }
  const [whole, frac = ''] = text.split('.');
  if (frac.length > safeMax) {
    return { ok: false, reason: 'scale', maxScale: safeMax };
  }
  const scaled =
    BigInt(whole) * 10n ** BigInt(safeMax) + BigInt(frac.padEnd(safeMax, '0'));
  if (scaled <= 0n) {
    return { ok: false, reason: 'invalid', maxScale: safeMax };
  }
  const value = Number(text);
  if (!Number.isFinite(value) || value <= 0) {
    return { ok: false, reason: 'invalid', maxScale: safeMax };
  }
  return { ok: true, value, scaled, scale: safeMax };
}

/** 非负数量校验（收货验收/核票行允许 0，遵循最大精度且不静默舍入）。 */
export function validateNonNegativeDecimal(
  raw: string,
  maxScale = 6,
):
  | { ok: true; value: number }
  | { ok: false; reason: 'invalid' | 'scale'; maxScale: number } {
  const text = raw.trim();
  const safeMax = Math.max(0, Math.min(6, Math.trunc(maxScale)));
  if (!/^\d+(?:\.\d+)?$/.test(text)) {
    return { ok: false, reason: 'invalid', maxScale: safeMax };
  }
  const [, frac = ''] = text.split('.');
  if (frac.length > safeMax) {
    return { ok: false, reason: 'scale', maxScale: safeMax };
  }
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) {
    return { ok: false, reason: 'invalid', maxScale: safeMax };
  }
  return { ok: true, value };
}

/** 将非负十进制文本转为精确整数与小数位数，供 HALF_UP 行小计计算。 */
function parseExactDecimal(
  raw: string | number,
): { int: bigint; scale: number } | null {
  const text =
    typeof raw === 'number'
      ? Number.isFinite(raw)
        ? String(raw)
        : ''
      : raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  const [whole, frac = ''] = text.split('.');
  return { int: BigInt(`${whole}${frac}`), scale: frac.length };
}

/** 计算单行金额（分），按四舍五入（HALF_UP）与后端 BigDecimal.setScale(2, RoundingMode.HALF_UP) 对齐。 */
export function calcLineAmountCents(
  quantity: string | number,
  unitPrice: string | number,
): bigint | null {
  const q = parseExactDecimal(quantity);
  const p = parseExactDecimal(unitPrice);
  if (!q || !p) return null;
  const product = q.int * p.int;
  const totalScale = q.scale + p.scale;
  if (totalScale <= 2) {
    return product * 10n ** BigInt(2 - totalScale);
  }
  const shift = totalScale - 2;
  const divisor = 10n ** BigInt(shift);
  const quotient = product / divisor;
  const remainder = product % divisor;
  return remainder * 2n >= divisor ? quotient + 1n : quotient;
}

export function centsToNumber(cents: bigint): number {
  return Number(centsText(cents));
}

/** 确定采购项数量允许的最大小数位：订单带入 SKU 沿用其精度，无 SKU 手工采购最多 2 位小数。 */
export function resolvePurchaseLineScale(line: {
  orderItemId?: Purchase.Id | null;
  quantityScale?: number | null;
}): number {
  return line.orderItemId && line.quantityScale != null
    ? line.quantityScale
    : 2;
}

export type PurchaseLineCheck =
  | {
      ok: true;
      quantity: number;
      unitPrice: number;
      amountCents: bigint;
      maxScale: number;
    }
  | {
      ok: false;
      reason: 'qty_invalid' | 'qty_scale' | 'price_missing' | 'price_invalid';
      maxScale: number;
    };

/**
 * 统一校验单条采购明细的数量与采购单价并计算精确到分的行小计。
 * 供行小计展示、整单实时汇总及提交校验共用，避免非法输入经静默舍入参与计算。
 */
export function evaluatePurchaseLine(line: {
  orderItemId?: Purchase.Id | null;
  quantityScale?: number | null;
  quantity: string;
  unitPrice: string;
}): PurchaseLineCheck {
  const maxScale = resolvePurchaseLineScale(line);
  const qtyCheck = validateQuantity(line.quantity, maxScale);
  if (!qtyCheck.ok) {
    return {
      ok: false,
      reason: qtyCheck.reason === 'scale' ? 'qty_scale' : 'qty_invalid',
      maxScale: qtyCheck.maxScale,
    };
  }
  if (!line.unitPrice.trim()) {
    return { ok: false, reason: 'price_missing', maxScale: qtyCheck.scale };
  }
  const priceRes = parseAmountResult(line.unitPrice, { allowZero: true });
  if (priceRes.value == null) {
    return { ok: false, reason: 'price_invalid', maxScale: qtyCheck.scale };
  }
  const amountCents = calcLineAmountCents(line.quantity, line.unitPrice);
  if (amountCents == null) {
    return { ok: false, reason: 'price_invalid', maxScale: qtyCheck.scale };
  }
  return {
    ok: true,
    quantity: qtyCheck.value,
    unitPrice: priceRes.value,
    amountCents,
    maxScale: qtyCheck.scale,
  };
}

export type SplitCalculation = {
  totalCents: bigint;
  advanceCents: bigint | null;
  directCents: bigint | null;
  depositCents: bigint | null;
  balanceCents: bigint | null;
  advancePercent: number;
  directPercent: number;
};

/** 计算员工垫付 / 公司直付 / 订金 / 尾款拆分（精确到分，覆盖 100 = 30 + 20 + 50）。 */
export function calcPurchaseSplit(input: {
  totalCents: bigint;
  advanceMode: AdvanceMode;
  partialAdvanceRaw: string;
  paymentTerm: Purchase.PaymentTerm;
  depositRaw: string;
}): SplitCalculation {
  const {
    totalCents,
    advanceMode,
    partialAdvanceRaw,
    paymentTerm,
    depositRaw,
  } = input;
  let advanceCents: bigint | null = 0n;
  if (advanceMode === 'NONE') {
    advanceCents = 0n;
  } else if (advanceMode === 'FULL') {
    advanceCents = totalCents;
  } else {
    advanceCents = partialAdvanceRaw.trim() ? toCents(partialAdvanceRaw) : null;
  }

  const directCents =
    advanceCents == null
      ? null
      : totalCents >= advanceCents
        ? totalCents - advanceCents
        : null;

  let depositCents: bigint | null = null;
  let balanceCents: bigint | null = null;
  if (directCents != null && directCents > 0n) {
    if (paymentTerm === 'SPLIT') {
      const parsedDeposit = depositRaw.trim() ? toCents(depositRaw) : null;
      depositCents = parsedDeposit;
      if (
        parsedDeposit != null &&
        parsedDeposit > 0n &&
        parsedDeposit < directCents
      ) {
        balanceCents = directCents - parsedDeposit;
      }
    } else {
      depositCents = 0n;
      balanceCents = 0n;
    }
  } else if (directCents === 0n) {
    depositCents = 0n;
    balanceCents = 0n;
  }

  let advancePercent = 0;
  let directPercent = 0;
  if (totalCents > 0n && advanceCents != null && directCents != null) {
    advancePercent = Math.max(
      0,
      Math.min(100, Number((advanceCents * 100n) / totalCents)),
    );
    directPercent = Math.max(0, 100 - advancePercent);
  }

  return {
    totalCents,
    advanceCents,
    directCents,
    depositCents,
    balanceCents,
    advancePercent,
    directPercent,
  };
}

export function detectAdvanceMode(
  totalAmount?: number | null,
  advanceAmount?: number | null,
): AdvanceMode {
  const total = toCents(totalAmount ?? 0) ?? 0n;
  const adv = toCents(advanceAmount ?? 0) ?? 0n;
  if (adv <= 0n) return 'NONE';
  if (total > 0n && adv >= total) return 'FULL';
  return 'PARTIAL';
}

export type CancelBlockerCode =
  | 'HAS_ADVANCE'
  | 'HAS_PAID'
  | 'HAS_RECEIPT'
  | 'HAS_COST'
  | 'HAS_UNKNOWN'
  | 'ORDER_COMPLETED';

/** 检查采购普通取消的 6 项阻断条件（任一命中即禁止取消）。 */
export function computeCancelBlockers(
  order: Purchase.PurchaseOrder,
): CancelBlockerCode[] {
  const blockers: CancelBlockerCode[] = [];
  const rev = order.currentRevision;
  const advanceCents = toCents(rev?.advanceAmount ?? 0) ?? 0n;
  if (advanceCents > 0n) blockers.push('HAS_ADVANCE');

  const paidFromPayable = toCents(order.payable?.paidAmount ?? 0) ?? 0n;
  const paidFromPayments = (order.payments ?? []).reduce(
    (sum, p) => sum + (toCents(p.netPaidAmount ?? 0) ?? 0n),
    0n,
  );
  const paidByWriteoff =
    order.writeoffStatus === 'PARTIAL' || order.writeoffStatus === 'SETTLED';
  if (paidFromPayable > 0n || paidFromPayments > 0n || paidByWriteoff) {
    blockers.push('HAS_PAID');
  }

  if (
    order.receipt != null ||
    order.receiptStatus === 'ACCEPTED' ||
    order.receiptStatus === 'EXCEPTION'
  ) {
    blockers.push('HAS_RECEIPT');
  }

  const confirmedCost = toCents(order.confirmedCostAmount ?? 0) ?? 0n;
  if (confirmedCost > 0n) blockers.push('HAS_COST');

  if (order.hasUnknownPayment) blockers.push('HAS_UNKNOWN');

  if (order.orderStatus === 'COMPLETED') blockers.push('ORDER_COMPLETED');

  return blockers;
}

export type PaidProtectionViolation =
  | { code: 'ADVANCE_LOWER'; next: string; paid: string }
  | { code: 'DIRECT_LOWER'; next: string; paid: string }
  | { code: 'EMPLOYEE_CHANGED' }
  | { code: 'SUPPLIER_CHANGED' }
  | { code: 'TERM_CHANGED' }
  | {
      code: 'STAGE_LOWER';
      stage: Finance.PaymentStage;
      next: string;
      paid: string;
    };

/** 校验采购变更提交/审批时的已实付保护规则（C4）。 */
export function validateChangePaidProtection(params: {
  currentRevision: Purchase.PurchaseOrderRevision;
  payments: Finance.PaymentOrder[];
  nextSupplierId: Purchase.Id;
  nextAdvanceCents: bigint;
  nextDirectCents: bigint;
  nextEmployeeId?: Purchase.Id | null;
  nextPaymentTerm?: Purchase.PaymentTerm | null;
  nextDepositCents?: bigint | null;
  nextBalanceCents?: bigint | null;
}): PaidProtectionViolation[] {
  const {
    currentRevision,
    payments,
    nextSupplierId,
    nextAdvanceCents,
    nextDirectCents,
    nextEmployeeId,
    nextPaymentTerm,
    nextDepositCents,
    nextBalanceCents,
  } = params;
  const violations: PaidProtectionViolation[] = [];
  const stagePaid = new Map<Finance.PaymentStage, bigint>();
  let employeePaid = 0n;
  for (const p of payments) {
    const net = toCents(p.netPaidAmount ?? 0) ?? 0n;
    if (net <= 0n) continue;
    if (p.sourceType === 'REIMBURSEMENT') {
      employeePaid += net;
    } else if (p.sourceType === 'PURCHASE' && p.paymentStage) {
      stagePaid.set(
        p.paymentStage,
        (stagePaid.get(p.paymentStage) ?? 0n) + net,
      );
    }
  }
  const depositPaid = stagePaid.get('DEPOSIT') ?? 0n;
  const balancePaid = stagePaid.get('BALANCE') ?? 0n;
  const fullPaid = stagePaid.get('FULL') ?? 0n;
  const supplierPaid = depositPaid + balancePaid + fullPaid;
  const anyPaid = employeePaid + supplierPaid;

  if (nextAdvanceCents < employeePaid) {
    violations.push({
      code: 'ADVANCE_LOWER',
      next: centsText(nextAdvanceCents),
      paid: centsText(employeePaid),
    });
  }
  if (nextDirectCents < supplierPaid) {
    violations.push({
      code: 'DIRECT_LOWER',
      next: centsText(nextDirectCents),
      paid: centsText(supplierPaid),
    });
  }
  if (
    employeePaid > 0n &&
    String(nextEmployeeId ?? '') !== String(currentRevision.employeeId ?? '')
  ) {
    violations.push({ code: 'EMPLOYEE_CHANGED' });
  }
  if (
    anyPaid > 0n &&
    String(nextSupplierId) !== String(currentRevision.supplierId)
  ) {
    violations.push({ code: 'SUPPLIER_CHANGED' });
  }
  if (
    supplierPaid > 0n &&
    currentRevision.paymentTerm &&
    nextPaymentTerm !== currentRevision.paymentTerm
  ) {
    violations.push({ code: 'TERM_CHANGED' });
  }
  if (nextPaymentTerm === 'SPLIT') {
    const nextDep = nextDepositCents ?? 0n;
    const nextBal = nextBalanceCents ?? 0n;
    if (depositPaid > 0n && nextDep < depositPaid) {
      violations.push({
        code: 'STAGE_LOWER',
        stage: 'DEPOSIT',
        next: centsText(nextDep),
        paid: centsText(depositPaid),
      });
    }
    if (balancePaid > 0n && nextBal < balancePaid) {
      violations.push({
        code: 'STAGE_LOWER',
        stage: 'BALANCE',
        next: centsText(nextBal),
        paid: centsText(balancePaid),
      });
    }
  } else if (fullPaid > 0n && nextDirectCents < fullPaid) {
    violations.push({
      code: 'STAGE_LOWER',
      stage: 'FULL',
      next: centsText(nextDirectCents),
      paid: centsText(fullPaid),
    });
  }
  return violations;
}

/** 校验收货验收是否必须填写异常/处理说明：任一行数量不符或质量不通过即必填。 */
export function receiptNeedsRemark(
  items: {
    quantity: string | number;
    orderedQuantity: number;
    qualityPassed: boolean;
  }[],
): boolean {
  return items.some((line) => {
    if (!line.qualityPassed) return true;
    const actual = Number(line.quantity);
    if (!Number.isFinite(actual)) return true;
    return Math.abs(actual - line.orderedQuantity) > 1e-6;
  });
}

/** 校验逐行发票小计之和是否严格等于发票全额（精确到分）。 */
export function checkInvoiceTotalSum(
  items: { quantity: string | number; unitPrice: string | number }[],
  totalRaw: string | number,
): { ok: boolean; sumCents: bigint | null; totalCents: bigint | null } {
  const totalCents = toCents(totalRaw);
  if (totalCents == null || totalCents <= 0n) {
    return { ok: false, sumCents: null, totalCents };
  }
  let sumCents = 0n;
  for (const line of items) {
    const lineCents = calcLineAmountCents(line.quantity, line.unitPrice);
    if (lineCents == null) {
      return { ok: false, sumCents: null, totalCents };
    }
    sumCents += lineCents;
  }
  return { ok: sumCents === totalCents, sumCents, totalCents };
}

/** 采购单维护权：财务/管理员或本单创建者。 */
export function canMaintainPurchase(
  order: Pick<Purchase.PurchaseOrder, 'createUser'>,
  user?: Auth.CurrentUser | null,
): boolean {
  if (!user) return false;
  if (financeRoleAllowed(user.roleCode)) return true;
  return Boolean(
    order.createUser != null && String(order.createUser) === String(user.id),
  );
}
