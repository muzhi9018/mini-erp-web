import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Link } from '@umijs/max';
import { Empty, Tag, Timeline } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import type zh from '@/locales/zh-CN/problem';
import problemZh from '@/locales/zh-CN/problem';
import {
  centsText,
  cny,
  isVersionConflict,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import { paymentDetailPath } from '@/pages/purchase-manager/shared/ui';
import { dateText } from '@/utils/date';
import {
  computeCompensableLimit,
  type LossSourceAnalysis,
} from './lossSources';

export const problemPath = '/sales-manager/problem-order';
export const problemCreatePath = `${problemPath}/create`;
export const problemDetailPath = (id: Sales.Id) =>
  `${problemPath}/${encodeURIComponent(String(id))}`;
export const problemEditPath = (id: Sales.Id) =>
  `${problemPath}/${encodeURIComponent(String(id))}/edit`;

export type ProblemTextKey = keyof typeof zh;

export const PROBLEM_TYPES: Sales.ProblemType[] = [
  'QUALITY',
  'DAMAGE_SHORTAGE',
  'DELAY',
  'RESHIPMENT',
  'DISCOUNT',
  'OTHER',
];

export const LOSS_SOURCE_TYPES: Sales.ProblemLossSourceType[] = [
  'ORDER_SETTLEMENT',
  'ORDER_COST',
  'PURCHASE_ORDER',
  'PROBLEM_LOSS_ITEM',
];

export const PROBLEM_STATUSES: Sales.ProblemStatus[] = [
  'DRAFT',
  'PROCESSING',
  'CLOSED',
  'VOIDED',
];

export const COMPENSATION_PROGRESSES: Sales.ProblemCompensationProgress[] = [
  'NO_COMPENSATION',
  'PENDING',
  'PARTIAL',
  'PAID',
  'UNKNOWN',
];

export function problemTypeKey(
  type?: Sales.ProblemType | null,
): ProblemTextKey {
  if (type === 'QUALITY') return 'typeQuality';
  if (type === 'DAMAGE_SHORTAGE') return 'typeDamageShortage';
  if (type === 'DELAY') return 'typeDelay';
  if (type === 'RESHIPMENT') return 'typeReshipment';
  if (type === 'DISCOUNT') return 'typeDiscount';
  return 'typeOther';
}

export function lossSourceTypeKey(
  sourceType?: Sales.ProblemLossSourceType | null,
): ProblemTextKey {
  if (sourceType === 'ORDER_SETTLEMENT') return 'lossSourceOrderSettlement';
  if (sourceType === 'ORDER_COST') return 'lossSourceOrderCost';
  if (sourceType === 'PURCHASE_ORDER') return 'lossSourcePurchaseOrder';
  if (sourceType === 'PROBLEM_LOSS_ITEM') return 'lossSourceProblemLossItem';
  return 'lossSourceNew';
}

export function revisionStatusKey(
  status?: Sales.ProblemRevisionStatus | null,
): ProblemTextKey {
  if (status === 'CONFIRMED') return 'revConfirmed';
  if (status === 'SUPERSEDED') return 'revSuperseded';
  if (status === 'VOIDED') return 'revVoided';
  return 'revDraft';
}

export function changeActionKey(
  action?: Sales.ProblemChangeAction | string | null,
): ProblemTextKey {
  const map: Record<Sales.ProblemChangeAction, ProblemTextKey> = {
    CREATE_DRAFT: 'actCreateDraft',
    CREATE: 'actCreate',
    UPDATE: 'actUpdate',
    START_PROCESSING: 'actStartProcessing',
    SUPPLEMENT_RESOLUTION: 'actSupplementResolution',
    CONFIRM: 'actConfirm',
    SUBMIT_CHANGE: 'actSubmitChange',
    RECONFIRM: 'actReconfirm',
    CLOSE: 'actClose',
    VOID: 'actVoid',
    ARRANGE_PAYMENT: 'actArrangePayment',
    OFFLINE_PAYMENT: 'actOfflinePayment',
    EXECUTE_PAYMENT: 'actExecutePayment',
    RECORD_UNKNOWN: 'actRecordUnknown',
    CONFIRM_SUCCESS: 'actConfirmSuccess',
    CONFIRM_FAILED: 'actConfirmFailed',
    FUND_REFUND: 'actFundRefund',
    FUND_REVERSE: 'actFundReverse',
    FUND_CORRECT: 'actFundCorrect',
  };
  return (action && map[action as Sales.ProblemChangeAction]) || 'actUpdate';
}

export function ProblemStatusTag({
  status,
}: {
  status?: Sales.ProblemStatus | null;
}) {
  const t = useI18n();
  if (status === 'CLOSED')
    return <Tag color="green">{t('problem.statusClosed', '已关闭')}</Tag>;
  if (status === 'VOIDED')
    return <Tag color="red">{t('problem.statusVoided', '已作废')}</Tag>;
  if (status === 'PROCESSING') {
    return <Tag color="blue">{t('problem.statusProcessing', '处理中')}</Tag>;
  }
  return <Tag color="orange">{t('problem.statusDraft', '草稿')}</Tag>;
}

export function FinanceConfirmStatusTag({
  status,
}: {
  status?: Sales.ProblemFinanceConfirmStatus | null;
}) {
  const t = useI18n();
  if (status === 'CONFIRMED') {
    return <Tag color="green">{t('problem.confirmConfirmed', '已确认')}</Tag>;
  }
  if (status === 'CHANGE_PENDING') {
    return (
      <Tag color="orange">
        {t('problem.confirmChangePending', '变更待确认')}
      </Tag>
    );
  }
  return <Tag color="default">{t('problem.confirmUnconfirmed', '未确认')}</Tag>;
}

export function CompensationProgressTag({
  progress,
  financeConfirmStatus,
}: {
  progress?: Sales.ProblemCompensationProgress | null;
  financeConfirmStatus?: Sales.ProblemFinanceConfirmStatus | null;
}) {
  const t = useI18n();
  if (financeConfirmStatus === 'UNCONFIRMED') {
    return <Tag color="default">{t('problem.compUnconfirmed', '待确认')}</Tag>;
  }
  if (progress === 'PAID')
    return <Tag color="green">{t('problem.compPaid', '已付清')}</Tag>;
  if (progress === 'NO_COMPENSATION') {
    return (
      <Tag color="green">{t('problem.compNoCompensation', '无需赔付')}</Tag>
    );
  }
  if (progress === 'UNKNOWN') {
    return <Tag color="red">{t('problem.compUnknown', '结果待核对')}</Tag>;
  }
  if (progress === 'PARTIAL') {
    return <Tag color="orange">{t('problem.compPartial', '部分已付')}</Tag>;
  }
  return <Tag color="orange">{t('problem.compPending', '待支付')}</Tag>;
}

export function DeductionStatusTag({
  status,
}: {
  status?: Sales.ProblemDeductionStatus | null;
}) {
  const t = useI18n();
  if (status === 'PENDING') {
    return <Tag color="orange">{t('problem.deductionPending', '待处理')}</Tag>;
  }
  return (
    <Tag color="default">{t('problem.deductionNone', '不扣（公司承担）')}</Tag>
  );
}

export type LossItemDraft = {
  key: string;
  id?: Sales.Id;
  description: string;
  amount: string;
  sourceType?: Sales.ProblemLossSourceType;
  sourceId?: string;
};

/** 识别需要重新加载最新数据的并发版本、同源额度或引用保护类业务冲突。 */
export function isReloadableProblemError(error: unknown): boolean {
  if (isVersionConflict(error)) return true;
  const code =
    (error as { info?: { code?: string } } | undefined)?.info?.code ?? '';
  return [
    'order.problem.compensation-exceeds-compensable',
    'order.problem.loss-source-exceeds',
    'order.problem.loss-source-not-found',
    'order.problem.change-referenced-loss-protected',
    'order.problem.compensation-reduction-ambiguous',
    'order.problem.compensation-below-paid',
    'order.problem.void-referenced-by-other',
    'order.problem.deduction-exceeds',
  ].includes(code);
}

export type LossItemsSummary = {
  totalCents: bigint;
  newLossCents: bigint;
  referencedCents: bigint;
  validCount: number;
  invalidCount: number;
};

/** 按整型分精确汇总损失组成明细，区分本次新增计损与已计损引用。 */
export function summarizeLossItems(items: LossItemDraft[]): LossItemsSummary {
  let totalCents = 0n;
  let newLossCents = 0n;
  let referencedCents = 0n;
  let validCount = 0;
  let invalidCount = 0;
  for (const item of items) {
    const parsed = parseAmountResult(item.amount, { positive: true });
    const cents = parsed.value != null ? toCents(parsed.value) : null;
    if (cents == null || cents <= 0n) {
      invalidCount += 1;
      continue;
    }
    validCount += 1;
    totalCents += cents;
    if (item.sourceType) {
      referencedCents += cents;
    } else {
      newLossCents += cents;
    }
  }
  return {
    totalCents,
    newLossCents,
    referencedCents,
    validCount,
    invalidCount,
  };
}

export type FinancialDraftState = {
  lossAmountRaw: string;
  lossRemark: string;
  lossItems: LossItemDraft[];
  needCompensation: boolean;
  compensationAmountRaw: string;
  compensationRemark: string;
  needDeduction: boolean;
  deductionAmountRaw: string;
  deductionReason: string;
  deductionBasis: string;
};

export type FinancialValidationOptions = {
  requireLossAmount: boolean;
  paidCompensationAmount?: number | null;
  salesCommissionDeductible?: boolean | null;
  salesCommissionAvailable?: number | null;
  lossSourceAnalysis?: LossSourceAnalysis;
  enforceProtectedItems?: boolean;
  requireVerifiedSources?: boolean;
};

export type FinancialValidationResult =
  | {
      ok: true;
      empty: boolean;
      payload?: {
        lossAmount: number;
        newLossAmount: number;
        lossRemark: string | null;
        lossItems: Sales.ProblemLossItem[];
        compensationAmount: number;
        compensationRemark: string | null;
        deductionAmount: number;
        deductionReason: string | null;
        deductionBasis: string | null;
      };
    }
  | {
      ok: false;
      errorKey: ProblemTextKey;
      errorValues?: Record<string, string | number>;
    };

/** 校验并规范化问题单人民币损失、明细、赔付与例外扣成入参。 */
export function validateFinancialDraft(
  state: FinancialDraftState,
  options: FinancialValidationOptions,
): FinancialValidationResult {
  const hasAny =
    state.lossAmountRaw.trim() !== '' ||
    state.lossRemark.trim() !== '' ||
    state.lossItems.length > 0 ||
    state.needCompensation ||
    state.needDeduction;

  if (!hasAny && !options.requireLossAmount) {
    return { ok: true, empty: true };
  }

  if (state.lossAmountRaw.trim() === '') {
    return { ok: false, errorKey: 'valLossAmountRequired' };
  }
  const parsedLoss = parseAmountResult(state.lossAmountRaw, {
    allowZero: true,
  });
  const lossCents = parsedLoss.value != null ? toCents(parsedLoss.value) : null;
  if (parsedLoss.value == null || lossCents == null || lossCents < 0n) {
    return { ok: false, errorKey: 'valLossAmountInvalid' };
  }

  const normalizedItems: Sales.ProblemLossItem[] = [];
  const analysis = options.lossSourceAnalysis;
  if (lossCents === 0n) {
    if (
      options.enforceProtectedItems &&
      analysis &&
      analysis.protectedOwnItems.size > 0
    ) {
      const first = [...analysis.protectedOwnItems.values()][0];
      return {
        ok: false,
        errorKey: 'valProtectedLossItemViolation',
        errorValues: {
          problems: first.referencingProblems
            .map((p) => p.problemNumber)
            .join('、'),
          item: first.description,
          amount: cny(centsText(first.referencedAmountCents)),
        },
      };
    }
    if (state.lossItems.length > 0) {
      return { ok: false, errorKey: 'valLossItemsForbiddenWhenZero' };
    }
  } else {
    if (state.lossItems.length === 0) {
      return { ok: false, errorKey: 'valLossItemsRequired' };
    }
    const seenSources = new Set<string>();
    const purchaseRefInDraft = new Map<string, bigint>();
    for (let i = 0; i < state.lossItems.length; i += 1) {
      const item = state.lossItems[i];
      const idx = i + 1;
      if (!item.description.trim()) {
        return {
          ok: false,
          errorKey: 'valLossItemDescRequired',
          errorValues: { index: idx },
        };
      }
      const parsedItem = parseAmountResult(item.amount, { positive: true });
      const itemCents =
        parsedItem.value != null ? toCents(parsedItem.value) : null;
      if (parsedItem.value == null || itemCents == null || itemCents <= 0n) {
        return {
          ok: false,
          errorKey: 'valLossItemAmountInvalid',
          errorValues: { index: idx },
        };
      }
      if (item.sourceType && !item.sourceId?.trim()) {
        return {
          ok: false,
          errorKey: 'valLossItemSourceRequired',
          errorValues: { index: idx },
        };
      }
      if (item.sourceType && item.sourceId?.trim()) {
        const sid = item.sourceId.trim();
        const key = `${item.sourceType}:${sid}`;
        if (seenSources.has(key)) {
          return {
            ok: false,
            errorKey: 'valLossItemSourceDuplicate',
            errorValues: { index: idx },
          };
        }
        seenSources.add(key);
        if (analysis && analysis.statusByType[item.sourceType] === 'ready') {
          const cand = analysis.candidateMap.get(key);
          if (cand) {
            if (itemCents > cand.remainingReferencableCents) {
              return {
                ok: false,
                errorKey: 'valLossItemSourceExceeds',
                errorValues: {
                  index: idx,
                  max: cny(centsText(cand.remainingReferencableCents)),
                },
              };
            }
            if (cand.purchaseOrderId) {
              purchaseRefInDraft.set(
                cand.purchaseOrderId,
                (purchaseRefInDraft.get(cand.purchaseOrderId) ?? 0n) +
                  itemCents,
              );
            }
          }
        }
      }
      normalizedItems.push({
        ...(item.id ? { id: item.id } : {}),
        description: item.description.trim(),
        amount: parsedItem.value,
        sourceType: item.sourceType ?? null,
        sourceId: item.sourceType ? item.sourceId?.trim() || null : null,
        sortOrder: i,
      });
    }
    if (analysis) {
      for (const [poId, refAmt] of purchaseRefInDraft.entries()) {
        const poRem = analysis.purchaseRemainingReferencable.get(poId);
        if (poRem != null && refAmt > poRem) {
          return {
            ok: false,
            errorKey: 'valLossSourcePurchaseExceeds',
            errorValues: { max: cny(centsText(poRem)) },
          };
        }
      }
    }
    const summary = summarizeLossItems(state.lossItems);
    if (summary.totalCents !== lossCents) {
      return {
        ok: false,
        errorKey: 'valLossItemsSumMismatch',
        errorValues: {
          sum: cny(centsText(summary.totalCents)),
          loss: cny(centsText(lossCents)),
        },
      };
    }
  }

  // P0-02：校验被其他有效问题单引用的原确认新增损失明细未被删除、改来源、改名或降额至已引用额以下
  if (
    options.enforceProtectedItems &&
    analysis &&
    analysis.protectedOwnItems.size > 0
  ) {
    const usedIndices = new Set<number>();
    for (const prot of analysis.protectedOwnItems.values()) {
      let matchedIdx = -1;
      for (let i = 0; i < state.lossItems.length; i += 1) {
        if (usedIndices.has(i)) continue;
        const row = state.lossItems[i];
        if (row.sourceType) continue;
        if (
          row.description.trim() === prot.description &&
          (row.id == null || String(row.id) === prot.itemId)
        ) {
          matchedIdx = i;
          break;
        }
      }
      if (matchedIdx < 0) {
        return {
          ok: false,
          errorKey: 'valProtectedLossItemViolation',
          errorValues: {
            problems: prot.referencingProblems
              .map((p) => p.problemNumber)
              .join('、'),
            item: prot.description,
            amount: cny(centsText(prot.referencedAmountCents)),
          },
        };
      }
      const matchedRow = state.lossItems[matchedIdx];
      const matchedParsed = parseAmountResult(matchedRow.amount, {
        positive: true,
      });
      const matchedCents =
        matchedParsed.value != null ? toCents(matchedParsed.value) : null;
      if (matchedCents == null || matchedCents < prot.referencedAmountCents) {
        return {
          ok: false,
          errorKey: 'valProtectedLossItemViolation',
          errorValues: {
            problems: prot.referencingProblems
              .map((p) => p.problemNumber)
              .join('、'),
            item: prot.description,
            amount: cny(centsText(prot.referencedAmountCents)),
          },
        };
      }
      usedIndices.add(matchedIdx);
    }
  }

  const summary = summarizeLossItems(state.lossItems);
  const newLossCents = lossCents === 0n ? 0n : summary.newLossCents;
  const compLimit = analysis
    ? computeCompensableLimit(state.lossItems, analysis)
    : undefined;

  let compCents = 0n;
  let compValue = 0;
  if (state.needCompensation) {
    const parsedComp = parseAmountResult(state.compensationAmountRaw, {
      positive: true,
    });
    const parsedCompCents =
      parsedComp.value != null ? toCents(parsedComp.value) : null;
    if (
      parsedComp.value == null ||
      parsedCompCents == null ||
      parsedCompCents <= 0n
    ) {
      return { ok: false, errorKey: 'valCompensationRequired' };
    }
    if (parsedCompCents > lossCents) {
      return { ok: false, errorKey: 'valCompensationExceedsLoss' };
    }
    if (compLimit) {
      if (
        compLimit.unverifiedTypes.length === 0 &&
        compLimit.unknownSources.length === 0
      ) {
        if (parsedCompCents > compLimit.effectiveMaxCompensableCents) {
          return {
            ok: false,
            errorKey: 'valCompensationExceedsCompensable',
            errorValues: {
              max: cny(centsText(compLimit.effectiveMaxCompensableCents)),
            },
          };
        }
      } else if (
        options.requireVerifiedSources &&
        parsedCompCents > compLimit.newLossCents
      ) {
        return { ok: false, errorKey: 'valLossSourceUnverified' };
      }
    }
    compCents = parsedCompCents;
    compValue = parsedComp.value;
  }

  const paidCents = toCents(options.paidCompensationAmount ?? 0) ?? 0n;
  if (paidCents > 0n && compCents < paidCents) {
    return {
      ok: false,
      errorKey: 'valCompensationBelowPaid',
      errorValues: { paid: cny(centsText(paidCents)) },
    };
  }

  let dedValue = 0;
  if (state.needDeduction) {
    if (options.salesCommissionDeductible === false) {
      return { ok: false, errorKey: 'valDeductionNoBasis' };
    }
    const parsedDed = parseAmountResult(state.deductionAmountRaw, {
      positive: true,
    });
    const dedCents = parsedDed.value != null ? toCents(parsedDed.value) : null;
    if (parsedDed.value == null || dedCents == null || dedCents <= 0n) {
      return { ok: false, errorKey: 'valDeductionRequired' };
    }
    if (dedCents > lossCents) {
      return { ok: false, errorKey: 'valDeductionExceedsLoss' };
    }
    if (options.salesCommissionAvailable != null) {
      const availCents = toCents(options.salesCommissionAvailable) ?? 0n;
      if (dedCents > availCents) {
        return {
          ok: false,
          errorKey: 'valDeductionExceedsAvailable',
          errorValues: { available: cny(centsText(availCents)) },
        };
      }
    }
    if (!state.deductionReason.trim()) {
      return { ok: false, errorKey: 'valDeductionReasonRequired' };
    }
    if (!state.deductionBasis.trim()) {
      return { ok: false, errorKey: 'valDeductionBasisRequired' };
    }
    dedValue = parsedDed.value;
  }

  return {
    ok: true,
    empty: false,
    payload: {
      lossAmount: parsedLoss.value,
      newLossAmount: Number(centsText(newLossCents)),
      lossRemark: state.lossRemark.trim() || null,
      lossItems: normalizedItems,
      compensationAmount: compValue,
      compensationRemark: state.needCompensation
        ? state.compensationRemark.trim() || null
        : null,
      deductionAmount: dedValue,
      deductionReason: state.needDeduction
        ? state.deductionReason.trim()
        : null,
      deductionBasis: state.needDeduction ? state.deductionBasis.trim() : null,
    },
  };
}

export type RevisionDiffRow = {
  key: 'loss' | 'newLoss' | 'compensation' | 'deduction' | 'companyBear';
  labelKey: ProblemTextKey;
  before: number;
  after: number;
  delta: number;
  changed: boolean;
};

/** 计算当前生效财务版本与待确认变更版本之间的逐项差额。 */
export function ProblemDiffTable({
  rows,
  minimum = 520,
}: {
  rows: RevisionDiffRow[];
  minimum?: number;
}) {
  const t = useI18n();
  const columns: ProColumns<RevisionDiffRow>[] = [
    {
      title: t('problem.detailDiffField', '核对项'),
      key: 'field',
      render: (_, row) =>
        t(
          `problem.${row.labelKey}`,
          (problemZh as Record<string, string>)[row.labelKey],
        ),
    },
    {
      title: t('problem.detailDiffBefore', '当前生效值（CNY）'),
      key: 'before',
      align: 'right',
      render: (_, row) => (
        <span className="tabular-nums">{cny(row.before)}</span>
      ),
    },
    {
      title: t('problem.detailDiffAfter', '待确认新值（CNY）'),
      key: 'after',
      align: 'right',
      render: (_, row) => (
        <span className="font-semibold tabular-nums">{cny(row.after)}</span>
      ),
    },
    {
      title: t('problem.detailDiffDelta', '差额（CNY）'),
      key: 'delta',
      align: 'right',
      render: (_, row) => (
        <span
          className={`tabular-nums ${row.changed ? 'font-semibold text-[var(--ant-color-warning-text-active)]' : ''}`}
        >
          {signedDeltaText(row.delta)}
        </span>
      ),
    },
  ];
  return (
    <ProTable<RevisionDiffRow>
      rowKey="key"
      columns={columns}
      dataSource={rows}
      search={false}
      options={false}
      dateFormatter="string"
      pagination={false}
      toolBarRender={false}
      cardProps={false}
      scroll={{ x: minimum }}
    />
  );
}

export function computeRevisionDiff(
  confirmed?: Sales.ProblemRevision | null,
  draft?: Sales.ProblemRevision | null,
): RevisionDiffRow[] {
  if (!confirmed || !draft) return [];
  const makeRow = (
    key: RevisionDiffRow['key'],
    labelKey: ProblemTextKey,
    beforeVal?: number | null,
    afterVal?: number | null,
  ): RevisionDiffRow => {
    const bCents = toCents(beforeVal ?? 0) ?? 0n;
    const aCents = toCents(afterVal ?? 0) ?? 0n;
    const dCents = aCents - bCents;
    return {
      key,
      labelKey,
      before: Number(centsText(bCents)),
      after: Number(centsText(aCents)),
      delta: Number(centsText(dCents)),
      changed: dCents !== 0n,
    };
  };
  return [
    makeRow('loss', 'fieldLossAmount', confirmed.lossAmount, draft.lossAmount),
    makeRow(
      'newLoss',
      'statNewLoss',
      confirmed.newLossAmount,
      draft.newLossAmount,
    ),
    makeRow(
      'compensation',
      'fieldCompensationAmount',
      confirmed.compensationAmount,
      draft.compensationAmount,
    ),
    makeRow(
      'deduction',
      'fieldDeductionAmount',
      confirmed.deductionAmount,
      draft.deductionAmount,
    ),
    makeRow(
      'companyBear',
      'fieldPlannedCompanyBear',
      confirmed.plannedCompanyBearAmount,
      draft.plannedCompanyBearAmount,
    ),
  ];
}

export type CloseCheckItem = {
  key: string;
  labelKey: ProblemTextKey;
  passed: boolean;
};

/** 检查关闭问题单必须同时满足的 6 项业务前置条件。 */
export function buildCloseChecks(problem: Sales.Problem): CloseCheckItem[] {
  const hasResolution = Boolean(problem.resolution?.trim());
  const isConfirmed = problem.financeConfirmStatus !== 'UNCONFIRMED';
  const noPendingChange = problem.financeConfirmStatus !== 'CHANGE_PENDING';
  const compSettled =
    isConfirmed &&
    (problem.compensationProgress === 'NO_COMPENSATION' ||
      problem.compensationProgress === 'PAID');
  const noUnknown = !problem.hasUnknownTransaction;
  const noDeduction =
    problem.deductionStatus !== 'PENDING' &&
    (toCents(problem.confirmedDeductionAmount ?? 0) ?? 0n) === 0n;
  return [
    {
      key: 'resolution',
      labelKey: 'closeCheckResolution',
      passed: hasResolution,
    },
    { key: 'confirmed', labelKey: 'closeCheckConfirmed', passed: isConfirmed },
    {
      key: 'noPendingChange',
      labelKey: 'closeCheckNoPendingChange',
      passed: noPendingChange,
    },
    {
      key: 'compensation',
      labelKey: 'closeCheckCompensation',
      passed: compSettled,
    },
    { key: 'noUnknown', labelKey: 'closeCheckNoUnknown', passed: noUnknown },
    {
      key: 'noDeduction',
      labelKey: 'closeCheckNoDeduction',
      passed: noDeduction,
    },
  ];
}

export function signedDeltaText(value?: number | null): string {
  const cents = toCents(value ?? 0) ?? 0n;
  if (cents > 0n) return `+${cny(centsText(cents))}`;
  return cny(centsText(cents));
}

export function ProblemChangeTimeline({
  changes,
  canViewPayment,
}: {
  changes?: Sales.ProblemChange[] | null;
  canViewPayment?: boolean;
}) {
  const t = useI18n();
  if (!changes?.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('problem.none', '无')}
      />
    );
  }
  return (
    <Timeline
      items={changes.map((item) => {
        const after = item.afterData;
        const deltas: string[] = [];
        if (after?.lossDelta != null && Number(after.lossDelta) !== 0) {
          deltas.push(
            t('problem.historyDeltaLoss', '损失差额 {delta}', {
              delta: signedDeltaText(after.lossDelta),
            }),
          );
        }
        if (after?.newLossDelta != null && Number(after.newLossDelta) !== 0) {
          deltas.push(
            t('problem.historyDeltaNewLoss', '新增计损差额 {delta}', {
              delta: signedDeltaText(after.newLossDelta),
            }),
          );
        }
        if (
          after?.compensationDelta != null &&
          Number(after.compensationDelta) !== 0
        ) {
          deltas.push(
            t('problem.historyDeltaComp', '赔付差额 {delta}', {
              delta: signedDeltaText(after.compensationDelta),
            }),
          );
        }
        if (
          after?.deductionDelta != null &&
          Number(after.deductionDelta) !== 0
        ) {
          deltas.push(
            t('problem.historyDeltaDeduction', '扣成差额 {delta}', {
              delta: signedDeltaText(after.deductionDelta),
            }),
          );
        }
        return {
          key: String(item.id),
          content: (
            <div className="grid gap-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <strong>
                  {t(
                    `problem.${changeActionKey(item.action)}`,
                    (problemZh as Record<string, string>)[
                      changeActionKey(item.action)
                    ],
                  )}
                </strong>
                <span className="text-[var(--ant-color-text-secondary)]">
                  {item.operatorName || '—'}
                  {item.operatorRoleCode ? ` (${item.operatorRoleCode})` : ''}
                </span>
                <span className="text-[var(--ant-color-text-tertiary)]">
                  {dateText(item.gmtCreate)}
                </span>
              </div>
              {after?.reason && (
                <div className="text-[var(--ant-color-text-secondary)]">
                  {after.reason}
                </div>
              )}
              {after?.remark && (
                <div className="text-[var(--ant-color-text-secondary)]">
                  {after.remark}
                </div>
              )}
              {deltas.length > 0 && (
                <div className="flex flex-wrap gap-2 font-medium tabular-nums text-[var(--ant-color-primary-text)]">
                  {deltas.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
              )}
              {(after?.paymentNumber || after?.actionAmount != null) && (
                <div className="flex flex-wrap items-center gap-2 text-[var(--ant-color-text-secondary)]">
                  {after.paymentNumber &&
                    (canViewPayment && after.paymentOrderId ? (
                      <Link to={paymentDetailPath(after.paymentOrderId)}>
                        {t('problem.historyPaymentRef', '付款单 {number}', {
                          number: after.paymentNumber,
                        })}
                      </Link>
                    ) : (
                      <span>
                        {t('problem.historyPaymentRef', '付款单 {number}', {
                          number: after.paymentNumber,
                        })}
                      </span>
                    ))}
                  {after.actionAmount != null && (
                    <span className="tabular-nums">
                      {t('problem.historyAmount', '本次金额 {amount}', {
                        amount: cny(after.actionAmount),
                      })}
                    </span>
                  )}
                </div>
              )}
              {after?.voidedPaymentIds && after.voidedPaymentIds.length > 0 && (
                <div className="text-[var(--ant-color-warning-text-active)]">
                  {t(
                    'problem.historyVoidedPayments',
                    '联动释放作废 {count} 张未执行付款单',
                    {
                      count: after.voidedPaymentIds.length,
                    },
                  )}
                </div>
              )}
              {after?.adjustedPayments && after.adjustedPayments.length > 0 && (
                <div className="grid gap-0.5 text-[var(--ant-color-warning-text-active)]">
                  {after.adjustedPayments.map((adj, idx) => (
                    <div
                      key={String(adj.paymentOrderId ?? idx)}
                      className="flex flex-wrap items-center gap-1.5 tabular-nums"
                    >
                      <span>
                        {t(
                          'problem.historyAdjustedPayment',
                          '联动调减付款单 {number}：原锁定 {before} → 调整后 {after}（当时已付 {paid}）',
                          {
                            number:
                              adj.paymentNumber ||
                              String(adj.paymentOrderId ?? '—'),
                            before: cny(adj.beforeAmount),
                            after: cny(adj.afterAmount),
                            paid: cny(adj.paymentNetPaid),
                          },
                        )}
                      </span>
                      {canViewPayment && adj.paymentOrderId && (
                        <Link to={paymentDetailPath(adj.paymentOrderId)}>
                          {t('problem.actionDetail', '详情')}
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {after?.reopenedFromClosed && (
                <div className="rounded bg-[var(--ant-color-warning-bg)] px-2 py-1 text-[var(--ant-color-warning-text-active)]">
                  <Tag color="orange">
                    {t('problem.historyReopenedBadge', '已关闭 → 处理中')}
                  </Tag>
                  <span>
                    {after.reopenReason ||
                      t(
                        'problem.reopenDefaultReason',
                        '赔付资金发生退款、冲正或更正后有效已付净额低于确认赔付总额，问题单已自动恢复为处理中',
                      )}
                  </span>
                </div>
              )}
              {item.action === 'CLOSE' && after?.problemNetPaid != null && (
                <div className="tabular-nums text-[var(--ant-color-text-secondary)]">
                  {t(
                    'problem.historyClosePaidSnapshot',
                    '关闭时有效已付净额：{paid}',
                    {
                      paid: cny(after.problemNetPaid),
                    },
                  )}
                </div>
              )}
              {(item.action === 'FUND_REFUND' ||
                item.action === 'FUND_REVERSE' ||
                item.action === 'FUND_CORRECT') &&
                item.beforeData?.problemNetPaid != null &&
                after?.problemNetPaid != null && (
                  <div className="tabular-nums text-[var(--ant-color-text-secondary)]">
                    {t(
                      'problem.historyNetPaidTransition',
                      '问题单有效已付净额：{before} → {after}',
                      {
                        before: cny(item.beforeData.problemNetPaid),
                        after: cny(after.problemNetPaid),
                      },
                    )}
                  </div>
                )}
            </div>
          ),
        };
      })}
    />
  );
}
