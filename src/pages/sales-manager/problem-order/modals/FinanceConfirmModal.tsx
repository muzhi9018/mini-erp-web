import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Input, Modal } from 'antd';
import { useMemo, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import problemZh from '@/locales/zh-CN/problem';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  centsText,
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  confirmProblem,
  submitProblemChange,
} from '@/services/sales/salesOrderProblem';
import { errorMessage } from '@/utils/error';
import { CompensationFields } from '../components/CompensationFields';
import {
  DeductionFields,
  type DeductionFieldsValue,
} from '../components/DeductionFields';
import { LossAmountFields } from '../components/LossAmountFields';
import LossItemsEditor, { nextLossItemKey } from '../LossItemsEditor';
import { computeCompensableLimit, useOrderLossSources } from '../lossSources';
import {
  isReloadableProblemError,
  type LossItemDraft,
  summarizeLossItems,
  validateFinancialDraft,
} from '../shared';

function revisionToLossDrafts(
  rev?: Sales.ProblemRevision | null,
): LossItemDraft[] {
  return (rev?.lossItems ?? []).map((item) => ({
    key: nextLossItemKey(),
    id: item.id,
    description: item.description ?? '',
    amount: item.amount != null ? String(item.amount) : '',
    sourceType: item.sourceType ?? undefined,
    sourceId: item.sourceId != null ? String(item.sourceId) : undefined,
  }));
}

