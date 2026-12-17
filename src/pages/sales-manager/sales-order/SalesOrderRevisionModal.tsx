import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import {
  cny,
  cny6,
  isUncertainError,
  parseAmountResult,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { listCompanyAccountOptions } from '@/services/finance/companyAccount';
import { listCostItemOptions } from '@/services/finance/costItem';
import {
  getCompletion,
  previewCompletionRevision,
  reviseCompletion,
} from '@/services/finance/salesOrderFinance';
import { ORDER_SETTLEMENT_VOUCHER_MODEL } from '@/services/system/attachment';
import { useStyles } from '../shared/style';
import { errorMessage, Field } from '../shared/ui';
import {
  CompletionBreakdown,
  CompletionCostsTable,
  CompletionDiff,
  type DiffRow,
  errorCode,
  revisionTime,
  VoucherLinks,
} from './completionShared';
import { useOrderText } from './shared';

type ManualCostRow = {
  key: string;
  id?: string;
  costItemId?: string;
  amount: string;
  occurredAt: Dayjs;
  remark: string;
};

function validRate(value: string) {
  const text = value.trim();
  if (!text) return true;
  const number = Number(text);
  return (
    /^\d+(?:\.\d{1,6})?$/.test(text) &&
    Number.isFinite(number) &&
    number > 0 &&
    number < 100000000000000
  );
}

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
  const { message, modal } = App.useApp();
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
  const [costRows, setCostRows] = useState<ManualCostRow[]>(() =>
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

  const accountsQuery = useQuery({
    queryKey: ['company-account-options', 'RECEIPT'],
    queryFn: () => listCompanyAccountOptions('RECEIPT'),
    retry: false,
  });
  const costItemsQuery = useQuery({
    queryKey: ['cost-item-options'],
    queryFn: listCostItemOptions,
    enabled: canReadCostItems,
    retry: false,
  });
  const accounts = accountsQuery.data ?? [];
  const selectedAccount = accounts.find(
    (account) => String(account.id) === String(accountId),
  );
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
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);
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
    const parsed = parseAmountResult(settlementAmount, { allowZero: true });
    if (parsed.value == null) {
      if (!settlementAmount.trim()) return { error: t('settlementRequired') };
      return {
        error: t(
          parsed.reason === 'precision'
            ? 'amountPrecisionUnsafe'
            : parsed.reason === 'range'
              ? 'amountRangeInvalid'
              : 'settlementInvalid',
        ),
      };
    }
    if (!accountId || !selectedAccount) {
      return { error: t('postingAccountRequired') };
    }
    if (!settledAt.isValid()) return { error: t('settledAtRequired') };
    if (settledAt.isAfter(dayjs())) return { error: t('settledAtFuture') };
    if (
      selectedAccount.cutoffAt &&
      !settledAt.isAfter(dayjs(selectedAccount.cutoffAt))
    ) {
      return { error: t('settledAtBeforeOpening') };
    }
    if (!validRate(referenceRate)) return { error: t('rateInvalid') };
    if (files.some((file) => file.status !== 'done' || !file.response?.id)) {
      return { error: t('uploadInProgressOrFailed') };
    }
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
    const rateText = referenceRate.trim();
    return {
      payload: {
        orderId: order.id,
        version: Number(base.version),
        settlementAmount: parsed.value,
        accountId: selectedAccount.id,
        accountVersion: Number(selectedAccount.version),
        settledAt: settledAt.toISOString(),
        referenceRate: rateText ? Number(rateText) : null,
        settlementRemark: settlementRemark.trim() || null,
        attachmentIds: uploadedIds(files),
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

  const close = () => {
    if (busy) return;
    const leave = () => {
      allowNavigation();
      onCancel();
    };
    if (dirty)
      modal.confirm({
        title: t('discardDraft'),
        content: t('discardDraftHint'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: leave,
      });
    else leave();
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
    patch: Partial<Omit<ManualCostRow, 'key'>>,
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
        {!accountsQuery.isPending &&
          !accountsQuery.error &&
          !accounts.length && (
            <Alert
              showIcon
              type="warning"
              title={t('postingNoAccountOptions')}
            />
          )}
        {accountsQuery.error && (
          <Alert
            showIcon
            type="error"
            title={t('postingNoAccountPermission')}
            description={errorMessage(accountsQuery.error, t('actionFailed'))}
            action={
              <Button size="small" onClick={() => void accountsQuery.refetch()}>
                {t('reloadLatest')}
              </Button>
            }
          />
        )}
        <div className={styles.fields}>
          <Field label={t('settlementAmount')} required>
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                prefix="¥"
                disabled={submitting || locked}
                value={settlementAmount}
                onChange={(event) => {
                  setSettlementAmount(event.target.value);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('completionCompanyAccount')} required>
            {(id) => (
              <Select
                id={id}
                value={accountId || undefined}
                loading={accountsQuery.isPending}
                disabled={submitting || locked}
                placeholder={t('postingAccount')}
                options={accounts.map((account) => ({
                  value: account.id,
                  label: `${account.title} · ${account.accountNo}`,
                }))}
                onChange={(value) => {
                  setAccountId(value);
                  setAccountUnavailable(false);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('settledAt')} required>
            {(id) => (
              <DatePicker
                id={id}
                showTime
                allowClear={false}
                className="w-full"
                disabled={submitting || locked}
                value={settledAt}
                onChange={(value) => {
                  if (!value) return;
                  setSettledAt(value);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('referenceRate', { currency: order.currency })}>
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                disabled={submitting || locked}
                value={referenceRate}
                placeholder={t('ratePlaceholder')}
                onChange={(event) => {
                  setReferenceRate(event.target.value);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <div className="col-span-2">
            <Field label={t('settlementRemark')}>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={3}
                  maxLength={1024}
                  disabled={submitting || locked}
                  value={settlementRemark}
                  onChange={(event) => {
                    setSettlementRemark(event.target.value);
                    invalidatePreview(true);
                    setError(undefined);
                  }}
                />
              )}
            </Field>
          </div>
          <div className="col-span-2">
            <Field label={t('settlementVoucher')}>
              {() => (
                <VoucherUpload
                  files={files}
                  model={ORDER_SETTLEMENT_VOUCHER_MODEL}
                  disabled={submitting || locked}
                  onChange={(next) => {
                    setFiles(next);
                    invalidatePreview(true);
                    setError(undefined);
                  }}
                />
              )}
            </Field>
            <p className={`${styles.muted} !mt-1`}>
              {t('settlementVoucherHint')}
            </p>
          </div>
        </div>
        <section className="grid gap-3">
          <h3 className="font-semibold">{t('revisionCostsTitle')}</h3>
          <Alert showIcon type="info" title={t('revisionPurchaseCost')} />
          {(base.costs ?? []).filter((cost) => cost.source === 'PURCHASE')
            .length > 0 && (
            <CompletionCostsTable
              costs={(base.costs ?? []).filter(
                (cost) => cost.source === 'PURCHASE',
              )}
            />
          )}
          {!canReadCostItems ? (
            <>
              <Alert
                showIcon
                type="warning"
                title={t('revisionNoManualCostsPermission')}
              />
              {(base.costs ?? []).filter((cost) => cost.source === 'MANUAL')
                .length > 0 && (
                <CompletionCostsTable
                  costs={(base.costs ?? []).filter(
                    (cost) => cost.source === 'MANUAL',
                  )}
                />
              )}
            </>
          ) : (
            <div className="grid gap-3">
              {costItemOptions.length === 0 && !costItemsQuery.isPending && (
                <Alert showIcon type="warning" title={t('noCostItems')} />
              )}
              {costItemsQuery.error && (
                <Alert
                  showIcon
                  type="error"
                  title={errorMessage(costItemsQuery.error, t('actionFailed'))}
                  action={
                    <Button
                      size="small"
                      onClick={() => void costItemsQuery.refetch()}
                    >
                      {t('reloadLatest')}
                    </Button>
                  }
                />
              )}
              {costRows.map((row, index) => (
                <div
                  key={row.key}
                  className="grid gap-3 rounded-lg border border-solid border-current/10 p-3 sm:grid-cols-2"
                >
                  <Field label={`${index + 1}. ${t('costItem')}`} required>
                    {(id) => (
                      <Select
                        id={id}
                        value={row.costItemId}
                        disabled={submitting || locked}
                        placeholder={t('selectCostItem')}
                        options={costItemOptions}
                        onChange={(value) =>
                          updateCost(row.key, { costItemId: value })
                        }
                      />
                    )}
                  </Field>
                  <Field label={t('costAmountCny')} required>
                    {(id) => (
                      <Input
                        id={id}
                        inputMode="decimal"
                        prefix="¥"
                        disabled={submitting || locked}
                        value={row.amount}
                        onChange={(event) =>
                          updateCost(row.key, { amount: event.target.value })
                        }
                      />
                    )}
                  </Field>
                  <Field label={t('occurredAt')}>
                    {(id) => (
                      <DatePicker
                        id={id}
                        showTime
                        className="w-full"
                        disabled={submitting || locked}
                        value={row.occurredAt}
                        onChange={(value) =>
                          value && updateCost(row.key, { occurredAt: value })
                        }
                      />
                    )}
                  </Field>
                  <Field label={t('costRemark')}>
                    {(id) => (
                      <div className="flex gap-2">
                        <Input
                          id={id}
                          maxLength={1024}
                          disabled={submitting || locked}
                          value={row.remark}
                          onChange={(event) =>
                            updateCost(row.key, {
                              remark: event.target.value,
                            })
                          }
                        />
                        <Button
                          danger
                          type="link"
                          disabled={submitting || locked}
                          onClick={() => removeCost(row.key)}
                        >
                          {t('revisionRemoveCost')}
                        </Button>
                      </div>
                    )}
                  </Field>
                </div>
              ))}
              <div>
                <Button disabled={submitting || locked} onClick={addCost}>
                  {t('revisionAddCost')}
                </Button>
              </div>
            </div>
          )}
        </section>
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
          <section className="grid gap-3">
            <h3 className="font-semibold">{t('revisionPreviewTitle')}</h3>
            <CompletionDiff rows={diffRows} />
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="min-w-0">
                <h4 className="mb-2 font-semibold">
                  {t('revisionCostsBefore')}
                </h4>
                <CompletionCostsTable costs={base.costs ?? []} />
              </div>
              <div className="min-w-0">
                <h4 className="mb-2 font-semibold">
                  {t('revisionCostsAfter')}
                </h4>
                <CompletionCostsTable costs={preview.costs ?? []} />
              </div>
            </div>
          </section>
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
