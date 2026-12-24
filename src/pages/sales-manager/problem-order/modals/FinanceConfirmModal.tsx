import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Input, Modal } from 'antd';
import { useMemo, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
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
  useProblemText,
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
  const t = useProblemText();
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
        t(mode === 'change' ? 'msgChangeSubmitted' : 'msgConfirmed'),
      );
      allowNavigation();
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      if (isVersionConflict(cause)) {
        setReloadableError(true);
        setError(t('valVersionConflict'));
      } else {
        setReloadableError(isReloadableProblemError(cause));
        setError(errorMessage(cause, t('actionFailed')));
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
      setError(t('valChangeReasonRequired'));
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
        setError(t(checked.errorKey, checked.errorValues));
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
      setError(t('valRandomUnavailable'));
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
      title={t(mode === 'change' ? 'changeModalTitle' : 'confirmModalTitle')}
      onCancel={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[var(--ant-color-text-secondary)]">
            {reloadableError && (
              <Button size="small" onClick={handleReloadAll}>
                {t('reloadLatest')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={close} disabled={mutation.isPending}>
              {t('cancel')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              onClick={handleSubmit}
            >
              {t(mode === 'change' ? 'changeSubmitBtn' : 'confirmSubmitBtn')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={t(mode === 'change' ? 'changeModalHint' : 'confirmModalHint')}
        />

        {/* 核对摘要 */}
        <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <div className={styles.muted}>{t('fieldLossAmount')}</div>
            <div className="font-semibold tabular-nums">
              {lossCents != null ? cny(centsText(lossCents)) : '—'}
            </div>
          </div>
          <div>
            <div className={styles.muted}>{t('statNewLoss')}</div>
            <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
              {lossCents === 0n ? cny(0) : cny(centsText(summary.newLossCents))}
            </div>
          </div>
          <div>
            <div className={styles.muted}>{t('lossSummaryMaxCompensable')}</div>
            <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
              {lossCents === 0n
                ? cny(0)
                : compSourcesVerified
                  ? cny(centsText(compLimit.effectiveMaxCompensableCents))
                  : t('lossSummaryCompensableUnverified')}
            </div>
          </div>
          <div>
            <div className={styles.muted}>{t('fieldCompensationAmount')}</div>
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
            <div className={styles.muted}>{t('fieldPlannedCompanyBear')}</div>
            <div className="font-semibold tabular-nums">
              {plannedBearCents != null
                ? cny(centsText(plannedBearCents))
                : '—'}
            </div>
          </div>
        </div>

        {mode === 'change' && (
          <Field label={t('changeReasonLabel')} required>
            {(id) => (
              <Input.TextArea
                id={id}
                rows={2}
                maxLength={1024}
                placeholder={t('changeReasonPlaceholder')}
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
            {t('compensationNotice')}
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
                  {t('fieldDeductionSalesperson')}：
                  <strong>{problem.salespersonName || '—'}</strong>
                </span>
                <span>
                  {t('fieldDeductionAvailable')}：
                  <strong className="tabular-nums">
                    {problem.salesCommissionDeductible
                      ? cny(problem.salesCommissionAvailable)
                      : t('fieldDeductionUnavailable')}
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
