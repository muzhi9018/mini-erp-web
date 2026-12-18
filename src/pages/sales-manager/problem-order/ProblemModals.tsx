import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  Checkbox,
  DatePicker,
  Input,
  Modal,
  Radio,
  Select,
  Tag,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  centsText,
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import { PaymentExecutionStatusTag } from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  Field,
  GridTable,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  getCompanyAccountBalance,
  listCompanyAccountOptions,
} from '@/services/finance/companyAccount';
import {
  arrangeProblemPayment,
  closeProblem,
  confirmProblem,
  getProblemPayments,
  reconfirmProblem,
  recordOfflineProblemPayment,
  submitProblemChange,
  supplementProblem,
  voidProblem,
} from '@/services/sales/salesOrderProblem';
import {
  FUND_TRANSACTION_VOUCHER_MODEL,
  ORDER_PROBLEM_ATTACHMENT_MODEL,
} from '@/services/system/attachment';
import LossItemsEditor, { nextLossItemKey } from './LossItemsEditor';
import { computeCompensableLimit, useOrderLossSources } from './lossSources';
import {
  buildCloseChecks,
  computeRevisionDiff,
  isReloadableProblemError,
  type LossItemDraft,
  problemDetailPath,
  signedDeltaText,
  summarizeLossItems,
  useProblemText,
  validateFinancialDraft,
} from './shared';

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
  const [needDeduction, setNeedDeduction] = useState(
    (sourceRev?.deductionAmount ?? 0) > 0,
  );
  const [deductionAmountRaw, setDeductionAmountRaw] = useState(
    (sourceRev?.deductionAmount ?? 0) > 0
      ? String(sourceRev?.deductionAmount)
      : '',
  );
  const [deductionReason, setDeductionReason] = useState(
    sourceRev?.deductionReason ?? '',
  );
  const [deductionBasis, setDeductionBasis] = useState(
    sourceRev?.deductionBasis ?? '',
  );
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
  const parsedDed = needDeduction
    ? parseAmountResult(deductionAmountRaw, { positive: true })
    : { value: 0 };
  const dedCents =
    needDeduction && parsedDed.value != null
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
        needDeduction,
        deductionAmountRaw,
        deductionReason,
        deductionBasis,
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

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('fieldLossAmount')} required>
            {(id) => (
              <Input
                id={id}
                prefix="¥"
                inputMode="decimal"
                placeholder={t('fieldLossAmountPlaceholder')}
                value={lossAmountRaw}
                onChange={(e) => {
                  const val = e.target.value;
                  setLossAmountRaw(val);
                  if (
                    (val.trim() === '0' || val.trim() === '0.00') &&
                    !hasProtectedItems
                  ) {
                    setLossItems([]);
                    setNeedCompensation(false);
                    setCompensationAmountRaw('');
                    setNeedDeduction(false);
                    setDeductionAmountRaw('');
                  }
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field label={t('fieldLossRemark')}>
            {(id) => (
              <Input
                id={id}
                maxLength={1024}
                placeholder={t('fieldLossRemarkPlaceholder')}
                value={lossRemark}
                onChange={(e) => {
                  setLossRemark(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
        </div>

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
          {lossCents != null &&
            lossCents > 0n &&
            compSourcesVerified &&
            compLimit.effectiveMaxCompensableCents === 0n && (
              <Alert
                showIcon
                type="warning"
                title={t('compZeroCompensableNotice')}
              />
            )}
          <Field label={t('fieldNeedCompensation')}>
            {() => (
              <Radio.Group
                value={needCompensation}
                disabled={lossCents === 0n}
                onChange={(e) => {
                  setNeedCompensation(Boolean(e.target.value));
                  setDirty(true);
                }}
              >
                <Radio value={false}>{t('needCompensationNo')}</Radio>
                <Radio
                  value={true}
                  disabled={
                    compSourcesVerified &&
                    lossCents != null &&
                    lossCents > 0n &&
                    compLimit.effectiveMaxCompensableCents === 0n
                  }
                >
                  {t('needCompensationYes')}
                </Radio>
              </Radio.Group>
            )}
          </Field>
          {needCompensation && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('fieldCompensationAmount')} required>
                {(id) => (
                  <Input
                    id={id}
                    prefix="¥"
                    inputMode="decimal"
                    value={compensationAmountRaw}
                    onChange={(e) => {
                      setCompensationAmountRaw(e.target.value);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
              <Field label={t('fieldCompensationRemark')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={1024}
                    placeholder={t('fieldCompensationRemarkPlaceholder')}
                    value={compensationRemark}
                    onChange={(e) => {
                      setCompensationRemark(e.target.value);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </div>
          )}
          <div className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('compensationNotice')}
          </div>
        </div>

        {/* 公司承担与例外扣成 */}
        <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
          <Field label={t('fieldNeedDeduction')}>
            {() => (
              <Radio.Group
                value={needDeduction}
                disabled={lossCents === 0n}
                onChange={(e) => {
                  setNeedDeduction(Boolean(e.target.value));
                  setDirty(true);
                }}
              >
                <Radio value={false}>{t('needDeductionNo')}</Radio>
                <Radio value={true}>{t('needDeductionYes')}</Radio>
              </Radio.Group>
            )}
          </Field>
          {needDeduction && (
            <div className="grid gap-3">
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
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('fieldDeductionAmount')} required>
                  {(id) => (
                    <Input
                      id={id}
                      prefix="¥"
                      inputMode="decimal"
                      value={deductionAmountRaw}
                      onChange={(e) => {
                        setDeductionAmountRaw(e.target.value);
                        setDirty(true);
                      }}
                    />
                  )}
                </Field>
                <Field label={t('fieldDeductionPendingStatus')}>
                  {() => <Tag color="orange">{t('deductionPending')}</Tag>}
                </Field>
                <Field label={t('fieldDeductionReason')} required>
                  {(id) => (
                    <Input.TextArea
                      id={id}
                      rows={2}
                      maxLength={1024}
                      placeholder={t('fieldDeductionReasonPlaceholder')}
                      value={deductionReason}
                      onChange={(e) => {
                        setDeductionReason(e.target.value);
                        setDirty(true);
                      }}
                    />
                  )}
                </Field>
                <Field label={t('fieldDeductionBasis')} required>
                  {(id) => (
                    <Input.TextArea
                      id={id}
                      rows={2}
                      maxLength={1024}
                      placeholder={t('fieldDeductionBasisPlaceholder')}
                      value={deductionBasis}
                      onChange={(e) => {
                        setDeductionBasis(e.target.value);
                        setDirty(true);
                      }}
                    />
                  )}
                </Field>
              </div>
              <Alert showIcon type="warning" title={t('deductionNotice')} />
            </div>
          )}
        </div>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}

export function ReconfirmModal({
  problem,
  onCancel,
  onSaved,
  onReload,
  onEditChange,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
  onReload?: () => void;
  onEditChange?: () => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const [error, setError] = useState<string>();
  const [reloadableError, setReloadableError] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const lossSources = useOrderLossSources({
    orderId: problem.orderId,
    currentProblemId: problem.id,
    confirmedRevision: problem.confirmedRevision,
    includeNonProblemSources: false,
  });

  const diffs = computeRevisionDiff(
    problem.confirmedRevision,
    problem.draftRevision,
  );
  const protectedItems = [...lossSources.analysis.protectedOwnItems.values()];

  const oldCompCents =
    toCents(problem.confirmedRevision?.compensationAmount ?? 0) ?? 0n;
  const newCompCents =
    toCents(problem.draftRevision?.compensationAmount ?? 0) ?? 0n;
  const paidCents = toCents(problem.paidCompensationAmount ?? 0) ?? 0n;
  const unexecutedCents = toCents(problem.unexecutedScheduledAmount ?? 0) ?? 0n;
  const excessScheduledCents =
    newCompCents < oldCompCents && paidCents + unexecutedCents > newCompCents
      ? paidCents + unexecutedCents - newCompCents
      : 0n;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemActionInput) =>
      reconfirmProblem(payload),
    onSuccess: (updated) => {
      message.success(t('msgReconfirmed'));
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

  const handleConfirm = () => {
    setError(undefined);
    setReloadableError(false);
    const core = {
      id: problem.id,
      version: problem.version,
      draftRevisionId: problem.draftRevision?.id ?? null,
      draftRevisionVersion: problem.draftRevision?.version ?? null,
      confirmedRevisionVersion: problem.confirmedRevision?.version ?? null,
    };
    const sub = nextSubmissionSafely(submissionRef.current, core);
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...core, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={720}
      title={t('reconfirmModalTitle')}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {reloadableError && onReload && (
              <Button
                size="small"
                onClick={() => {
                  void lossSources.refetchAll();
                  onReload();
                }}
              >
                {t('reloadLatest')}
              </Button>
            )}
            {error && onEditChange && (
              <Button size="small" onClick={onEditChange}>
                {t('reconfirmBackToEdit')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel} disabled={mutation.isPending}>
              {t('cancel')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              onClick={handleConfirm}
            >
              {t('reconfirmConfirmBtn')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="warning" title={t('reconfirmModalHint')} />
        {problem.draftRevision?.changeReason && (
          <div className="rounded bg-[var(--ant-color-fill-quaternary)] p-3 text-xs">
            <span className="text-[var(--ant-color-text-secondary)]">
              {t('detailPendingChangeReason')}：
            </span>
            <strong>{problem.draftRevision.changeReason}</strong>
          </div>
        )}
        {protectedItems.length > 0 && (
          <Alert
            showIcon
            type="info"
            title={t('reconfirmProtectedHint')}
            description={
              <div className="grid gap-1 text-xs">
                {protectedItems.map((prot) => (
                  <div
                    key={prot.itemId}
                    className="flex flex-wrap items-center gap-1"
                  >
                    <span>
                      「{prot.description}」（{t('lossReferencedByLabel')}：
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
                        <span> ({cny(centsText(ref.amountCents))})</span>
                      </span>
                    ))}
                    <span>）</span>
                  </div>
                ))}
              </div>
            }
          />
        )}
        {excessScheduledCents > 0n && (
          <Alert
            showIcon
            type="info"
            title={t('reconfirmReductionPreview', {
              newComp: cny(centsText(newCompCents)),
              paid: cny(centsText(paidCents)),
              remaining: cny(centsText(newCompCents - paidCents)),
              excess: cny(centsText(excessScheduledCents)),
            })}
          />
        )}
        <GridTable
          minimum={520}
          alignRight={[1, 2, 3]}
          headers={[
            t('detailDiffField'),
            t('detailDiffBefore'),
            t('detailDiffAfter'),
            t('detailDiffDelta'),
          ]}
        >
          {diffs.map((row) => (
            <tr key={row.key}>
              <td>{t(row.labelKey)}</td>
              <td className="quote-right tabular-nums">{cny(row.before)}</td>
              <td className="quote-right font-semibold tabular-nums">
                {cny(row.after)}
              </td>
              <td
                className={`quote-right tabular-nums ${row.changed ? 'font-semibold text-[var(--ant-color-warning-text-active)]' : ''}`}
              >
                {signedDeltaText(row.delta)}
              </td>
            </tr>
          ))}
        </GridTable>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}

export function SupplementModal({
  problem,
  onCancel,
  onSaved,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const [resolution, setResolution] = useState(problem.resolution ?? '');
  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(problem.attachments),
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemSupplementInput) =>
      supplementProblem(payload),
    onSuccess: (updated) => {
      message.success(t('msgSupplemented'));
      allowNavigation();
      refreshFinance(['problem']);
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t('valVersionConflict')
          : errorMessage(cause, t('actionFailed')),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  const handleSave = () => {
    setError(undefined);
    const ids = uploadedIds(files);
    if (!resolution.trim() && ids.length === 0) {
      setError(t('valSupplementRequired'));
      return;
    }
    const core = {
      id: problem.id,
      version: problem.version,
      resolution: resolution.trim() || null,
      attachmentIds: ids,
    };
    const sub = nextSubmissionSafely(submissionRef.current, core);
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...core, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={680}
      title={t('supplementModalTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={mutation.isPending}>
            {t('cancel')}
          </Button>
          <Button
            type="primary"
            loading={mutation.isPending}
            onClick={handleSave}
          >
            {t('saveChanges')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="info" title={t('supplementHint')} />
        <Field label={t('fieldResolution')}>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={4}
              maxLength={4096}
              placeholder={t('fieldResolutionPlaceholder')}
              value={resolution}
              onChange={(e) => {
                setResolution(e.target.value);
                setDirty(true);
              }}
            />
          )}
        </Field>
        <Field label={t('fieldAttachments')}>
          {() => (
            <VoucherUpload
              model={ORDER_PROBLEM_ATTACHMENT_MODEL}
              files={files}
              onChange={(next) => {
                setFiles(next);
                setDirty(true);
              }}
            />
          )}
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}

export function CloseProblemModal({
  problem,
  onCancel,
  onSaved,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const checks = buildCloseChecks(problem);
  const allPassed = checks.every((c) => c.passed) && problem.canClose !== false;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemActionInput) => closeProblem(payload),
    onSuccess: (updated) => {
      message.success(t('msgClosed'));
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t('valVersionConflict')
          : errorMessage(cause, t('actionFailed')),
      );
    },
  });

  const handleClose = () => {
    setError(undefined);
    const core = { id: problem.id, version: problem.version };
    const sub = nextSubmissionSafely(submissionRef.current, core);
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...core, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={620}
      title={t('closeModalTitle')}
      onCancel={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel} disabled={mutation.isPending}>
            {t('cancel')}
          </Button>
          <Button
            type="primary"
            disabled={!allPassed}
            loading={mutation.isPending}
            onClick={handleClose}
          >
            {t('closeConfirmBtn')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="info" title={t('closeModalHint')} />
        <div className="grid gap-2">
          {checks.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between rounded border border-[var(--ant-color-border-secondary)] px-3 py-2 text-sm"
            >
              <span>{t(item.labelKey)}</span>
              <Tag color={item.passed ? 'green' : 'red'}>
                {t(item.passed ? 'closeCheckPassed' : 'closeCheckBlocked')}
              </Tag>
            </div>
          ))}
        </div>
        {problem.closeBlockReasons && problem.closeBlockReasons.length > 0 && (
          <Alert
            showIcon
            type="warning"
            title={problem.closeBlockReasons.join('；')}
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}

export function VoidProblemModal({
  problem,
  onCancel,
  onSaved,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemActionInput) => voidProblem(payload),
    onSuccess: (updated) => {
      message.success(t('msgVoided'));
      allowNavigation();
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t('valVersionConflict')
          : errorMessage(cause, t('actionFailed')),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    Boolean(reason.trim()),
    mutation.isPending,
    onCancel,
  );

  const handleVoid = () => {
    setError(undefined);
    if (!reason.trim()) {
      setError(t('valVoidReasonRequired'));
      return;
    }
    const core = {
      id: problem.id,
      version: problem.version,
      reason: reason.trim(),
    };
    const sub = nextSubmissionSafely(submissionRef.current, core);
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...core, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={600}
      title={t('voidModalTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={mutation.isPending}>
            {t('cancel')}
          </Button>
          <Button
            type="primary"
            danger
            disabled={problem.canVoid === false}
            loading={mutation.isPending}
            onClick={handleVoid}
          >
            {t('voidConfirmBtn')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="warning" title={t('voidModalWarning')} />
        {problem.voidBlockReason && (
          <Alert showIcon type="error" title={problem.voidBlockReason} />
        )}
        <Field label={t('voidReasonLabel')} required>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={1024}
              placeholder={t('voidReasonPlaceholder')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}

export function ArrangeCompensationModal({
  problem,
  onCancel,
  onSaved,
  onExecutePayment,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: () => void;
  onExecutePayment: (paymentId: Finance.Id) => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message } = App.useApp();
  const scopeKey = useFinanceScopeKey();
  const refreshFinance = useFinanceRefresh();

  const paymentsQuery = useQuery({
    queryKey: ['sales-order-problem-payments', scopeKey, problem.id],
    queryFn: () => getProblemPayments(problem.id),
    retry: false,
    refetchOnMount: 'always',
  });

  const canReadAccounts =
    hasPermission('finance-manager:company-account:query') ||
    hasPermission('finance-manager:company-account:balance-query') ||
    hasPermission('finance-manager:fund-transaction:query');
  const canBalance = hasPermission(
    'finance-manager:company-account:balance-query',
  );

  const accountsQuery = useQuery({
    queryKey: ['company-account-options', 'PAYMENT', scopeKey],
    queryFn: () => listCompanyAccountOptions('PAYMENT'),
    enabled: canReadAccounts,
    retry: false,
  });

  const [mode, setMode] = useState<'ARRANGE' | 'OFFLINE'>('ARRANGE');
  const [continueExecute, setContinueExecute] = useState(false);
  const [payeeName, setPayeeName] = useState(problem.customerName ?? '');
  const [accountName, setAccountName] = useState(problem.customerName ?? '');
  const [bankName, setBankName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [amountRaw, setAmountRaw] = useState(() =>
    problem.schedulableCompensationAmount != null &&
    problem.schedulableCompensationAmount > 0
      ? String(problem.schedulableCompensationAmount)
      : '',
  );
  const [remark, setRemark] = useState('');
  const [accountId, setAccountId] = useState('');
  const [occurredAt, setOccurredAt] = useState<Dayjs>(() => dayjs());
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const balanceQuery = useQuery({
    queryKey: ['company-account-balance', scopeKey, accountId],
    queryFn: () => getCompanyAccountBalance(accountId),
    enabled: mode === 'OFFLINE' && Boolean(accountId) && canBalance,
    retry: false,
  });

  const summary = paymentsQuery.data;
  const schedulableAmount =
    summary?.schedulableCompensationAmount ??
    problem.schedulableCompensationAmount ??
    0;
  const schedulableCents = toCents(schedulableAmount) ?? 0n;
  const existingPayments = summary?.payments ?? problem.payments ?? [];
  const executablePayments = existingPayments.filter(
    (item) =>
      item.executable &&
      !item.hasUnknownTransaction &&
      (toCents(item.remainingAmount) ?? 0n) > 0n,
  );
  const [reloadableError, setReloadableError] = useState(false);

  // 最新可安排额度加载完成且用户尚未手工修改金额时，同步默认填入金额
  useEffect(() => {
    if (!summary || dirty) return;
    const latestCents =
      toCents(summary.schedulableCompensationAmount ?? 0) ?? 0n;
    setAmountRaw(latestCents > 0n ? centsText(latestCents) : '');
  }, [dirty, summary]);

  const parsedAmount = parseAmountResult(amountRaw, { positive: true });
  const inputCents =
    parsedAmount.value != null ? toCents(parsedAmount.value) : null;
  const balanceCents =
    balanceQuery.data?.bookBalance != null
      ? toCents(balanceQuery.data.bookBalance)
      : null;
  const projectedBalanceCents =
    balanceCents != null && inputCents != null
      ? balanceCents - inputCents
      : null;
  const balanceInsufficient =
    mode === 'OFFLINE' &&
    projectedBalanceCents != null &&
    projectedBalanceCents < 0n;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemCompensationPaymentInput) =>
      mode === 'OFFLINE'
        ? recordOfflineProblemPayment(payload)
        : arrangeProblemPayment(payload),
    onSuccess: (created) => {
      message.success(
        t(mode === 'OFFLINE' ? 'offlineSuccess' : 'arrangeSuccess'),
      );
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase', 'problem']);
      if (mode === 'ARRANGE' && continueExecute && created?.id) {
        onExecutePayment(created.id);
      } else {
        onSaved();
      }
    },
    onError: (cause) => {
      setReloadableError(isReloadableProblemError(cause));
      setError(
        isVersionConflict(cause)
          ? t('valVersionConflict')
          : errorMessage(cause, t('actionFailed')),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  const handleSubmit = () => {
    setError(undefined);
    if (!payeeName.trim()) {
      setError(t('valPayeeNameRequired'));
      return;
    }
    if (!accountName.trim()) {
      setError(t('valAccountNameRequired'));
      return;
    }
    if (!bankName.trim()) {
      setError(t('valBankNameRequired'));
      return;
    }
    if (!accountNo.trim()) {
      setError(t('valAccountNoRequired'));
      return;
    }
    if (parsedAmount.value == null || inputCents == null || inputCents <= 0n) {
      setError(t('valPayAmountInvalid'));
      return;
    }
    if (inputCents > schedulableCents) {
      setError(
        t('valPayAmountExceedsSchedulable', {
          max: cny(centsText(schedulableCents)),
        }),
      );
      return;
    }
    if (mode === 'OFFLINE') {
      if (!accountId) {
        setError(t('valAccountRequired'));
        return;
      }
      if (balanceInsufficient) {
        setError(t('valBalanceInsufficient'));
        return;
      }
      if (!occurredAt?.isValid() || occurredAt.isAfter(dayjs())) {
        setError(t('valOccurredAtInvalid'));
        return;
      }
      if (!uploadsReady(files)) {
        setError(t('valVoucherRequired'));
        return;
      }
    }

    const corePayload: Omit<
      Sales.ProblemCompensationPaymentInput,
      'requestId'
    > = {
      problemId: problem.id,
      problemVersion: problem.version,
      payeeName: payeeName.trim(),
      accountName: accountName.trim(),
      bankName: bankName.trim(),
      // 纯文本原样保留前导零
      accountNo: accountNo.trim(),
      amount: parsedAmount.value,
      remark: remark.trim() || null,
      ...(mode === 'OFFLINE'
        ? {
            accountId,
            occurredAt: occurredAt.toISOString(),
            attachmentIds: uploadedIds(files),
          }
        : {}),
    };
    const sub = nextSubmissionSafely(submissionRef.current, {
      mode,
      ...corePayload,
    });
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...corePayload, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={820}
      title={t('arrangeModalTitle')}
      onCancel={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {reloadableError && (
              <Button size="small" onClick={() => void paymentsQuery.refetch()}>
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
              disabled={
                mutation.isPending ||
                schedulableCents <= 0n ||
                summary?.canArrangePayment === false ||
                balanceInsufficient
              }
              loading={mutation.isPending}
              onClick={handleSubmit}
            >
              {t(mode === 'OFFLINE' ? 'offlineSubmitBtn' : 'arrangeSubmitBtn')}
            </Button>
          </div>
        </div>
      }
    >
      {paymentsQuery.isPending && !summary ? (
        <QueryStatus pending />
      ) : (
        <div className={styles.stack} inert={mutation.isPending}>
          {/* 顶部只读额度核对 */}
          <section className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <strong className="font-mono">{problem.problemNumber}</strong>
                <span className="mx-2 text-[var(--ant-color-text-tertiary)]">
                  ·
                </span>
                <span className="font-mono">{problem.orderNumber}</span>
                <span className="mx-2 text-[var(--ant-color-text-tertiary)]">
                  ·
                </span>
                <span>{problem.title}</span>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <div className={styles.muted}>{t('statConfirmedLoss')}</div>
                <div className="font-semibold tabular-nums">
                  {cny(problem.confirmedLossAmount)}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('detailCompSixConfirmed')}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(
                    summary?.confirmedCompensationAmount ??
                      problem.confirmedCompensationAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('detailCompSixUnexecuted')}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(
                    summary?.unexecutedScheduledAmount ??
                      problem.unexecutedScheduledAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>{t('detailCompSixPaid')}</div>
                <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
                  {cny(
                    summary?.paidCompensationAmount ??
                      problem.paidCompensationAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('detailCompSixRemaining')}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(
                    summary?.remainingCompensationAmount ??
                      problem.remainingCompensationAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('detailCompSixSchedulable')}
                </div>
                <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                  {cny(schedulableAmount)}
                </div>
              </div>
            </div>
          </section>

          {summary?.arrangeBlockReason && (
            <Alert showIcon type="warning" title={summary.arrangeBlockReason} />
          )}

          {executablePayments.length > 0 && (
            <Alert
              showIcon
              type="info"
              title={t('arrangeExistingNotice', {
                numbers: executablePayments
                  .map((item) => item.paymentNumber)
                  .join('、'),
              })}
              action={
                <Button
                  size="small"
                  type="primary"
                  onClick={() => onExecutePayment(executablePayments[0].id)}
                >
                  {t('arrangeDirectExecute')}
                </Button>
              }
            />
          )}

          {existingPayments.length > 0 && (
            <div className="grid gap-1">
              <GridTable
                minimum={560}
                alignRight={[2, 3]}
                headers={[
                  t('detailPayColDoc'),
                  t('detailPayColPayee'),
                  t('detailPayColLocked'),
                  t('detailPayColRemaining'),
                  t('detailPayColStatus'),
                ]}
              >
                {existingPayments.map((pay) => (
                  <tr key={String(pay.id)}>
                    <td className="font-mono text-xs">{pay.paymentNumber}</td>
                    <td>
                      <div>{pay.accountName || pay.payeeName}</div>
                      <div className={`${styles.muted} font-mono text-xs`}>
                        {pay.bankName || '—'} · {pay.accountNo || '—'}
                      </div>
                    </td>
                    <td className="quote-right tabular-nums">
                      {cny(pay.amount)}
                    </td>
                    <td className="quote-right tabular-nums">
                      {cny(pay.remainingAmount)}
                    </td>
                    <td>
                      <PaymentExecutionStatusTag status={pay.executionStatus} />
                    </td>
                  </tr>
                ))}
              </GridTable>
            </div>
          )}

          {/* 登记方式 */}
          <Field label={t('arrangeModeLabel')}>
            {() => (
              <Radio.Group
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  setDirty(true);
                  setError(undefined);
                }}
                className="grid gap-2"
              >
                <Radio value="ARRANGE">{t('arrangeModeArrange')}</Radio>
                <Radio value="OFFLINE">{t('arrangeModeOffline')}</Radio>
              </Radio.Group>
            )}
          </Field>

          {/* 手填收款资料 */}
          <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
            <Field label={t('arrangePayeeName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t('arrangePayeeNamePlaceholder')}
                  value={payeeName}
                  onChange={(e) => {
                    setPayeeName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('arrangeAccountName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t('arrangeAccountNamePlaceholder')}
                  value={accountName}
                  onChange={(e) => {
                    setAccountName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('arrangeBankName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t('arrangeBankNamePlaceholder')}
                  value={bankName}
                  onChange={(e) => {
                    setBankName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('arrangeAccountNo')} required>
              {(id) => (
                <Input
                  id={id}
                  className="font-mono"
                  maxLength={64}
                  placeholder={t('arrangeAccountNoPlaceholder')}
                  value={accountNo}
                  onChange={(e) => {
                    setAccountNo(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field
              label={t(
                mode === 'OFFLINE' ? 'arrangeOfflineAmount' : 'arrangeAmount',
              )}
              required
            >
              {(id) => (
                <Input
                  id={id}
                  prefix="¥"
                  inputMode="decimal"
                  value={amountRaw}
                  suffix={
                    schedulableCents > 0n && inputCents !== schedulableCents ? (
                      <Button
                        type="link"
                        size="small"
                        className="!h-auto !p-0 text-xs"
                        onClick={() => {
                          setAmountRaw(centsText(schedulableCents));
                          setDirty(true);
                        }}
                      >
                        {t('arrangeFillSchedulable')}
                      </Button>
                    ) : undefined
                  }
                  onChange={(e) => {
                    setAmountRaw(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('arrangeRemark')}>
              {(id) => (
                <Input
                  id={id}
                  maxLength={1024}
                  value={remark}
                  onChange={(e) => {
                    setRemark(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <div className="text-xs text-[var(--ant-color-text-secondary)] sm:col-span-2">
              {t('arrangeAccountNoHint')}
            </div>
          </div>

          {mode === 'ARRANGE' && (
            <Checkbox
              checked={continueExecute}
              onChange={(e) => setContinueExecute(e.target.checked)}
            >
              {t('arrangeContinueExecute')}
            </Checkbox>
          )}

          {mode === 'OFFLINE' && (
            <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('detailTxnColAccount')} required>
                  {(id) => (
                    <div>
                      <Select
                        id={id}
                        className="w-full"
                        showSearch={{ optionFilterProp: 'label' }}
                        loading={accountsQuery.isPending}
                        value={accountId || undefined}
                        options={(accountsQuery.data ?? []).map((acc) => ({
                          value: String(acc.id),
                          label: `${acc.title}（${acc.bankName}）`,
                        }))}
                        onChange={(val) => {
                          setAccountId(val);
                          setDirty(true);
                        }}
                      />
                      {balanceCents != null &&
                        projectedBalanceCents != null && (
                          <div
                            className={`mt-1 text-xs tabular-nums ${balanceInsufficient ? 'font-medium text-[var(--ant-color-error)]' : 'text-[var(--ant-color-text-tertiary)]'}`}
                          >
                            {cny(centsText(balanceCents))} →{' '}
                            {cny(centsText(projectedBalanceCents))}
                            {balanceInsufficient
                              ? ` · ${t('valBalanceInsufficient')}`
                              : ''}
                          </div>
                        )}
                    </div>
                  )}
                </Field>
                <Field label={t('detailTxnColTime')} required>
                  {(id) => (
                    <DatePicker
                      id={id}
                      showTime
                      className="w-full"
                      value={occurredAt}
                      disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                      onChange={(val) => {
                        if (val) {
                          setOccurredAt(val);
                          setDirty(true);
                        }
                      }}
                    />
                  )}
                </Field>
              </div>
              <Field label={t('detailTxnColVoucher')} required>
                {() => (
                  <VoucherUpload
                    model={FUND_TRANSACTION_VOUCHER_MODEL}
                    files={files}
                    onChange={(next) => {
                      setFiles(next);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </div>
          )}

          {error && <Alert showIcon type="error" title={error} />}
        </div>
      )}
    </Modal>
  );
}
