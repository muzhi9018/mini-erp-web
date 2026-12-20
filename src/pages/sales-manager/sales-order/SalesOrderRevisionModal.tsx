import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Modal, type UploadFile } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import {
  cny,
  cny6,
  isUncertainError,
  parseAmountResult,
} from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import {
  toUploadFiles,
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { listCostItemOptions } from '@/services/finance/costItem';
import {
  getCompletion,
  previewCompletionRevision,
  reviseCompletion,
} from '@/services/finance/salesOrderFinance';
import { useStyles } from '../shared/style';
import { errorMessage, Field } from '../shared/ui';
import {
  buildSettlementBase,
  CompletionBreakdown,
  CompletionCostsTable,
  type DiffRow,
  errorCode,
  revisionTime,
  SettlementAccountStatus,
  SettlementFields,
  type SettlementFieldValues,
  VoucherLinks,
} from './completionShared';
import {
  type RevisionCostRow,
  RevisionCostsEditor,
} from './RevisionCostsEditor';
import { SalesOrderRevisionPreview } from './SalesOrderRevisionPreview';
import { useOrderText } from './shared';

function sameTime(a?: string | null, b?: string | null) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return dayjs(a).valueOf() === dayjs(b).valueOf();
}

function attachmentIdsOf(
  ids?: string[] | null,
  files?: Finance.Attachment[] | null,
) {
  return (ids ?? files?.map((file) => String(file.id)) ?? []).map(String);
}

