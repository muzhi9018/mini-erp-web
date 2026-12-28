import { useQueries, useQuery } from '@tanstack/react-query';
import { useAccess, useIntl } from '@umijs/max';
import { useMemo } from 'react';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import problemZh from '@/locales/zh-CN/problem';
import {
  centsText,
  cny,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import {
  getCompletion,
  listOrderCosts,
} from '@/services/finance/salesOrderFinance';
import { getOrderPurchaseSummary } from '@/services/purchase/purchaseOrder';
import {
  listProblemRevisions,
  listProblems,
} from '@/services/sales/salesOrderProblem';
import type { LossItemDraft } from './shared';

export type SourceFetchStatus =
  | 'ready'
  | 'loading'
  | 'error'
  | 'no_permission'
  | 'incomplete';

export type SourceCandidate = {
  value: string;
  sourceType: Sales.ProblemLossSourceType;
  code: string;
  title: string;
  totalCents: bigint;
  referencedByOthersCents: bigint;
  remainingReferencableCents: bigint;
  remainingCompensableCents: bigint;
  paymentOccupiedCents: bigint;
  purchaseOrderId?: string;
  sourceProblemId?: string;
  sourceProblemNumber?: string;
  sourceProblemPaidCents?: bigint;
  sourceProblemArrangedCents?: bigint;
  sourceProblemProgress?: Sales.ProblemCompensationProgress;
  available: boolean;
  label: string;
};

export type ReferencingProblemInfo = {
  id: Sales.Id;
  problemNumber: string;
  title: string;
  amountCents: bigint;
};

export type ProtectedLossItem = {
  itemId: string;
  description: string;
  originalAmountCents: bigint;
  referencedAmountCents: bigint;
  referencingProblems: ReferencingProblemInfo[];
};

export type LossSourceAnalysis = {
  candidatesByType: Record<Sales.ProblemLossSourceType, SourceCandidate[]>;
  candidateMap: Map<string, SourceCandidate>;
  purchaseRemainingReferencable: Map<string, bigint>;
  purchaseRemainingCompensable: Map<string, bigint>;
  problemRemainingCompensable: Map<string, bigint>;
  protectedOwnItems: Map<string, ProtectedLossItem>;
  otherBorrowedFromSelfCents: bigint;
  statusByType: Record<Sales.ProblemLossSourceType, SourceFetchStatus>;
  referencesStatus: SourceFetchStatus;
};

export type CompensableLimitSummary = {
  newLossCents: bigint;
  referencedCents: bigint;
  maxCompensableCents: bigint;
  maxAllowedByReversePoolCents: bigint | null;
  effectiveMaxCompensableCents: bigint;
  unverifiedTypes: Sales.ProblemLossSourceType[];
  unknownSources: string[];
};

export type LossSourceAnalysisInput = {
  currentProblemId?: Sales.Id;
  confirmedRevision?: Sales.ProblemRevision | null;
  completion?: Finance.SalesOrderCompletion | null;
  costs?: Finance.SalesOrderCost[] | null;
  purchases?: Purchase.OrderPurchaseSummary | null;
  siblingProblems?: Sales.Problem[] | null;
  siblingRevisionsByProblemId?: Map<string, Sales.ProblemRevision[]>;
  statusByType?: Record<Sales.ProblemLossSourceType, SourceFetchStatus>;
  referencesStatus?: SourceFetchStatus;
};

function centsOf(value?: number | string | null): bigint {
  return toCents(value ?? 0) ?? 0n;
}

function maxBigInt(a: bigint, b: bigint): bigint {
  return a >= b ? a : b;
}

function minBigInt(a: bigint, b: bigint): bigint {
  return a <= b ? a : b;
}

function clampNonNegative(value: bigint): bigint {
  return value < 0n ? 0n : value;
}

function sourceKey(type: Sales.ProblemLossSourceType, id: string): string {
  return `${type}:${id}`;
}

/**
 * 与后端 SalesOrderProblemLossItemServiceImpl 保持同口径的纯函数核算：
 * 1) 汇总同订单其他已确认问题单对各来源的累计引用额与借用赔付额度；
 * 2) 计算每个来源的剩余可引用额与剩余可赔付贡献；
 * 3) 识别当前问题单已生效损失明细被其他有效问题单引用的保护关系。
 */
export function buildLossSourceAnalysis(
  input: LossSourceAnalysisInput,
  intl?: ReturnType<typeof useIntl>,
): LossSourceAnalysis {
  const currentId =
    input.currentProblemId != null ? String(input.currentProblemId) : undefined;
  const costs = input.costs ?? [];
  const purchases = (input.purchases?.purchases ?? []).filter(
    (p) => !p.cancelled && p.revisionStatus === 'APPROVED',
  );
  const siblingProblems = (input.siblingProblems ?? []).filter(
    (p) => p.status !== 'VOIDED',
  );
  const revisionsByProblem =
    input.siblingRevisionsByProblemId ??
    new Map<string, Sales.ProblemRevision[]>();

  const costToPurchase = new Map<string, string>();
  for (const cost of costs) {
    if (cost.purchaseOrderId != null) {
      costToPurchase.set(String(cost.id), String(cost.purchaseOrderId));
    }
  }

  const confirmedRevByProblem = new Map<string, Sales.ProblemRevision>();
  const problemById = new Map<string, Sales.Problem>();
  for (const prob of siblingProblems) {
    const pid = String(prob.id);
    problemById.set(pid, prob);
    const revs = revisionsByProblem.get(pid) ?? [];
    const active = revs.find((r) => r.status === 'CONFIRMED');
    if (active) {
      confirmedRevByProblem.set(pid, active);
    }
  }

  // 所有已确认问题单的明细索引：itemId -> problemId
  const itemToProblem = new Map<string, string>();
  for (const [pid, rev] of confirmedRevByProblem.entries()) {
    for (const li of rev.lossItems ?? []) {
      if (li.id != null) {
        itemToProblem.set(String(li.id), pid);
      }
    }
  }
  if (currentId && input.confirmedRevision?.lossItems) {
    for (const li of input.confirmedRevision.lossItems) {
      if (li.id != null) {
        itemToProblem.set(String(li.id), currentId);
      }
    }
  }

  // 每个已确认问题单的赔付占用额与向外借用额（镜像后端 loadProblemOccupiedAmounts + computeBorrowedFromRefs）
  const occupiedByProblem = new Map<string, bigint>();
  const borrowedByProblem = new Map<string, bigint>();
  for (const [pid, rev] of confirmedRevByProblem.entries()) {
    const prob = problemById.get(pid);
    const confirmedComp = centsOf(
      rev.compensationAmount ?? prob?.confirmedCompensationAmount,
    );
    const paymentOccupied =
      centsOf(prob?.paidCompensationAmount) +
      centsOf(prob?.unexecutedScheduledAmount);
    const occupied = maxBigInt(confirmedComp, paymentOccupied);
    occupiedByProblem.set(pid, occupied);
    const newLoss = centsOf(rev.newLossAmount);
    borrowedByProblem.set(pid, clampNonNegative(occupied - newLoss));
  }

  // 统计除当前问题单外，其他已确认问题单对单来源及采购单合并的累计引用额
  const usedByOthers = new Map<string, bigint>();
  const purchaseUsedByOthers = new Map<string, bigint>();
  for (const [pid, rev] of confirmedRevByProblem.entries()) {
    if (currentId && pid === currentId) continue;
    for (const li of rev.lossItems ?? []) {
      if (!li.sourceType || li.sourceId == null) continue;
      const amt = centsOf(li.amount);
      const sid = String(li.sourceId);
      const key = sourceKey(li.sourceType, sid);
      usedByOthers.set(key, (usedByOthers.get(key) ?? 0n) + amt);
      if (li.sourceType === 'PURCHASE_ORDER') {
        purchaseUsedByOthers.set(
          sid,
          (purchaseUsedByOthers.get(sid) ?? 0n) + amt,
        );
      } else if (li.sourceType === 'ORDER_COST') {
        const poId = costToPurchase.get(sid);
        if (poId) {
          purchaseUsedByOthers.set(
            poId,
            (purchaseUsedByOthers.get(poId) ?? 0n) + amt,
          );
        }
      }
    }
  }

  const sumOtherBorrowedForPurchase = (poId: string): bigint => {
    let total = 0n;
    for (const [pid, rev] of confirmedRevByProblem.entries()) {
      if (currentId && pid === currentId) continue;
      const borrowed = borrowedByProblem.get(pid) ?? 0n;
      if (borrowed <= 0n) continue;
      let refAmt = 0n;
      for (const li of rev.lossItems ?? []) {
        if (
          li.sourceType === 'PURCHASE_ORDER' &&
          li.sourceId != null &&
          String(li.sourceId) === poId
        ) {
          refAmt += centsOf(li.amount);
        } else if (
          li.sourceType === 'ORDER_COST' &&
          li.sourceId != null &&
          costToPurchase.get(String(li.sourceId)) === poId
        ) {
          refAmt += centsOf(li.amount);
        }
      }
      if (refAmt > 0n) {
        total += minBigInt(refAmt, borrowed);
      }
    }
    return total;
  };

  const sumOtherBorrowedForProblem = (srcProblemId: string): bigint => {
    let total = 0n;
    for (const [pid, rev] of confirmedRevByProblem.entries()) {
      if (pid === srcProblemId || (currentId && pid === currentId)) continue;
      const borrowed = borrowedByProblem.get(pid) ?? 0n;
      if (borrowed <= 0n) continue;
      let refAmt = 0n;
      for (const li of rev.lossItems ?? []) {
        if (
          li.sourceType === 'PROBLEM_LOSS_ITEM' &&
          li.sourceId != null &&
          itemToProblem.get(String(li.sourceId)) === srcProblemId
        ) {
          refAmt += centsOf(li.amount);
        }
      }
      if (refAmt > 0n) {
        total += minBigInt(refAmt, borrowed);
      }
    }
    return total;
  };

  const purchaseRemainingReferencable = new Map<string, bigint>();
  const purchaseRemainingCompensable = new Map<string, bigint>();
  const purchaseMap = new Map<string, Purchase.OrderPurchaseItemSummary>();
  for (const po of purchases) {
    const poId = String(po.purchaseOrderId);
    purchaseMap.set(poId, po);
    const totalCents = centsOf(po.totalAmount);
    const used = purchaseUsedByOthers.get(poId) ?? 0n;
    const remRef = clampNonNegative(totalCents - used);
    const paidCents = centsOf(po.paidAmount);
    const otherBorrowed = sumOtherBorrowedForPurchase(poId);
    const remComp = clampNonNegative(totalCents - paidCents - otherBorrowed);
    purchaseRemainingReferencable.set(poId, remRef);
    purchaseRemainingCompensable.set(poId, remComp);
  }

  const problemRemainingCompensable = new Map<string, bigint>();
  for (const [pid, rev] of confirmedRevByProblem.entries()) {
    if (currentId && pid === currentId) continue;
    const srcNewLoss = centsOf(rev.newLossAmount);
    const srcOccupied = occupiedByProblem.get(pid) ?? 0n;
    const otherBorrowed = sumOtherBorrowedForProblem(pid);
    problemRemainingCompensable.set(
      pid,
      clampNonNegative(srcNewLoss - srcOccupied - otherBorrowed),
    );
  }

  const label = (key: keyof typeof problemZh) =>
    intl?.formatMessage(
      { id: `problem.${key}`, defaultMessage: problemZh[key] },
      { amount: cny(0) },
    ) ?? problemZh[key].replace('{amount}', cny(0));
  const settlementCandidates: SourceCandidate[] = [];
  if (input.completion?.id && centsOf(input.completion.settlementAmount) > 0n) {
    const sid = String(input.completion.id);
    const totalCents = centsOf(input.completion.settlementAmount);
    const used = usedByOthers.get(sourceKey('ORDER_SETTLEMENT', sid)) ?? 0n;
    const remRef = clampNonNegative(totalCents - used);
    const code = input.completion.orderNumber || sid;
    settlementCandidates.push({
      value: sid,
      sourceType: 'ORDER_SETTLEMENT',
      code,
      title: code,
      totalCents,
      referencedByOthersCents: used,
      remainingReferencableCents: remRef,
      remainingCompensableCents: 0n,
      paymentOccupiedCents: totalCents,
      available: remRef > 0n,
      label: `${code} · ${label('candidateOriginal')} ${cny(centsText(totalCents))} · ${label('candidateAvailable')} ${cny(centsText(remRef))} · ${label('candidateTrace')}`,
    });
  }

  const orderCostCandidates: SourceCandidate[] = [];
  for (const cost of costs) {
    const sid = String(cost.id);
    const totalCents = centsOf(cost.amount);
    if (totalCents <= 0n) continue;
    const usedSingle = usedByOthers.get(sourceKey('ORDER_COST', sid)) ?? 0n;
    const poId =
      cost.purchaseOrderId != null ? String(cost.purchaseOrderId) : undefined;
    let remRef = clampNonNegative(totalCents - usedSingle);
    let remComp = remRef;
    let paymentOccupied = 0n;
    if (poId) {
      const poRemRef = purchaseRemainingReferencable.get(poId);
      if (poRemRef != null) {
        remRef = minBigInt(remRef, poRemRef);
      }
      const poRemComp = purchaseRemainingCompensable.get(poId) ?? 0n;
      remComp = minBigInt(remRef, poRemComp);
      paymentOccupied = centsOf(purchaseMap.get(poId)?.paidAmount);
    }
    const title = `${cost.costItemName}${cost.remark ? ` (${cost.remark})` : ''}`;
    orderCostCandidates.push({
      value: sid,
      sourceType: 'ORDER_COST',
      code: cost.costItemName,
      title,
      totalCents,
      referencedByOthersCents: usedSingle,
      remainingReferencableCents: remRef,
      remainingCompensableCents: remComp,
      paymentOccupiedCents: paymentOccupied,
      purchaseOrderId: poId,
      available: remRef > 0n,
      label: `${title} · ${label('candidateOriginal')} ${cny(centsText(totalCents))} · ${label('candidateAvailable')} ${cny(centsText(remRef))} · ${label('candidateCap')} ${cny(centsText(remComp))}`,
    });
  }

  const purchaseCandidates: SourceCandidate[] = [];
  for (const po of purchases) {
    const poId = String(po.purchaseOrderId);
    const totalCents = centsOf(po.totalAmount);
    if (totalCents <= 0n) continue;
    const used = purchaseUsedByOthers.get(poId) ?? 0n;
    const remRef = purchaseRemainingReferencable.get(poId) ?? 0n;
    const remComp = purchaseRemainingCompensable.get(poId) ?? 0n;
    const paidCents = centsOf(po.paidAmount);
    const code = po.purchaseNumber || poId;
    const title = [code, po.supplierName].filter(Boolean).join(' · ');
    purchaseCandidates.push({
      value: poId,
      sourceType: 'PURCHASE_ORDER',
      code,
      title,
      totalCents,
      referencedByOthersCents: used,
      remainingReferencableCents: remRef,
      remainingCompensableCents: remComp,
      paymentOccupiedCents: paidCents,
      purchaseOrderId: poId,
      available: remRef > 0n,
      label: `${title} · ${label('candidateOriginal')} ${cny(centsText(totalCents))} · ${label('candidateAvailable')} ${cny(centsText(remRef))} · ${label('candidatePaid')} ${cny(centsText(paidCents))} · ${label('candidateCap')} ${cny(centsText(remComp))}`,
    });
  }

  const problemLossCandidates: SourceCandidate[] = [];
  for (const prob of siblingProblems) {
    const pid = String(prob.id);
    if (currentId && pid === currentId) continue;
    const activeRev = confirmedRevByProblem.get(pid);
    if (!activeRev) continue;
    const srcOccupied = occupiedByProblem.get(pid) ?? 0n;
    const srcPaid = centsOf(prob.paidCompensationAmount);
    const srcArranged = centsOf(prob.scheduledCompensationAmount);
    const poolComp = problemRemainingCompensable.get(pid) ?? 0n;
    for (const li of activeRev.lossItems ?? []) {
      if (li.sourceType || li.id == null) continue;
      const itemId = String(li.id);
      const totalCents = centsOf(li.amount);
      if (totalCents <= 0n) continue;
      const used =
        usedByOthers.get(sourceKey('PROBLEM_LOSS_ITEM', itemId)) ?? 0n;
      const remRef = clampNonNegative(totalCents - used);
      const remComp = minBigInt(remRef, poolComp);
      problemLossCandidates.push({
        value: itemId,
        sourceType: 'PROBLEM_LOSS_ITEM',
        code: prob.problemNumber,
        title: `${prob.problemNumber} · ${li.description}`,
        totalCents,
        referencedByOthersCents: used,
        remainingReferencableCents: remRef,
        remainingCompensableCents: remComp,
        paymentOccupiedCents: srcOccupied,
        sourceProblemId: pid,
        sourceProblemNumber: prob.problemNumber,
        sourceProblemPaidCents: srcPaid,
        sourceProblemArrangedCents: srcArranged,
        sourceProblemProgress: prob.compensationProgress,
        available: remRef > 0n,
        label: `${prob.problemNumber} · ${li.description} · ${label('candidateOriginal')} ${cny(centsText(totalCents))} · ${label('candidateAvailable')} ${cny(centsText(remRef))} · ${label('candidateOccupied')} ${cny(centsText(srcOccupied))}/${cny(centsText(srcPaid))} · ${label('candidateSharedCap')} ${cny(centsText(remComp))}`,
      });
    }
  }

  const candidatesByType: Record<
    Sales.ProblemLossSourceType,
    SourceCandidate[]
  > = {
    ORDER_SETTLEMENT: settlementCandidates,
    ORDER_COST: orderCostCandidates,
    PURCHASE_ORDER: purchaseCandidates,
    PROBLEM_LOSS_ITEM: problemLossCandidates,
  };

  const candidateMap = new Map<string, SourceCandidate>();
  for (const list of Object.values(candidatesByType)) {
    for (const cand of list) {
      candidateMap.set(sourceKey(cand.sourceType, cand.value), cand);
    }
  }

  // P0-02：识别当前问题单已生效版本的哪些新增损失明细已被其他有效问题单引用
  const protectedOwnItems = new Map<string, ProtectedLossItem>();
  if (currentId && input.confirmedRevision?.lossItems?.length) {
    const ownItemsById = new Map<string, Sales.ProblemLossItem>();
    for (const li of input.confirmedRevision.lossItems) {
      if (!li.sourceType && li.id != null) {
        ownItemsById.set(String(li.id), li);
      }
    }
    for (const [pid, rev] of confirmedRevByProblem.entries()) {
      if (pid === currentId) continue;
      const prob = problemById.get(pid);
      for (const li of rev.lossItems ?? []) {
        if (li.sourceType !== 'PROBLEM_LOSS_ITEM' || li.sourceId == null) {
          continue;
        }
        const targetId = String(li.sourceId);
        const own = ownItemsById.get(targetId);
        if (!own) continue;
        const refAmt = centsOf(li.amount);
        const existing = protectedOwnItems.get(targetId);
        const refInfo: ReferencingProblemInfo = {
          id: pid,
          problemNumber: prob?.problemNumber || pid,
          title: prob?.title || '',
          amountCents: refAmt,
        };
        if (existing) {
          existing.referencedAmountCents += refAmt;
          existing.referencingProblems.push(refInfo);
        } else {
          protectedOwnItems.set(targetId, {
            itemId: targetId,
            description: own.description.trim(),
            originalAmountCents: centsOf(own.amount),
            referencedAmountCents: refAmt,
            referencingProblems: [refInfo],
          });
        }
      }
    }
  }

  const otherBorrowedFromSelfCents = currentId
    ? sumOtherBorrowedForProblem(currentId)
    : 0n;

  const defaultReady: Record<Sales.ProblemLossSourceType, SourceFetchStatus> = {
    ORDER_SETTLEMENT: 'ready',
    ORDER_COST: 'ready',
    PURCHASE_ORDER: 'ready',
    PROBLEM_LOSS_ITEM: 'ready',
  };

  return {
    candidatesByType,
    candidateMap,
    purchaseRemainingReferencable,
    purchaseRemainingCompensable,
    problemRemainingCompensable,
    protectedOwnItems,
    otherBorrowedFromSelfCents,
    statusByType: input.statusByType ?? defaultReady,
    referencesStatus: input.referencesStatus ?? 'ready',
  };
}

/** 根据草稿损失明细与已核算的来源池，精确计算本版本最高可赔付上限。 */
export function computeCompensableLimit(
  items: LossItemDraft[],
  analysis: LossSourceAnalysis,
): CompensableLimitSummary {
  let newLossCents = 0n;
  let referencedCents = 0n;
  let manualCostCents = 0n;
  const purchaseRefInDraft = new Map<string, bigint>();
  const problemRefInDraft = new Map<string, bigint>();
  const unverifiedTypeSet = new Set<Sales.ProblemLossSourceType>();
  const unknownSources: string[] = [];

  for (const item of items) {
    const parsed = parseAmountResult(item.amount, { positive: true });
    const amt = parsed.value != null ? toCents(parsed.value) : null;
    if (amt == null || amt <= 0n) continue;

    if (!item.sourceType) {
      newLossCents += amt;
      continue;
    }
    referencedCents += amt;
    if (analysis.statusByType[item.sourceType] !== 'ready') {
      unverifiedTypeSet.add(item.sourceType);
    }
    if (item.sourceType === 'ORDER_SETTLEMENT') {
      // 原订单结算仅作计损追溯，可赔付贡献固定为 0
      continue;
    }
    const sid = item.sourceId?.trim();
    if (!sid) continue;
    const cand = analysis.candidateMap.get(sourceKey(item.sourceType, sid));
    if (!cand) {
      if (analysis.statusByType[item.sourceType] === 'ready') {
        unknownSources.push(`${item.sourceType}:${sid}`);
      }
      continue;
    }
    if (item.sourceType === 'ORDER_COST') {
      if (cand.purchaseOrderId) {
        purchaseRefInDraft.set(
          cand.purchaseOrderId,
          (purchaseRefInDraft.get(cand.purchaseOrderId) ?? 0n) + amt,
        );
      } else {
        manualCostCents += amt;
      }
      continue;
    }
    if (item.sourceType === 'PURCHASE_ORDER') {
      purchaseRefInDraft.set(sid, (purchaseRefInDraft.get(sid) ?? 0n) + amt);
      continue;
    }
    if (item.sourceType === 'PROBLEM_LOSS_ITEM' && cand.sourceProblemId) {
      problemRefInDraft.set(
        cand.sourceProblemId,
        (problemRefInDraft.get(cand.sourceProblemId) ?? 0n) + amt,
      );
    }
  }

  let purchaseComp = 0n;
  for (const [poId, refAmt] of purchaseRefInDraft.entries()) {
    const remComp = analysis.purchaseRemainingCompensable.get(poId) ?? 0n;
    purchaseComp += minBigInt(refAmt, remComp);
  }

  let problemComp = 0n;
  for (const [srcPid, refAmt] of problemRefInDraft.entries()) {
    const remComp = analysis.problemRemainingCompensable.get(srcPid) ?? 0n;
    problemComp += minBigInt(refAmt, remComp);
  }

  const maxCompensableCents =
    newLossCents + manualCostCents + purchaseComp + problemComp;
  const maxAllowedByReversePoolCents =
    analysis.otherBorrowedFromSelfCents > 0n
      ? clampNonNegative(newLossCents - analysis.otherBorrowedFromSelfCents)
      : null;
  const effectiveMaxCompensableCents =
    maxAllowedByReversePoolCents != null
      ? minBigInt(maxCompensableCents, maxAllowedByReversePoolCents)
      : maxCompensableCents;

  return {
    newLossCents,
    referencedCents,
    maxCompensableCents,
    maxAllowedByReversePoolCents,
    effectiveMaxCompensableCents,
    unverifiedTypes: [...unverifiedTypeSet],
    unknownSources,
  };
}

/** 统一加载同订单下的结算、成本、采购及其他已确认问题单版本，供编辑、确认、变更、详情及重确认复用。 */
export function useOrderLossSources({
  orderId,
  currentProblemId,
  confirmedRevision,
  disabled,
  includeNonProblemSources = true,
}: {
  orderId?: Sales.Id;
  currentProblemId?: Sales.Id;
  confirmedRevision?: Sales.ProblemRevision | null;
  disabled?: boolean;
  includeNonProblemSources?: boolean;
}) {
  const { hasPermission } = useAccess();
  const intl = useIntl();
  const scopeKey = useUserScopeKey();

  const canCostQuery =
    hasPermission('sales-manager:sales-order:query-all') ||
    hasPermission('finance-manager:sales-order-cost:query') ||
    hasPermission('finance-manager:sales-order-completion:query');
  const canPurchaseQuery = hasPermission(
    'purchase-manager:purchase-order:query',
  );
  const canProblemQuery = hasPermission(
    'sales-manager:sales-order-problem:query',
  );

  const completionQuery = useQuery({
    queryKey: [
      'problem-loss-source-completion',
      scopeKey,
      orderId,
      intl.locale,
    ],
    queryFn: () => getCompletion(orderId as Sales.Id),
    enabled:
      Boolean(orderId) && includeNonProblemSources && canCostQuery && !disabled,
    retry: false,
  });

  const costsQuery = useQuery({
    queryKey: ['problem-loss-source-costs', scopeKey, orderId, intl.locale],
    queryFn: () => listOrderCosts(orderId as Sales.Id),
    enabled:
      Boolean(orderId) && includeNonProblemSources && canCostQuery && !disabled,
    retry: false,
  });

  const purchasesQuery = useQuery({
    queryKey: ['problem-loss-source-purchases', scopeKey, orderId],
    queryFn: () => getOrderPurchaseSummary(orderId as Sales.Id),
    enabled:
      Boolean(orderId) &&
      includeNonProblemSources &&
      canPurchaseQuery &&
      !disabled,
    retry: false,
  });

  const siblingProblemsQuery = useQuery({
    queryKey: ['problem-loss-source-problems', scopeKey, orderId],
    queryFn: () =>
      listProblems({
        orderId: orderId as Sales.Id,
        pageNum: 1,
        pageSize: 100,
      }),
    enabled: Boolean(orderId) && canProblemQuery && !disabled,
    retry: false,
  });

  const confirmedSiblings = useMemo(
    () =>
      (siblingProblemsQuery.data?.records ?? []).filter(
        (p) =>
          String(p.id) !== String(currentProblemId ?? '') &&
          p.status !== 'VOIDED' &&
          p.financeConfirmStatus !== 'UNCONFIRMED',
      ),
    [currentProblemId, siblingProblemsQuery.data],
  );

  const siblingRevisionQueries = useQueries({
    queries: confirmedSiblings.map((prob) => ({
      queryKey: ['problem-loss-source-revisions', scopeKey, prob.id],
      queryFn: () => listProblemRevisions(prob.id),
      enabled: !disabled && canProblemQuery,
      retry: false,
    })),
  });

  const siblingStatus: SourceFetchStatus = useMemo(() => {
    if (!orderId || disabled) return 'ready';
    if (!canProblemQuery) return 'no_permission';
    if (siblingProblemsQuery.isPending) return 'loading';
    if (siblingProblemsQuery.isError) return 'error';
    if (
      siblingProblemsQuery.data &&
      siblingProblemsQuery.data.total > siblingProblemsQuery.data.records.length
    ) {
      return 'incomplete';
    }
    if (siblingRevisionQueries.some((q) => q.isPending)) return 'loading';
    if (siblingRevisionQueries.some((q) => q.isError)) return 'error';
    return 'ready';
  }, [
    canProblemQuery,
    disabled,
    orderId,
    siblingProblemsQuery.data,
    siblingProblemsQuery.isError,
    siblingProblemsQuery.isPending,
    siblingRevisionQueries,
  ]);

  const statusByType = useMemo<
    Record<Sales.ProblemLossSourceType, SourceFetchStatus>
  >(() => {
    const mergeWithSibling = (own: SourceFetchStatus): SourceFetchStatus => {
      if (own !== 'ready') return own;
      return siblingStatus;
    };
    const settlementOwn: SourceFetchStatus = !includeNonProblemSources
      ? 'ready'
      : !canCostQuery
        ? 'no_permission'
        : completionQuery.isPending
          ? 'loading'
          : completionQuery.isError
            ? 'error'
            : 'ready';
    const costOwn: SourceFetchStatus = !includeNonProblemSources
      ? 'ready'
      : !canCostQuery
        ? 'no_permission'
        : costsQuery.isPending
          ? 'loading'
          : costsQuery.isError
            ? 'error'
            : canPurchaseQuery && purchasesQuery.isPending
              ? 'loading'
              : canPurchaseQuery && purchasesQuery.isError
                ? 'error'
                : 'ready';
    const purchaseOwn: SourceFetchStatus = !includeNonProblemSources
      ? 'ready'
      : !canPurchaseQuery
        ? 'no_permission'
        : purchasesQuery.isPending
          ? 'loading'
          : purchasesQuery.isError
            ? 'error'
            : 'ready';
    return {
      ORDER_SETTLEMENT: mergeWithSibling(settlementOwn),
      ORDER_COST: mergeWithSibling(costOwn),
      PURCHASE_ORDER: mergeWithSibling(purchaseOwn),
      PROBLEM_LOSS_ITEM: siblingStatus,
    };
  }, [
    canCostQuery,
    canPurchaseQuery,
    completionQuery.isError,
    completionQuery.isPending,
    costsQuery.isError,
    costsQuery.isPending,
    includeNonProblemSources,
    purchasesQuery.isError,
    purchasesQuery.isPending,
    siblingStatus,
  ]);

  const analysis = useMemo(() => {
    const revMap = new Map<string, Sales.ProblemRevision[]>();
    confirmedSiblings.forEach((prob, idx) => {
      const revs = siblingRevisionQueries[idx]?.data;
      if (revs) {
        revMap.set(String(prob.id), revs);
      }
    });
    return buildLossSourceAnalysis(
      {
        currentProblemId,
        confirmedRevision,
        completion: completionQuery.data,
        costs: costsQuery.data,
        purchases: purchasesQuery.data,
        siblingProblems: siblingProblemsQuery.data?.records,
        siblingRevisionsByProblemId: revMap,
        statusByType,
        referencesStatus: siblingStatus,
      },
      intl,
    );
  }, [
    intl,
    completionQuery.data,
    confirmedRevision,
    confirmedSiblings,
    costsQuery.data,
    currentProblemId,
    purchasesQuery.data,
    siblingProblemsQuery.data?.records,
    siblingRevisionQueries,
    siblingStatus,
    statusByType,
  ]);

  const isLoading = Object.values(statusByType).some((s) => s === 'loading');
  const hasError = Object.values(statusByType).some(
    (s) => s === 'error' || s === 'incomplete',
  );

  const refetchAll = async () => {
    const jobs: Promise<unknown>[] = [];
    if (includeNonProblemSources && canCostQuery) {
      jobs.push(completionQuery.refetch());
      jobs.push(costsQuery.refetch());
    }
    if (includeNonProblemSources && canPurchaseQuery) {
      jobs.push(purchasesQuery.refetch());
    }
    if (canProblemQuery) {
      jobs.push(siblingProblemsQuery.refetch());
      for (const q of siblingRevisionQueries) {
        jobs.push(q.refetch());
      }
    }
    await Promise.allSettled(jobs);
  };

  return {
    analysis,
    isLoading,
    hasError,
    refetchAll,
  };
}
