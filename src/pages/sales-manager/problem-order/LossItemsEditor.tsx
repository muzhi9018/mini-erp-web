import { Link } from '@umijs/max';
import { Alert, Button, Input, Select, Tag } from 'antd';
import {
  centsText,
  cny,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import {
  computeCompensableLimit,
  type LossSourceAnalysis,
  type ProtectedLossItem,
  type SourceFetchStatus,
  useOrderLossSources,
} from './lossSources';
import {
  LOSS_SOURCE_TYPES,
  type LossItemDraft,
  lossSourceTypeKey,
  problemDetailPath,
  summarizeLossItems,
  useProblemText,
} from './shared';

let draftKeySeq = 1;
export function nextLossItemKey() {
  draftKeySeq += 1;
  return `loss-item-${draftKeySeq}`;
}

export default function LossItemsEditor({
  orderId,
  currentProblemId,
  confirmedRevision,
  lossAmountRaw,
  items,
  onChange,
  disabled,
  enforceProtectedItems,
  analysis: externalAnalysis,
  onReloadSources,
}: {
  orderId?: Sales.Id;
  currentProblemId?: Sales.Id;
  confirmedRevision?: Sales.ProblemRevision | null;
  lossAmountRaw: string;
  items: LossItemDraft[];
  onChange: (next: LossItemDraft[]) => void;
  disabled?: boolean;
  enforceProtectedItems?: boolean;
  analysis?: LossSourceAnalysis;
  onReloadSources?: () => void;
}) {
  const t = useProblemText();
  const internalSources = useOrderLossSources({
    orderId,
    currentProblemId,
    confirmedRevision,
    disabled: disabled || Boolean(externalAnalysis),
  });
  const analysis = externalAnalysis ?? internalSources.analysis;
  const reloadSources =
    onReloadSources ?? (() => void internalSources.refetchAll());

  const parsedLoss = parseAmountResult(lossAmountRaw, { allowZero: true });
  const lossCents = parsedLoss.value != null ? toCents(parsedLoss.value) : null;
  const summary = summarizeLossItems(items);
  const compLimit = computeCompensableLimit(items, analysis);
  const diffCents = lossCents != null ? summary.totalCents - lossCents : null;
  const hasMismatch =
    lossCents != null &&
    ((lossCents === 0n && items.length > 0) ||
      (lossCents > 0n && (items.length === 0 || diffCents !== 0n)));

  // 汇总被保护的原确认明细，按 id 或去空白描述匹配对应草稿行
  const findProtection = (
    item: LossItemDraft,
  ): ProtectedLossItem | undefined => {
    if (!enforceProtectedItems || item.sourceType) return undefined;
    if (item.id != null) {
      const byId = analysis.protectedOwnItems.get(String(item.id));
      if (byId) return byId;
    }
    const desc = item.description.trim();
    if (!desc) return undefined;
    for (const prot of analysis.protectedOwnItems.values()) {
      if (prot.description === desc) return prot;
    }
    return undefined;
  };

  const hasProtectedItems =
    Boolean(enforceProtectedItems) && analysis.protectedOwnItems.size > 0;

  const updateRow = (index: number, patch: Partial<LossItemDraft>) => {
    const next = items.map((row, i) =>
      i === index ? { ...row, ...patch } : row,
    );
    onChange(next);
  };

  const addRow = () => {
    onChange([
      ...items,
      {
        key: nextLossItemKey(),
        description: '',
        amount: '',
      },
    ]);
  };

  const removeRow = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const renderSourceStatusBanner = (
    sourceType: Sales.ProblemLossSourceType,
    status: SourceFetchStatus,
  ) => {
    if (status === 'ready') return null;
    if (status === 'loading') {
      return (
        <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
          {t('lossSourceLoading')}
        </div>
      );
    }
    const key =
      status === 'no_permission'
        ? 'lossSourceNoPermission'
        : status === 'incomplete'
          ? 'lossSourceIncomplete'
          : 'lossSourceLoadError';
    return (
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ant-color-warning-text-active)]">
        <span>{t(key, { type: t(lossSourceTypeKey(sourceType)) })}</span>
        {status !== 'no_permission' && (
          <Button
            type="link"
            size="small"
            className="!h-auto !p-0 text-xs"
            onClick={reloadSources}
          >
            {t('reloadLatest')}
          </Button>
        )}
      </div>
    );
  };

  const hasSourceProblem =
    compLimit.unverifiedTypes.length > 0 ||
    (Boolean(enforceProtectedItems) && analysis.referencesStatus !== 'ready');

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">{t('fieldLossItems')}</span>
        {!disabled && (
          <div className="flex items-center gap-2">
            {hasSourceProblem && (
              <Button size="small" onClick={reloadSources}>
                {t('reloadLatest')}
              </Button>
            )}
            <Button
              size="small"
              disabled={lossCents === 0n && !hasProtectedItems}
              onClick={addRow}
            >
              + {t('addLossItem')}
            </Button>
          </div>
        )}
      </div>

      {lossCents === 0n && !hasProtectedItems && (
        <Alert showIcon type="info" title={t('lossZeroHint')} />
      )}

      {Boolean(enforceProtectedItems) &&
        analysis.referencesStatus !== 'ready' &&
        analysis.referencesStatus !== 'loading' && (
          <Alert
            showIcon
            type="warning"
            title={t('lossRefLoadWarning')}
            action={
              <Button size="small" onClick={reloadSources}>
                {t('reloadLatest')}
              </Button>
            }
          />
        )}

      {hasProtectedItems && (
        <Alert
          showIcon
          type="warning"
          title={t('lossProtectedSummaryTitle')}
          description={
            <div className="grid gap-1 text-xs">
              {[...analysis.protectedOwnItems.values()].map((prot) => (
                <div
                  key={prot.itemId}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span>
                    「{prot.description}」
                    {t('lossProtectedMinAmount', {
                      amount: cny(centsText(prot.referencedAmountCents)),
                    })}
                  </span>
                  <span className="text-[var(--ant-color-text-secondary)]">
                    （{t('lossReferencedByLabel')}：
                  </span>
                  {prot.referencingProblems.map((ref, idx) => (
                    <span key={String(ref.id)}>
                      {idx > 0 ? '、' : ''}
                      <Link
                        to={problemDetailPath(ref.id)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {ref.problemNumber}
                      </Link>
                      <span className="tabular-nums">
                        {' '}
                        ({cny(centsText(ref.amountCents))})
                      </span>
                    </span>
                  ))}
                  <span className="text-[var(--ant-color-text-secondary)]">
                    ）
                  </span>
                </div>
              ))}
            </div>
          }
        />
      )}

      {items.length === 0 ? (
        <div className="rounded border border-dashed border-[var(--ant-color-border)] px-3 py-4 text-center text-xs text-[var(--ant-color-text-secondary)]">
          {t('lossItemsEmpty')}
        </div>
      ) : (
        <div className="grid gap-2">
          {items.map((item, idx) => {
            const candidates = item.sourceType
              ? (analysis.candidatesByType[item.sourceType] ?? [])
              : [];
            const sourceStatus = item.sourceType
              ? (analysis.statusByType[item.sourceType] ?? 'ready')
              : 'ready';
            const selectedCandidate =
              item.sourceType && item.sourceId?.trim()
                ? analysis.candidateMap.get(
                    `${item.sourceType}:${item.sourceId.trim()}`,
                  )
                : undefined;
            const protection = findProtection(item);
            const parsedItemAmt = parseAmountResult(item.amount, {
              positive: true,
            });
            const itemCents =
              parsedItemAmt.value != null ? toCents(parsedItemAmt.value) : null;
            const exceedsSourceCap =
              selectedCandidate != null &&
              itemCents != null &&
              itemCents > selectedCandidate.remainingReferencableCents;
            const belowProtectedMin =
              protection != null &&
              (itemCents == null ||
                itemCents < protection.referencedAmountCents);

            return (
              <div
                key={item.key}
                className="grid gap-2 rounded-lg border border-[var(--ant-color-border-secondary)] p-3"
              >
                <div className="grid gap-2 md:grid-cols-12">
                  <div className="md:col-span-4">
                    <div className="mb-1 flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                      <span>{t('lossItemDesc')} *</span>
                      {protection && (
                        <Tag color="orange">{t('lossItemProtectedTag')}</Tag>
                      )}
                    </div>
                    <Input
                      disabled={disabled || Boolean(protection)}
                      maxLength={1024}
                      placeholder={t('lossItemDescPlaceholder')}
                      value={item.description}
                      onChange={(e) =>
                        updateRow(idx, { description: e.target.value })
                      }
                    />
                  </div>
                  <div className="md:col-span-2">
                    <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                      {t('lossItemAmount')} *
                    </div>
                    <Input
                      disabled={disabled}
                      prefix="¥"
                      inputMode="decimal"
                      status={
                        exceedsSourceCap || belowProtectedMin
                          ? 'error'
                          : undefined
                      }
                      value={item.amount}
                      onChange={(e) =>
                        updateRow(idx, { amount: e.target.value })
                      }
                    />
                  </div>
                  <div className="md:col-span-3">
                    <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                      {t('lossItemSourceType')}
                    </div>
                    <Select
                      className="w-full"
                      disabled={disabled || Boolean(protection)}
                      value={item.sourceType ?? 'NEW'}
                      options={[
                        { value: 'NEW', label: t('lossSourceNew') },
                        ...LOSS_SOURCE_TYPES.map((st) => ({
                          value: st,
                          label: t(lossSourceTypeKey(st)),
                        })),
                      ]}
                      onChange={(val) => {
                        if (val === 'NEW') {
                          updateRow(idx, {
                            sourceType: undefined,
                            sourceId: undefined,
                          });
                        } else {
                          const nextType = val as Sales.ProblemLossSourceType;
                          const autoFirst =
                            nextType === 'ORDER_SETTLEMENT'
                              ? analysis.candidatesByType.ORDER_SETTLEMENT[0]
                                  ?.value
                              : undefined;
                          updateRow(idx, {
                            sourceType: nextType,
                            sourceId: autoFirst,
                          });
                        }
                      }}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                      {t('lossItemSourceId')}
                      {item.sourceType ? ' *' : ''}
                    </div>
                    {item.sourceType ? (
                      candidates.length > 0 ? (
                        <Select
                          className="w-full"
                          disabled={disabled}
                          showSearch={{ optionFilterProp: 'label' }}
                          allowClear
                          popupMatchSelectWidth={false}
                          placeholder={t('lossItemSourceIdPlaceholder')}
                          value={item.sourceId || undefined}
                          options={candidates.map((cand) => ({
                            value: cand.value,
                            label: cand.label,
                            disabled:
                              !cand.available &&
                              cand.value !== item.sourceId?.trim(),
                          }))}
                          onChange={(val) => updateRow(idx, { sourceId: val })}
                        />
                      ) : (
                        <Input
                          disabled={disabled}
                          placeholder={t('lossItemManualIdPlaceholder')}
                          value={item.sourceId ?? ''}
                          onChange={(e) =>
                            updateRow(idx, { sourceId: e.target.value })
                          }
                        />
                      )
                    ) : (
                      <div className="flex h-8 items-center text-xs text-[var(--ant-color-text-tertiary)]">
                        —
                      </div>
                    )}
                  </div>
                  <div className="flex items-end justify-end md:col-span-1">
                    {!disabled && (
                      <Button
                        type="link"
                        danger
                        size="small"
                        disabled={Boolean(protection)}
                        title={
                          protection
                            ? t('lossItemProtectedRemoveHint')
                            : undefined
                        }
                        onClick={() => removeRow(idx)}
                      >
                        {t('lossItemRemove')}
                      </Button>
                    )}
                  </div>
                </div>

                {/* 来源额度与赔付池状态明细行 */}
                {item.sourceType &&
                  renderSourceStatusBanner(item.sourceType, sourceStatus)}
                {selectedCandidate && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded bg-[var(--ant-color-fill-quaternary)] px-2.5 py-1.5 text-xs tabular-nums">
                    <span>
                      {t('lossSourceQuotaOriginal')}：
                      <strong>
                        {cny(centsText(selectedCandidate.totalCents))}
                      </strong>
                    </span>
                    <span>
                      {t('lossSourceQuotaUsed')}：
                      <strong>
                        {cny(
                          centsText(selectedCandidate.referencedByOthersCents),
                        )}
                      </strong>
                    </span>
                    <span
                      className={
                        exceedsSourceCap
                          ? 'font-semibold text-[var(--ant-color-error)]'
                          : undefined
                      }
                    >
                      {t('lossSourceQuotaRemaining')}：
                      <strong>
                        {cny(
                          centsText(
                            selectedCandidate.remainingReferencableCents,
                          ),
                        )}
                      </strong>
                    </span>
                    {selectedCandidate.sourceType === 'PROBLEM_LOSS_ITEM' && (
                      <span>
                        {t('lossSourceQuotaOccupied')}：
                        <strong>
                          {cny(
                            centsText(
                              selectedCandidate.sourceProblemArrangedCents ??
                                selectedCandidate.paymentOccupiedCents,
                            ),
                          )}{' '}
                          / {t('detailCompSixPaid')}{' '}
                          {cny(
                            centsText(
                              selectedCandidate.sourceProblemPaidCents ?? 0n,
                            ),
                          )}
                        </strong>
                      </span>
                    )}
                    <span
                      className={
                        selectedCandidate.remainingCompensableCents === 0n
                          ? 'font-medium text-[var(--ant-color-warning-text-active)]'
                          : 'text-[var(--ant-color-primary-text)]'
                      }
                    >
                      {t('lossSourceQuotaCompensable')}：
                      <strong>
                        {cny(
                          centsText(
                            selectedCandidate.remainingCompensableCents,
                          ),
                        )}
                      </strong>
                    </span>
                  </div>
                )}
                {item.sourceType &&
                  sourceStatus === 'ready' &&
                  candidates.length === 0 && (
                    <div className="text-xs text-[var(--ant-color-warning-text-active)]">
                      {t('lossSourceNoneAvailable', {
                        type: t(lossSourceTypeKey(item.sourceType)),
                      })}
                    </div>
                  )}
                {protection && (
                  <div
                    className={`flex flex-wrap items-center gap-1.5 text-xs ${belowProtectedMin ? 'font-medium text-[var(--ant-color-error)]' : 'text-[var(--ant-color-warning-text-active)]'}`}
                  >
                    <span>
                      {t('lossItemProtectedDetail', {
                        amount: cny(
                          centsText(protection.referencedAmountCents),
                        ),
                      })}
                    </span>
                    {protection.referencingProblems.map((ref, refIdx) => (
                      <span key={String(ref.id)}>
                        {refIdx > 0 ? '、' : ''}
                        <Link
                          to={problemDetailPath(ref.id)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {ref.problemNumber}
                        </Link>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 实时核对汇总条：明确区分确认损失、新增计损、已有来源引用与实际可赔付上限 */}
      <div className="flex flex-wrap items-center gap-4 rounded bg-[var(--ant-color-fill-quaternary)] px-3 py-2 text-xs tabular-nums">
        <span>
          {t('lossSummaryItemsTotal')}：
          <strong>{cny(centsText(summary.totalCents))}</strong>
        </span>
        <span>
          {t('lossSummaryNewLoss')}：
          <strong className="text-[var(--ant-color-primary-text)]">
            {cny(centsText(summary.newLossCents))}
          </strong>
        </span>
        <span>
          {t('lossSummaryReferenced')}：
          <strong>{cny(centsText(summary.referencedCents))}</strong>
        </span>
        <span>
          {t('lossSummaryMaxCompensable')}：
          <strong
            className={
              compLimit.effectiveMaxCompensableCents === 0n &&
              summary.totalCents > 0n
                ? 'text-[var(--ant-color-warning-text-active)]'
                : 'text-[var(--ant-color-success)]'
            }
          >
            {compLimit.unverifiedTypes.length > 0 ||
            compLimit.unknownSources.length > 0
              ? t('lossSummaryCompensableUnverified')
              : cny(centsText(compLimit.effectiveMaxCompensableCents))}
          </strong>
        </span>
        {diffCents != null && (
          <span
            className={
              hasMismatch
                ? 'font-semibold text-[var(--ant-color-error)]'
                : 'text-[var(--ant-color-success)]'
            }
          >
            {t('lossSummaryDiff')}：{cny(centsText(diffCents))}
          </span>
        )}
      </div>
    </div>
  );
}