export function FinanceConfirmModal({
  problem,
  mode,
  onCancel,
  onSaved,
  onReload,
}: {
  problem: Sales.Problem;
  mode: 'confirm' | 'change';
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
  onReload?: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();

  const sourceRev =
    mode === 'change'
      ? (problem.draftRevision ?? problem.confirmedRevision)
      : (problem.draftRevision ?? null);

  const [lossAmountRaw, setLossAmountRaw] = useState(
    sourceRev?.lossAmount != null ? String(sourceRev.lossAmount) : '',
  );
  const [lossRemark, setLossRemark] = useState(sourceRev?.lossRemark ?? '');
  const [lossItems, setLossItems] = useState<LossItemDraft[]>(() =>
    revisionToLossDrafts(sourceRev),
  );
  const [needCompensation, setNeedCompensation] = useState(
    (sourceRev?.compensationAmount ?? 0) > 0,
  );
  const [compensationAmountRaw, setCompensationAmountRaw] = useState(
    (sourceRev?.compensationAmount ?? 0) > 0
      ? String(sourceRev?.compensationAmount)
      : '',
  );
  const [compensationRemark, setCompensationRemark] = useState(
    sourceRev?.compensationRemark ?? '',
  );
  const [deduction, setDeduction] = useState<DeductionFieldsValue>(() => ({
    needDeduction: (sourceRev?.deductionAmount ?? 0) > 0,
    deductionAmountRaw:
      (sourceRev?.deductionAmount ?? 0) > 0
        ? String(sourceRev?.deductionAmount)
        : '',
    deductionReason: sourceRev?.deductionReason ?? '',
    deductionBasis: sourceRev?.deductionBasis ?? '',
  }));
  const [changeReason, setChangeReason] = useState(
    sourceRev?.changeReason ?? '',
  );
  const [error, setError] = useState<string>();
  const [reloadableError, setReloadableError] = useState(false);
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const lossSources = useOrderLossSources({
    orderId: problem.orderId,
    currentProblemId: problem.id,
    confirmedRevision: problem.confirmedRevision,
  });

  const summary = useMemo(() => summarizeLossItems(lossItems), [lossItems]);
  const compLimit = useMemo(
    () => computeCompensableLimit(lossItems, lossSources.analysis),
    [lossItems, lossSources.analysis],
  );
  const compSourcesVerified =
    compLimit.unverifiedTypes.length === 0 &&
    compLimit.unknownSources.length === 0;
  const hasProtectedItems =
    mode === 'change' && lossSources.analysis.protectedOwnItems.size > 0;
  const parsedLoss = parseAmountResult(lossAmountRaw, { allowZero: true });
  const lossCents = parsedLoss.value != null ? toCents(parsedLoss.value) : null;
  const parsedDed = deduction.needDeduction
    ? parseAmountResult(deduction.deductionAmountRaw, { positive: true })
    : { value: 0 };
  const dedCents =
    deduction.needDeduction && parsedDed.value != null
      ? (toCents(parsedDed.value) ?? 0n)
      : 0n;
  const plannedBearCents =
    lossCents != null && lossCents >= dedCents ? lossCents - dedCents : null;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemConfirmInput) =>
      mode === 'change'
        ? submitProblemChange(payload)
        : confirmProblem(payload),
    onSuccess: (updated) => {
      message.success(
        mode === 'change'
          ? t('problem.msgChangeSubmitted', '已提交待确认财务变更')
          : t('problem.msgConfirmed', '已完成财务确认（公司余额不变）'),
      );
      allowNavigation();
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      if (isVersionConflict(cause)) {
        setReloadableError(true);
        setError(
          t(
            'problem.valVersionConflict',
            '数据已被其他操作更新，请先重新加载最新数据核对后再提交（已保留当前输入）。',
          ),
        );
      } else {
        setReloadableError(isReloadableProblemError(cause));
        setError(
          errorMessage(
            cause,
            t('problem.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      }
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  const handleSubmit = () => {
    setError(undefined);
    setReloadableError(false);
    if (mode === 'change' && !changeReason.trim()) {
      setError(t('problem.valChangeReasonRequired', '请填写财务变更原因'));
      return;
    }
    const checked = validateFinancialDraft(
      {
        lossAmountRaw,
        lossRemark,
        lossItems,
        needCompensation,
        compensationAmountRaw,
        compensationRemark,
        ...deduction,
      },
      {
        requireLossAmount: true,
        paidCompensationAmount: problem.paidCompensationAmount,
        salesCommissionDeductible: problem.salesCommissionDeductible,
        salesCommissionAvailable: problem.salesCommissionAvailable,
        lossSourceAnalysis: lossSources.analysis,
        enforceProtectedItems: mode === 'change',
        requireVerifiedSources: true,
      },
    );
    if (!checked.ok || !checked.payload) {
      if (!checked.ok) {
        setError(
          t(
            `problem.${checked.errorKey}`,
            (problemZh as Record<string, string>)[checked.errorKey],
            checked.errorValues,
          ),
        );
      }
      return;
    }
    const corePayload = {
      id: problem.id,
      version: problem.version,
      ...(mode === 'change' ? { changeReason: changeReason.trim() } : {}),
      ...checked.payload,
      confirmedRevisionVersion: problem.confirmedRevision?.version ?? null,
      draftRevisionVersion: problem.draftRevision?.version ?? null,
    };
    const sub = nextSubmissionSafely(submissionRef.current, corePayload);
    if (!sub) {
      setError(
        t(
          'problem.valRandomUnavailable',
          '当前浏览器不支持安全随机生成，无法创建幂等请求键',
        ),
      );
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...corePayload, requestId: sub.requestId });
  };

  const handleReloadAll = () => {
    void lossSources.refetchAll();
    onReload?.();
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={920}
      className={styles.problemModal}
      title={
        mode === 'change'
          ? t('problem.changeModalTitle', '提交已确认方案财务变更')
          : t('problem.confirmModalTitle', '财务确认问题单方案')
      }
      onCancel={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[var(--ant-color-text-secondary)]">
            {reloadableError && (
              <Button size="small" onClick={handleReloadAll}>
                {t('problem.reloadLatest', '重新加载最新数据')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={close} disabled={mutation.isPending}>
              {t('problem.cancel', '取消')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              onClick={handleSubmit}
            >
              {mode === 'change'
                ? t('problem.changeSubmitBtn', '提交待确认变更')
                : t('problem.confirmSubmitBtn', '确认生效')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={
            mode === 'change'
              ? t(
                  'problem.changeModalHint',
                  '提交变更后原生效版本继续有效，待确认变更不会提前生效，且期间将冻结新增赔付安排与支付执行，直到财务重新确认。',
                )
              : t(
                  'problem.confirmModalHint',
                  '请核对人民币确认损失、损失组成明细、新增计损额、赔付决定与例外扣成依据。确认后将锁定原订单，新增计损计入经营结果，且不扣减公司余额。',
                )
          }
        />

        {/* 核对摘要 */}
        <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <div className={styles.muted}>
              {t('problem.fieldLossAmount', '人民币确认损失（CNY）')}
            </div>
            <div className="font-semibold tabular-nums">
              {lossCents != null ? cny(centsText(lossCents)) : '—'}
            </div>
          </div>
          <div>
            <div className={styles.muted}>
              {t('problem.statNewLoss', '本次新增计损（CNY）')}
            </div>
            <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
              {lossCents === 0n ? cny(0) : cny(centsText(summary.newLossCents))}
            </div>
          </div>
          <div>
            <div className={styles.muted}>
              {t('problem.lossSummaryMaxCompensable', '当前可赔付上限（CNY）')}
            </div>
            <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
              {lossCents === 0n
                ? cny(0)
                : compSourcesVerified
                  ? cny(centsText(compLimit.effectiveMaxCompensableCents))
                  : t(
                      'problem.lossSummaryCompensableUnverified',
                      '来源未就绪（待加载核验）',
                    )}
            </div>
          </div>
          <div>
            <div className={styles.muted}>
              {t(
                'problem.fieldCompensationAmount',
                '确认人民币赔付总额（CNY）',
              )}
            </div>
            <div className="font-semibold tabular-nums">
              {needCompensation
                ? cny(
                    parseAmountResult(compensationAmountRaw, {
                      allowZero: true,
                    }).value ?? 0,
                  )
                : cny(0)}
            </div>
          </div>
          <div>
            <div className={styles.muted}>
              {t('problem.fieldPlannedCompanyBear', '计划公司承担金额（CNY）')}
            </div>
            <div className="font-semibold tabular-nums">
              {plannedBearCents != null
                ? cny(centsText(plannedBearCents))
                : '—'}
            </div>
          </div>
        </div>

        {mode === 'change' && (
          <Field label={t('problem.changeReasonLabel', '变更原因')} required>
            {(id) => (
              <Input.TextArea
                id={id}
                rows={2}
                maxLength={1024}
                placeholder={t(
                  'problem.changeReasonPlaceholder',
                  '请说明修改已确认损失、赔付额度或扣成决定的原因',
                )}
                value={changeReason}
                onChange={(e) => {
                  setChangeReason(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
        )}

        <LossAmountFields
          lossAmountRaw={lossAmountRaw}
          onLossAmountChange={(value) => {
            setLossAmountRaw(value);
            setDirty(true);
          }}
          lossRemark={lossRemark}
          onLossRemarkChange={(value) => {
            setLossRemark(value);
            setDirty(true);
          }}
          onZeroLoss={() => {
            if (hasProtectedItems) return;
            setLossItems([]);
            setNeedCompensation(false);
            setCompensationAmountRaw('');
            setDeduction((prev) => ({
              ...prev,
              needDeduction: false,
              deductionAmountRaw: '',
            }));
          }}
          required
        />

        <LossItemsEditor
          orderId={problem.orderId}
          currentProblemId={problem.id}
          confirmedRevision={problem.confirmedRevision}
          lossAmountRaw={lossAmountRaw}
          items={lossItems}
          enforceProtectedItems={mode === 'change'}
          analysis={lossSources.analysis}
          onReloadSources={() => void lossSources.refetchAll()}
          onChange={(next) => {
            setLossItems(next);
            setDirty(true);
          }}
        />

        {/* 赔付决定 */}
        <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
          <CompensationFields
            lossCents={lossCents}
            compSourcesVerified={compSourcesVerified}
            effectiveMaxCompensableCents={
              compLimit.effectiveMaxCompensableCents
            }
            needCompensation={needCompensation}
            onNeedCompensationChange={(value) => {
              setNeedCompensation(value);
              setDirty(true);
            }}
            compensationAmountRaw={compensationAmountRaw}
            onCompensationAmountChange={(value) => {
              setCompensationAmountRaw(value);
              setDirty(true);
            }}
            compensationRemark={compensationRemark}
            onCompensationRemarkChange={(value) => {
              setCompensationRemark(value);
              setDirty(true);
            }}
          />
          <div className="text-xs text-[var(--ant-color-text-secondary)]">
            {t(
              'problem.compensationNotice',
              '确认赔付属于人民币确认损失的组成部分，不能超过人民币确认损失；后续实际执行赔付仅扣减公司账户余额，不会再次扣减经营结果。',
            )}
          </div>
        </div>

        {/* 公司承担与例外扣成 */}
        <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
          <DeductionFields
            lossCents={lossCents}
            value={deduction}
            onChange={(value) => {
              setDeduction(value);
              setDirty(true);
            }}
            summary={
              <div className="flex flex-wrap gap-4 rounded bg-[var(--ant-color-fill-quaternary)] px-3 py-2 text-xs">
                <span>
                  {t('problem.fieldDeductionSalesperson', '关联销售员')}：
                  <strong>{problem.salespersonName || '—'}</strong>
                </span>
                <span>
                  {t(
                    'problem.fieldDeductionAvailable',
                    '原订单剩余可扣销售提成额度（CNY）',
                  )}
                  ：
                  <strong className="tabular-nums">
                    {problem.salesCommissionDeductible
                      ? cny(problem.salesCommissionAvailable)
                      : t(
                          'problem.fieldDeductionUnavailable',
                          '原订单未入账或无剩余正数销售提成，当前无有效可扣依据',
                        )}
                  </strong>
                </span>
              </div>
            }
          />
        </div>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
