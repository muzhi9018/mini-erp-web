import { Link } from '@umijs/max';
import { Alert, Button, Input, Select, Tag } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import problemZh from '@/locales/zh-CN/problem';
import {
  centsText,
  cny,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import { currencySymbol } from '@/utils/money';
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
  const t = useI18n();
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
          {t('problem.lossSourceLoading', '正在加载来源额度与已引用状态…')}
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
        <span>
          {t(`problem.${key}`, (problemZh as Record<string, string>)[key], {
            type: t(
              `problem.${lossSourceTypeKey(sourceType)}`,
              (problemZh as Record<string, string>)[
                lossSourceTypeKey(sourceType)
              ],
            ),
          })}
        </span>
        {status !== 'no_permission' && (
          <Button
            type="link"
            size="small"
            className="!h-auto !p-0 text-xs"
            onClick={reloadSources}
          >
            {t('problem.reloadLatest', '重新加载最新数据')}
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
        <span className="text-sm font-medium">
          {t('problem.fieldLossItems', '损失组成明细')}
        </span>
        {!disabled && (
          <div className="flex items-center gap-2">
            {hasSourceProblem && (
              <Button size="small" onClick={reloadSources}>
                {t('problem.reloadLatest', '重新加载最新数据')}
              </Button>
            )}
            <Button
              size="small"
              disabled={lossCents === 0n && !hasProtectedItems}
              onClick={addRow}
            >
              + {t('problem.addLossItem', '添加损失明细')}
            </Button>
          </div>
        )}
      </div>

      {lossCents === 0n && !hasProtectedItems && (
        <Alert
          showIcon
          type="info"
          title={t(
            'problem.lossZeroHint',
            '人民币确认损失为 0 时，新增计损、赔付总额与例外扣成均为 0，且无需填写组成明细。',
          )}
        />
      )}

      {Boolean(enforceProtectedItems) &&
        analysis.referencesStatus !== 'ready' &&
        analysis.referencesStatus !== 'loading' && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'problem.lossRefLoadWarning',
              '同订单其他问题单引用关系加载未完成或失败，变更提交与重新确认时将由服务端强制校验引用保护',
            )}
            action={
              <Button size="small" onClick={reloadSources}>
                {t('problem.reloadLatest', '重新加载最新数据')}
              </Button>
            }
          />
        )}

      {hasProtectedItems && (
        <Alert
          showIcon
          type="warning"
          title={t(
            'problem.lossProtectedSummaryTitle',
            '以下已生效损失明细已被同订单其他有效问题单引用，变更时不可删除、改名、改来源或降至已引用金额以下：',
          )}
          description={
            <div className="grid gap-1 text-xs">
              {[...analysis.protectedOwnItems.values()].map((prot) => (
                <div
                  key={prot.itemId}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span>
                    「{prot.description}」
                    {t(
                      'problem.lossProtectedMinAmount',
                      '（最低保留 {amount}）',
                      {
                        amount: cny(centsText(prot.referencedAmountCents)),
                      },
                    )}
                  </span>
                  <span className="text-[var(--ant-color-text-secondary)]">
                    （{t('problem.lossReferencedByLabel', '引用问题单')}：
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
          {t(
            'problem.lossItemsEmpty',
            '确认人民币损失为 0 时无需明细；大于 0 时请添加至少一条明细，使明细合计等于确认损失。',
          )}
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
                      <span>
                        {t('problem.lossItemDesc', '损失项目及说明')} *
                      </span>
                      {protection && (
                        <Tag color="orange">
                          {t('problem.lossItemProtectedTag', '已被他单引用')}
                        </Tag>
                      )}
                    </div>
                    <Input
                      disabled={disabled || Boolean(protection)}
                      maxLength={1024}
                      placeholder={t(
                        'problem.lossItemDescPlaceholder',
                        '如：客户现金赔付、原订单已计运费等',
                      )}
                      value={item.description}
                      onChange={(e) =>
                        updateRow(idx, { description: e.target.value })
                      }
                    />
                  </div>
                  <div className="md:col-span-2">
                    <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                      {t('problem.lossItemAmount', '金额（CNY）')} *
                    </div>
                    <Input
                      disabled={disabled}
                      prefix={currencySymbol('CNY')}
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
                      {t('problem.lossItemSourceType', '计损归属 / 已计损来源')}
                    </div>
                    <Select
                      className="w-full"
                      disabled={disabled || Boolean(protection)}
                      value={item.sourceType ?? 'NEW'}
                      options={[
                        {
                          value: 'NEW',
                          label: t(
                            'problem.lossSourceNew',
                            '本次新增计损（无已计损来源）',
                          ),
                        },
                        ...LOSS_SOURCE_TYPES.map((st) => ({
                          value: st,
                          label: t(
                            `problem.${lossSourceTypeKey(st)}`,
                            (problemZh as Record<string, string>)[
                              lossSourceTypeKey(st)
                            ],
                          ),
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
                      {t('problem.lossItemSourceId', '引用来源记录')}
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
                          placeholder={t(
                            'problem.lossItemSourceIdPlaceholder',
                            '选择或输入对应来源记录',
                          )}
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
                          placeholder={t(
                            'problem.lossItemManualIdPlaceholder',
                            '输入对应来源记录 ID',
                          )}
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
                            ? t(
                                'problem.lossItemProtectedRemoveHint',
                                '该损失明细已被其他有效问题单引用，禁止移除',
                              )
                            : undefined
                        }
                        onClick={() => removeRow(idx)}
                      >
                        {t('problem.lossItemRemove', '移除')}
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
                      {t('problem.lossSourceQuotaOriginal', '来源原额（CNY）')}
                      ：
                      <strong>
                        {cny(centsText(selectedCandidate.totalCents))}
                      </strong>
                    </span>
                    <span>
                      {t('problem.lossSourceQuotaUsed', '他单已引用（CNY）')}：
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
                      {t(
                        'problem.lossSourceQuotaRemaining',
                        '剩余可引用（CNY）',
                      )}
                      ：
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
                        {t(
                          'problem.lossSourceQuotaOccupied',
                          '源单已安排/占用（CNY）',
                        )}
                        ：
                        <strong>
                          {cny(
                            centsText(
                              selectedCandidate.sourceProblemArrangedCents ??
                                selectedCandidate.paymentOccupiedCents,
                            ),
                          )}{' '}
                          /{' '}
                          {t(
                            'problem.detailCompSixPaid',
                            '有效已付净额（CNY）',
                          )}{' '}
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
                      {t(
                        'problem.lossSourceQuotaCompensable',
                        '同源可赔上限（CNY）',
                      )}
                      ：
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
                      {t(
                        'problem.lossSourceNoneAvailable',
                        '当前订单下暂无可引用的「{type}」记录',
                        {
                          type: t(
                            `problem.${lossSourceTypeKey(item.sourceType)}`,
                            (problemZh as Record<string, string>)[
                              lossSourceTypeKey(item.sourceType)
                            ],
                          ),
                        },
                      )}
                    </div>
                  )}
                {protection && (
                  <div
                    className={`flex flex-wrap items-center gap-1.5 text-xs ${belowProtectedMin ? 'font-medium text-[var(--ant-color-error)]' : 'text-[var(--ant-color-warning-text-active)]'}`}
                  >
                    <span>
                      {t(
                        'problem.lossItemProtectedDetail',
                        '已被其他有效问题单引用（最低保留 {amount}，重新确认后将自动重绑定）：',
                        {
                          amount: cny(
                            centsText(protection.referencedAmountCents),
                          ),
                        },
                      )}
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
          {t('problem.lossSummaryItemsTotal', '明细合计（CNY）')}：
          <strong>{cny(centsText(summary.totalCents))}</strong>
        </span>
        <span>
          {t('problem.lossSummaryNewLoss', '本次新增计损（CNY）')}：
          <strong className="text-[var(--ant-color-primary-text)]">
            {cny(centsText(summary.newLossCents))}
          </strong>
        </span>
        <span>
          {t(
            'problem.lossSummaryReferenced',
            '已计损引用（不重复扣减）（CNY）',
          )}
          ：<strong>{cny(centsText(summary.referencedCents))}</strong>
        </span>
        <span>
          {t('problem.lossSummaryMaxCompensable', '当前可赔付上限（CNY）')}：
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
              ? t(
                  'problem.lossSummaryCompensableUnverified',
                  '来源未就绪（待加载核验）',
                )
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
            {t('problem.lossSummaryDiff', '与确认损失差额（CNY）')}：
            {cny(centsText(diffCents))}
          </span>
        )}
      </div>
    </div>
  );
}