export default function SalesOrderRevisionModal({
  order,
  completion,
  onCancel,
  onSaved,
}: {
  order: Sales.Order;
  completion: Finance.SalesOrderCompletion;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const { hasPermission } = useAccess();
  const canReadCostItems =
    hasPermission('finance-manager:cost-item:query') ||
    hasPermission('finance-manager:sales-order-cost:create');

  const [base, setBase] = useState(completion);
  const [latest, setLatest] = useState<Finance.SalesOrderCompletion>();
  const [settlementAmount, setSettlementAmount] = useState(
    String(completion.settlementAmount ?? ''),
  );
  const [accountId, setAccountId] = useState(
    completion.accountId ? String(completion.accountId) : '',
  );
  const [accountUnavailable, setAccountUnavailable] = useState(false);
  const [settledAt, setSettledAt] = useState<Dayjs>(() =>
    completion.settledAt ? dayjs(completion.settledAt) : dayjs(),
  );
  const initialSettledAt = useRef(settledAt);
  const [referenceRate, setReferenceRate] = useState(
    completion.referenceRate != null ? String(completion.referenceRate) : '',
  );
  const [settlementRemark, setSettlementRemark] = useState(
    completion.settlementRemark ?? '',
  );
  const [reason, setReason] = useState('');
  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(completion.attachments),
  );
  const initialAttachmentIds = useRef(
    attachmentIdsOf(completion.attachmentIds, completion.attachments).join(','),
  );
  const [costRows, setCostRows] = useState<RevisionCostRow[]>(() =>
    (completion.costs ?? [])
      .filter((cost) => cost.source === 'MANUAL')
      .map((cost) => ({
        key: String(cost.id),
        id: cost.id ? String(cost.id) : undefined,
        costItemId: cost.costItemId ? String(cost.costItemId) : undefined,
        amount: String(cost.amount ?? ''),
        occurredAt: cost.occurredAt ? dayjs(cost.occurredAt) : dayjs(),
        remark: cost.remark ?? '',
      })),
  );
  const initialCostsKey = useRef(
    JSON.stringify(
      costRows.map((row) => [
        row.id ?? '',
        row.costItemId ?? '',
        row.amount,
        row.occurredAt.toISOString(),
        row.remark,
      ]),
    ),
  );
  const [preview, setPreview] = useState<Finance.SalesOrderCompletionPreview>();
  const [stalePreview, setStalePreview] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string>();
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [recheckFailed, setRecheckFailed] = useState(false);
  const [sameVersion, setSameVersion] = useState(false);
  const submittingRef = useRef(false);
  const recheckingRef = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);
  const rowSequence = useRef(0);

  const accountsQuery = useCompanyAccountOptions('RECEIPT');
  const costItemsQuery = useQuery({
    queryKey: ['cost-item-options'],
    queryFn: listCostItemOptions,
    enabled: canReadCostItems,
    retry: false,
  });
  const accounts = accountsQuery.data ?? [];
  const costItemOptions = (() => {
    const options = new Map<string, string>();
    for (const item of costItemsQuery.data ?? []) {
      if (item.source === 'MANUAL') options.set(String(item.id), item.name);
    }
    for (const cost of completion.costs ?? []) {
      if (cost.source === 'MANUAL' && cost.costItemId) {
        if (!options.has(String(cost.costItemId))) {
          options.set(String(cost.costItemId), cost.costItemName);
        }
      }
    }
    return [...options.entries()].map(([value, label]) => ({
      value,
      label,
    }));
  })();

  useEffect(() => {
    if (!accountsQuery.data) return;
    if (
      accountId &&
      !accountsQuery.data.some(
        (account) => String(account.id) === String(accountId),
      )
    ) {
      setAccountId('');
      setAccountUnavailable(true);
    }
  }, [accountId, accountsQuery.data]);

  const locked =
    base.postingStatus === 'POSTED' ||
    base.postingStatus === 'LEGACY' ||
    latest?.postingStatus === 'POSTED' ||
    latest?.postingStatus === 'LEGACY';
  const lockedStatus =
    base.postingStatus === 'LEGACY' || latest?.postingStatus === 'LEGACY'
      ? 'LEGACY'
      : base.postingStatus === 'POSTED' || latest?.postingStatus === 'POSTED'
        ? 'POSTED'
        : undefined;
  const costsKey = JSON.stringify(
    costRows.map((row) => [
      row.id ?? '',
      row.costItemId ?? '',
      row.amount,
      row.occurredAt.toISOString(),
      row.remark,
    ]),
  );
  const dirty =
    settlementAmount !== String(base.settlementAmount ?? '') ||
    accountId !== String(base.accountId ?? '') ||
    !settledAt.isSame(initialSettledAt.current) ||
    referenceRate !== String(base.referenceRate ?? '') ||
    settlementRemark !== (base.settlementRemark ?? '') ||
    Boolean(reason) ||
    uploadedIds(files).join(',') !== initialAttachmentIds.current ||
    costsKey !== initialCostsKey.current;
  const busy = previewing || submitting || rechecking;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel, {
    discardTitle: t('discardDraft'),
    discardDescription: t('discardDraftHint'),
    confirm: t('confirm'),
    cancel: t('cancel'),
  });
  const revisionBlocked = uncertain && !sameVersion;

  useEffect(() => {
    if (uncertain || latest)
      resultRef.current?.scrollIntoView?.({ block: 'start' });
  }, [uncertain, latest, recheckFailed, sameVersion, rechecking]);

  const invalidatePreview = (markStale = true) => {
    sequence.current += 1;
    setPreview(undefined);
    setPreviewing(false);
    setPreviewError(undefined);
    setStalePreview((current) => markStale && (current || Boolean(preview)));
  };

  const changeSettlementFields = (patch: Partial<SettlementFieldValues>) => {
    if (patch.settlementAmount !== undefined)
      setSettlementAmount(patch.settlementAmount);
    if (patch.accountId !== undefined) {
      setAccountId(patch.accountId);
      setAccountUnavailable(false);
    }
    if (patch.settledAt) setSettledAt(patch.settledAt);
    if (patch.referenceRate !== undefined)
      setReferenceRate(patch.referenceRate);
    if (patch.settlementRemark !== undefined)
      setSettlementRemark(patch.settlementRemark);
    if (patch.files) setFiles(patch.files);
    invalidatePreview(true);
    setError(undefined);
  };

  const checkLatest = async () => {
    if (recheckingRef.current) return;
    recheckingRef.current = true;
    setRechecking(true);
    setRecheckFailed(false);
    setSameVersion(false);
    try {
      const fresh = await getCompletion(order.id);
      if (!fresh) throw new Error('missing completion');
      if (
        fresh.postingStatus === 'POSTED' ||
        fresh.postingStatus === 'LEGACY'
      ) {
        setLatest(fresh);
        invalidatePreview(false);
        return;
      }
      if (fresh.version !== base.version) {
        setLatest(fresh);
        invalidatePreview(false);
        return;
      }
      setLatest(undefined);
      setSameVersion(true);
    } catch {
      setRecheckFailed(true);
    } finally {
      recheckingRef.current = false;
      setRechecking(false);
    }
  };

  const accountLabel = (value: Partial<Finance.SalesOrderCompletion>) => {
    const parts = [
      value.accountTitle,
      value.accountName,
      value.accountNo,
    ].filter(Boolean);
    if (parts.length) return parts.join(' · ');
    return value.accountId ? String(value.accountId) : '—';
  };

  const buildPayload = ():
    | {
        payload: Finance.SalesOrderCompletionRevisionForm;
        error?: undefined;
      }
    | { payload?: undefined; error: string } => {
    const settlement = buildSettlementBase({
      orderId: order.id,
      settlementAmount,
      accountId,
      accounts,
      settledAt,
      referenceRate,
      settlementRemark,
      files,
    });
    if (!settlement.form) return { error: t(settlement.error) };
    let manualCosts: Finance.CompletionManualCostInput[] | null = null;
    if (canReadCostItems) {
      const built: Finance.CompletionManualCostInput[] = [];
      for (const row of costRows) {
        if (!row.costItemId) return { error: t('revisionCostInvalid') };
        const amount = parseAmountResult(row.amount, { positive: true });
        if (amount.value == null) return { error: t('revisionCostInvalid') };
        if (!row.occurredAt.isValid()) {
          return { error: t('revisionCostInvalid') };
        }
        built.push({
          ...(row.id ? { id: row.id } : {}),
          costItemId: row.costItemId,
          amount: amount.value,
          occurredAt: row.occurredAt.toISOString(),
          remark: row.remark.trim() || null,
        });
      }
      manualCosts = built;
    }
    return {
      payload: {
        ...settlement.form,
        version: Number(base.version),
        manualCosts,
        revisionReason: reason.trim() || null,
      },
    };
  };

  const runPreview = async (
    payload: Finance.SalesOrderCompletionRevisionForm,
    options: { keepError?: boolean } = {},
  ) => {
    const current = ++sequence.current;
    setPreviewing(true);
    setPreviewError(undefined);
    try {
      const result = await previewCompletionRevision(payload);
      if (current !== sequence.current) return;
      setPreview(result);
      setStalePreview(false);
      if (!options.keepError) setError(undefined);
    } catch (cause) {
      if (current !== sequence.current) return;
      setPreview(undefined);
      setPreviewError(errorMessage(cause, t('revisionPreviewFailed')));
      const code = errorCode(cause);
      if (
        code === 'order.completion.version-conflict' ||
        code === 'order.completion.preview-changed' ||
        code === 'order.completion.posted-locked' ||
        code === 'order.completion.legacy-locked'
      ) {
        try {
          const fresh = await getCompletion(order.id);
          if (fresh) setLatest(fresh);
        } catch {
          // Keep the original preview error.
        }
      }
    } finally {
      if (current === sequence.current) setPreviewing(false);
    }
  };

  const startPreview = () => {
    if (locked) {
      setError(
        t(
          lockedStatus === 'LEGACY'
            ? 'revisionLockedLegacy'
            : 'revisionLockedPosted',
        ),
      );
      return;
    }
    const result = buildPayload();
    if (!result.payload) {
      setError(result.error);
      return;
    }
    setError(undefined);
    void runPreview(result.payload);
  };

  const submit = async () => {
    if (submittingRef.current) return;
    if (locked) {
      setError(
        t(
          lockedStatus === 'LEGACY'
            ? 'revisionLockedLegacy'
            : 'revisionLockedPosted',
        ),
      );
      return;
    }
    if (!reason.trim()) {
      setError(t('revisionReasonRequired'));
      return;
    }
    const result = buildPayload();
    if (!result.payload) {
      setError(result.error);
      return;
    }
    if (!preview?.previewVersion) {
      setError(t('completionPreviewRequired'));
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(undefined);
    const revisionReason = reason.trim();
    try {
      await reviseCompletion({
        ...result.payload,
        previewVersion: preview.previewVersion,
        revisionReason,
      });
      allowNavigation();
      message.success(t('revisionSuccess'));
      onSaved();
    } catch (cause) {
      if (isUncertainError(cause)) {
        setUncertain(true);
        invalidatePreview(false);
        setError(undefined);
        // 超时/断线只回查详情，绝不凭版本或字段一致推断本次修订成功。
        await checkLatest();
        return;
      }
      const code = errorCode(cause);
      setError(errorMessage(cause, t('revisionSubmitFailed')));
      invalidatePreview(true);
      if (
        code === 'order.completion.version-conflict' ||
        code === 'order.completion.preview-changed' ||
        code === 'order.completion.posted-locked' ||
        code === 'order.completion.legacy-locked' ||
        code === 'order.completion.manual-cost-not-found' ||
        code === 'order.completion.manual-cost-item-unavailable' ||
        code === 'order.completion.account-version-conflict' ||
        code === 'order.completion.account-disabled' ||
        code === 'order.completion.settled-before-opening'
      ) {
        try {
          const fresh = await getCompletion(order.id);
          if (fresh) setLatest(fresh);
        } catch {
          // Show the original business error.
        }
        if (code === 'order.completion.preview-changed') {
          void runPreview(result.payload, { keepError: true });
        }
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const applyLatest = () => {
    if (!latest) return;
    setBase(latest);
    setLatest(undefined);
    setUncertain(false);
    setSameVersion(false);
    setRecheckFailed(false);
    invalidatePreview(false);
    setStalePreview(false);
    setError(undefined);
  };

  const addCost = () => {
    rowSequence.current += 1;
    setCostRows((current) => [
      ...current,
      {
        key: `new-${rowSequence.current}`,
        amount: '',
        occurredAt: dayjs(),
        remark: '',
      },
    ]);
    invalidatePreview(true);
    setError(undefined);
  };
  const updateCost = (
    key: string,
    patch: Partial<Omit<RevisionCostRow, 'key'>>,
  ) => {
    setCostRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
    invalidatePreview(true);
    setError(undefined);
  };
  const removeCost = (key: string) => {
    setCostRows((current) => current.filter((row) => row.key !== key));
    invalidatePreview(true);
    setError(undefined);
  };

  const currentRate = (
    value?: number | null,
    source?: Finance.RateSource | null,
  ) => {
    if (value == null) return t('rateNotApplicable');
    const sourceKey =
      source === 'MANUAL'
        ? 'rateManual'
        : source === 'DERIVED'
          ? 'rateDerived'
          : 'rateNotApplicable';
    return `${value} · ${t(sourceKey)}`;
  };
  const latestDetails = (value: Finance.SalesOrderCompletion) => (
    <div className="grid gap-3">
      <div className="grid gap-1">
        <span>
          {t('completionCompanyAccount')}: {accountLabel(value)}
        </span>
        <span>
          {t('settledAt')}: {revisionTime(value.settledAt)}
        </span>
        <span>
          {t('referenceRateLabel')}:{' '}
          {currentRate(value.referenceRate, value.referenceRateSource)}
        </span>
        <span>
          {t('settlementRemark')}: {value.settlementRemark || '—'}
        </span>
        <div>
          {t('settlementVoucher')}:{' '}
          <VoucherLinks
            attachments={value.attachments}
            empty={
              value.attachmentIds?.length
                ? value.attachmentIds.map(String).join(', ')
                : t('revisionNoVoucher')
            }
          />
        </div>
        {value.postingStatus === 'POSTED' && (
          <span>
            {t('postingStatusLabel')}: {t('postingPosted')}
            {value.postedAt ? ` · ${revisionTime(value.postedAt)}` : ''}
          </span>
        )}
      </div>
      <CompletionBreakdown
        data={value}
        preview={value.postingStatus === 'PENDING_POSTING'}
        legacy={value.postingStatus === 'LEGACY'}
      />
      <CompletionCostsTable costs={value.costs ?? []} />
    </div>
  );
  const diffRows: DiffRow[] = preview
    ? [
        {
          key: 'settlement',
          label: t('settlementAmount'),
          before: cny(base.settlementAmount),
          after: cny(preview.settlementAmount),
          changed: cny(base.settlementAmount) !== cny(preview.settlementAmount),
        },
        {
          key: 'account',
          label: t('completionCompanyAccount'),
          before: accountLabel(base),
          after: accountLabel(preview),
          changed:
            String(base.accountId ?? '') !== String(preview.accountId ?? '') ||
            base.accountVersion !== preview.accountVersion,
        },
        {
          key: 'settledAt',
          label: t('settledAt'),
          before: revisionTime(base.settledAt),
          after: revisionTime(preview.settledAt),
          changed: !sameTime(base.settledAt, preview.settledAt),
        },
        {
          key: 'rate',
          label: t('referenceRateLabel'),
          before: currentRate(base.referenceRate, base.referenceRateSource),
          after: currentRate(
            preview.referenceRate,
            preview.referenceRateSource,
          ),
          changed:
            String(base.referenceRate ?? '') !==
              String(preview.referenceRate ?? '') ||
            base.referenceRateSource !== preview.referenceRateSource,
        },
        {
          key: 'remark',
          label: t('settlementRemark'),
          before: base.settlementRemark || '—',
          after: preview.settlementRemark || '—',
          changed:
            (base.settlementRemark ?? '') !== (preview.settlementRemark ?? ''),
        },
        {
          key: 'purchaseCost',
          label: t('purchaseCost'),
          before: cny(base.purchaseCostAmount),
          after: cny(preview.purchaseCostAmount),
          changed:
            cny(base.purchaseCostAmount) !== cny(preview.purchaseCostAmount),
        },
        {
          key: 'otherCost',
          label: t('otherCost'),
          before: cny(base.otherCostAmount),
          after: cny(preview.otherCostAmount),
          changed: cny(base.otherCostAmount) !== cny(preview.otherCostAmount),
        },
        {
          key: 'totalCost',
          label: t('totalCost'),
          before: cny(base.totalCostAmount),
          after: cny(preview.totalCostAmount),
          changed: cny(base.totalCostAmount) !== cny(preview.totalCostAmount),
        },
        {
          key: 'profit',
          label: t('profit'),
          before: cny(base.profitAmount),
          after: cny(preview.profitAmount),
          changed: cny(base.profitAmount) !== cny(preview.profitAmount),
        },
        {
          key: 'gross',
          label: t('grossCommission'),
          before: cny6(base.grossCommission),
          after: cny6(preview.grossCommission),
          changed: cny6(base.grossCommission) !== cny6(preview.grossCommission),
        },
        {
          key: 'a1',
          label: t('agentCommissionShare'),
          before: cny6(base.agentCommissionShare),
          after: cny6(preview.agentCommissionShare),
          changed:
            cny6(base.agentCommissionShare) !==
            cny6(preview.agentCommissionShare),
        },
        {
          key: 'a2',
          label: t('agentProfitShare'),
          before: cny6(base.agentProfitShare),
          after: cny6(preview.agentProfitShare),
          changed:
            cny6(base.agentProfitShare) !== cny6(preview.agentProfitShare),
        },
        {
          key: 'sales',
          label: t('salesNetCommission'),
          before: cny(base.salespersonAmount),
          after: cny(preview.salespersonAmount),
          changed:
            cny(base.salespersonAmount) !== cny(preview.salespersonAmount),
        },
        {
          key: 'agent',
          label: t('agentCommission'),
          before: cny(base.agentAmount),
          after: cny(preview.agentAmount),
          changed: cny(base.agentAmount) !== cny(preview.agentAmount),
        },
        {
          key: 'final',
          label: t('finalProfit'),
          before: cny(base.finalProfitAmount),
          after: cny(preview.finalProfitAmount),
          changed:
            cny(base.finalProfitAmount) !== cny(preview.finalProfitAmount),
        },
        {
          key: 'voucher',
          label: t('revisionVoucher'),
          before: (
            <VoucherLinks
              attachments={base.attachments}
              empty={
                base.attachmentIds?.length
                  ? base.attachmentIds.map(String).join(', ')
                  : t('revisionNoVoucher')
              }
            />
          ),
          after: (
            <VoucherLinks
              attachments={preview.attachments}
              empty={
                preview.attachmentIds?.length
                  ? preview.attachmentIds.map(String).join(', ')
                  : t('revisionNoVoucher')
              }
            />
          ),
          changed:
            attachmentIdsOf(base.attachmentIds, base.attachments).join(',') !==
            attachmentIdsOf(preview.attachmentIds, preview.attachments).join(
              ',',
            ),
        },
      ]
    : [];
  return (
    <Modal
      open
      width={900}
      title={`${t('revisionTitle')} · ${order.orderNumber} · V${base.version}`}
      onCancel={close}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={close}>{t('cancel')}</Button>
          <Button
            disabled={busy || locked || revisionBlocked}
            loading={previewing}
            onClick={startPreview}
          >
            {t('revisionPreview')}
          </Button>
          <Button
            type="primary"
            disabled={
              busy ||
              locked ||
              revisionBlocked ||
              !preview?.previewVersion ||
              !reason.trim() ||
              previewing ||
              submitting
            }
            loading={submitting}
            onClick={() => void submit()}
          >
            {t('revisionSubmit')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={busy}>
        <Alert showIcon type="info" title={t('revisionNotice')} />
        <Alert
          showIcon
          type="warning"
          title={`${t('revisionCurrentVersion')}: V${base.version} · ${t('revisionNextVersion')}: V${base.version + 1} · ${t('postingPlanAt')}: ${revisionTime(base.autoPostAt || order.autoPostAt)}`}
          description={t('revisionReasonHint')}
        />
        {(lockedStatus || latest || uncertain) && (
          <div ref={resultRef} className="grid gap-3">
            {lockedStatus && !latest && (
              <Alert
                showIcon
                type="warning"
                title={t(
                  lockedStatus === 'LEGACY'
                    ? 'revisionLockedLegacy'
                    : 'revisionLockedPosted',
                )}
              />
            )}
            {latest && (
              <Alert
                showIcon
                type="warning"
                title={
                  latest.postingStatus === 'POSTED' ||
                  latest.postingStatus === 'LEGACY'
                    ? latest.postingStatus === 'LEGACY'
                      ? t('revisionLockedLegacy')
                      : t(
                          uncertain
                            ? 'revisionPostedAfterUncertain'
                            : 'revisionLockedPosted',
                        )
                    : t(
                        uncertain
                          ? 'revisionConflictAfterUncertain'
                          : 'revisionLatestConflict',
                        { version: latest.version },
                      )
                }
                description={latestDetails(latest)}
                action={
                  latest.postingStatus === 'POSTED' ||
                  latest.postingStatus === 'LEGACY' ? (
                    <Button size="small" disabled={busy} onClick={close}>
                      {t('close')}
                    </Button>
                  ) : (
                    <Button size="small" disabled={busy} onClick={applyLatest}>
                      {t('revisionApplyLatest')}
                    </Button>
                  )
                }
              />
            )}
            {uncertain && !latest && (
              <Alert
                showIcon
                type="warning"
                title={t(
                  recheckFailed
                    ? 'revisionRecheckFailed'
                    : sameVersion
                      ? 'revisionSubmittedUncertain'
                      : 'revisionCheckingResult',
                )}
                action={
                  <Button
                    size="small"
                    loading={rechecking}
                    disabled={rechecking || submitting}
                    onClick={() => void checkLatest()}
                  >
                    {t('revisionRecheck')}
                  </Button>
                }
              />
            )}
          </div>
        )}
        {accountUnavailable && (
          <Alert
            showIcon
            type="warning"
            title={t('revisionAccountUnavailable')}
          />
        )}
        <SettlementAccountStatus
          pending={accountsQuery.isPending}
          error={accountsQuery.error}
          hasAccounts={accounts.length > 0}
          retry={() => void accountsQuery.refetch()}
        />
        <SettlementFields
          orderCurrency={order.currency}
          values={{
            settlementAmount,
            accountId,
            settledAt,
            referenceRate,
            settlementRemark,
            files,
          }}
          onChange={changeSettlementFields}
          accounts={accounts}
          accountsPending={accountsQuery.isPending}
          disabled={submitting || locked}
        />
        <RevisionCostsEditor
          costs={base.costs ?? []}
          canReadCostItems={canReadCostItems}
          costItemOptions={costItemOptions}
          costItemsPending={costItemsQuery.isPending}
          costItemsError={costItemsQuery.error}
          onRetryCostItems={() => void costItemsQuery.refetch()}
          rows={costRows}
          disabled={submitting || locked}
          onUpdateCost={updateCost}
          onRemoveCost={removeCost}
          onAddCost={addCost}
        />
        <Field label={t('revisionReason')} required>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={2}
              maxLength={1024}
              disabled={submitting || locked}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                invalidatePreview(true);
                setError(undefined);
              }}
            />
          )}
        </Field>
        <p className={styles.muted}>{t('revisionReasonHint')}</p>
        {stalePreview && !preview && !previewing && (
          <Alert showIcon type="warning" title={t('settlementPreviewStale')} />
        )}
        {previewError && <Alert showIcon type="error" title={previewError} />}
        {preview && (
          <SalesOrderRevisionPreview
            diffRows={diffRows}
            baseCosts={base.costs ?? []}
            previewCosts={preview.costs ?? []}
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
