import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Modal, type UploadFile } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import {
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
import { orderCny, orderCny6 } from './shared';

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
  const t = useI18n();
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
    discardTitle: t('order.discardDraft', '放弃未保存的修改？'),
    discardDescription: t(
      'order.discardDraftHint',
      '关闭后将丢失当前输入，提交结果不明时请先核对结果。',
    ),
    confirm: t('order.confirm', '确认'),
    cancel: t('order.cancel', '取消'),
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
    if (!settlement.form)
      return {
        error: t(
          `order.${settlement.error}`,
          (orderZh as Record<string, string>)[settlement.error],
        ),
      };
    let manualCosts: Finance.CompletionManualCostInput[] | null = null;
    if (canReadCostItems) {
      const built: Finance.CompletionManualCostInput[] = [];
      for (const row of costRows) {
        if (!row.costItemId)
          return {
            error: t(
              'order.revisionCostInvalid',
              '请检查人工成本项、金额（大于 0，最多两位小数）与发生时间。',
            ),
          };
        const amount = parseAmountResult(row.amount, { positive: true });
        if (amount.value == null)
          return {
            error: t(
              'order.revisionCostInvalid',
              '请检查人工成本项、金额（大于 0，最多两位小数）与发生时间。',
            ),
          };
        if (!row.occurredAt.isValid()) {
          return {
            error: t(
              'order.revisionCostInvalid',
              '请检查人工成本项、金额（大于 0，最多两位小数）与发生时间。',
            ),
          };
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
      setPreviewError(
        errorMessage(
          cause,
          t('order.revisionPreviewFailed', '修订预览失败，请核对输入。'),
        ),
      );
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
        lockedStatus === 'LEGACY'
          ? t('order.revisionLockedLegacy', '历史完结记录只读，不能修订。')
          : t(
              'order.revisionLockedPosted',
              '订单已入账，财务字段已锁定，不能再修订。',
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
        lockedStatus === 'LEGACY'
          ? t('order.revisionLockedLegacy', '历史完结记录只读，不能修订。')
          : t(
              'order.revisionLockedPosted',
              '订单已入账，财务字段已锁定，不能再修订。',
            ),
      );
      return;
    }
    if (!reason.trim()) {
      setError(t('order.revisionReasonRequired', '请填写修订原因。'));
      return;
    }
    const result = buildPayload();
    if (!result.payload) {
      setError(result.error);
      return;
    }
    if (!preview?.previewVersion) {
      setError(
        t('order.completionPreviewRequired', '请先获取并核对后端预览结果。'),
      );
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
      message.success(
        t(
          'order.revisionSuccess',
          '修订已保存，原完结时间与计划入账时间保持不变。',
        ),
      );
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
      setError(
        errorMessage(
          cause,
          t('order.revisionSubmitFailed', '修订保存失败，输入已保留。'),
        ),
      );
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
    if (value == null) return t('order.rateNotApplicable', '不适用');
    const sourceKey =
      source === 'MANUAL'
        ? 'rateManual'
        : source === 'DERIVED'
          ? 'rateDerived'
          : 'rateNotApplicable';
    return `${value} · ${t(`order.${sourceKey}`, (orderZh as Record<string, string>)[sourceKey])}`;
  };
  const latestDetails = (value: Finance.SalesOrderCompletion) => (
    <div className="grid gap-3">
      <div className="grid gap-1">
        <span>
          {t('order.completionCompanyAccount', '公司入账账户')}:{' '}
          {accountLabel(value)}
        </span>
        <span>
          {t('order.settledAt', '实际结算时间')}:{' '}
          {revisionTime(value.settledAt)}
        </span>
        <span>
          {t('order.referenceRateLabel', '结算参考汇率')}:{' '}
          {currentRate(value.referenceRate, value.referenceRateSource)}
        </span>
        <span>
          {t('order.settlementRemark', '结算说明')}:{' '}
          {value.settlementRemark || '—'}
        </span>
        <div>
          {t('order.settlementVoucher', '结算凭证')}:{' '}
          <VoucherLinks
            attachments={value.attachments}
            empty={
              value.attachmentIds?.length
                ? value.attachmentIds.map(String).join(', ')
                : t('order.revisionNoVoucher', '无凭证')
            }
          />
        </div>
        {value.postingStatus === 'POSTED' && (
          <span>
            {t('order.postingStatusLabel', '入账状态')}:{' '}
            {t('order.postingPosted', '已入账')}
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
          label: t('order.settlementAmount', '实际人民币结算金额（CNY）'),
          before: orderCny(base.settlementAmount),
          after: orderCny(preview.settlementAmount),
          changed:
            orderCny(base.settlementAmount) !==
            orderCny(preview.settlementAmount),
        },
        {
          key: 'account',
          label: t('order.completionCompanyAccount', '公司入账账户'),
          before: accountLabel(base),
          after: accountLabel(preview),
          changed:
            String(base.accountId ?? '') !== String(preview.accountId ?? '') ||
            base.accountVersion !== preview.accountVersion,
        },
        {
          key: 'settledAt',
          label: t('order.settledAt', '实际结算时间'),
          before: revisionTime(base.settledAt),
          after: revisionTime(preview.settledAt),
          changed: !sameTime(base.settledAt, preview.settledAt),
        },
        {
          key: 'rate',
          label: t('order.referenceRateLabel', '结算参考汇率'),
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
          label: t('order.settlementRemark', '结算说明'),
          before: base.settlementRemark || '—',
          after: preview.settlementRemark || '—',
          changed:
            (base.settlementRemark ?? '') !== (preview.settlementRemark ?? ''),
        },
        {
          key: 'purchaseCost',
          label: t('order.purchaseCost', '采购成本（CNY）'),
          before: orderCny(base.purchaseCostAmount),
          after: orderCny(preview.purchaseCostAmount),
          changed:
            orderCny(base.purchaseCostAmount) !==
            orderCny(preview.purchaseCostAmount),
        },
        {
          key: 'otherCost',
          label: t('order.otherCost', '其他成本（CNY）'),
          before: orderCny(base.otherCostAmount),
          after: orderCny(preview.otherCostAmount),
          changed:
            orderCny(base.otherCostAmount) !==
            orderCny(preview.otherCostAmount),
        },
        {
          key: 'totalCost',
          label: t('order.totalCost', '总成本（CNY）'),
          before: orderCny(base.totalCostAmount),
          after: orderCny(preview.totalCostAmount),
          changed:
            orderCny(base.totalCostAmount) !==
            orderCny(preview.totalCostAmount),
        },
        {
          key: 'profit',
          label: t('order.preCommissionProfit', '提成前利润（CNY）'),
          before: orderCny(base.profitAmount),
          after: orderCny(preview.profitAmount),
          changed:
            orderCny(base.profitAmount) !== orderCny(preview.profitAmount),
        },
        {
          key: 'gross',
          label: t('order.grossCommission', '原始销售提成 S（CNY）'),
          before: orderCny6(base.grossCommission),
          after: orderCny6(preview.grossCommission),
          changed:
            orderCny6(base.grossCommission) !==
            orderCny6(preview.grossCommission),
        },
        {
          key: 'a1',
          label: t('order.agentCommissionShare', '代理销售分配 A1（CNY）'),
          before: orderCny6(base.agentCommissionShare),
          after: orderCny6(preview.agentCommissionShare),
          changed:
            orderCny6(base.agentCommissionShare) !==
            orderCny6(preview.agentCommissionShare),
        },
        {
          key: 'a2',
          label: t('order.agentProfitShare', '代理公司分配 A2（CNY）'),
          before: orderCny6(base.agentProfitShare),
          after: orderCny6(preview.agentProfitShare),
          changed:
            orderCny6(base.agentProfitShare) !==
            orderCny6(preview.agentProfitShare),
        },
        {
          key: 'sales',
          label: t('order.salesNetCommission', '销售净提成（CNY）'),
          before: orderCny(base.salespersonAmount),
          after: orderCny(preview.salespersonAmount),
          changed:
            orderCny(base.salespersonAmount) !==
            orderCny(preview.salespersonAmount),
        },
        {
          key: 'agent',
          label: t('order.agentCommission', '代理佣金（CNY）'),
          before: orderCny(base.agentAmount),
          after: orderCny(preview.agentAmount),
          changed: orderCny(base.agentAmount) !== orderCny(preview.agentAmount),
        },
        {
          key: 'final',
          label: t('order.finalProfit', '公司最终利润（CNY）'),
          before: orderCny(base.finalProfitAmount),
          after: orderCny(preview.finalProfitAmount),
          changed:
            orderCny(base.finalProfitAmount) !==
            orderCny(preview.finalProfitAmount),
        },
        {
          key: 'voucher',
          label: t('order.revisionVoucher', '结算凭证变化'),
          before: (
            <VoucherLinks
              attachments={base.attachments}
              empty={
                base.attachmentIds?.length
                  ? base.attachmentIds.map(String).join(', ')
                  : t('order.revisionNoVoucher', '无凭证')
              }
            />
          ),
          after: (
            <VoucherLinks
              attachments={preview.attachments}
              empty={
                preview.attachmentIds?.length
                  ? preview.attachmentIds.map(String).join(', ')
                  : t('order.revisionNoVoucher', '无凭证')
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
      title={`${t('order.revisionTitle', '入账前财务修订')} · ${order.orderNumber} · V${base.version}`}
      onCancel={close}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={close}>{t('order.cancel', '取消')}</Button>
          <Button
            disabled={busy || locked || revisionBlocked}
            loading={previewing}
            onClick={startPreview}
          >
            {t('order.revisionPreview', '预览修订结果')}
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
            {t('order.revisionSubmit', '保存修订')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={busy}>
        <Alert
          showIcon
          type="info"
          title={t(
            'order.revisionNotice',
            '修订仅更新待入账财务资料，不改变余额或正式计提，也不会重置计划自动入账时间。',
          )}
        />
        <Alert
          showIcon
          type="warning"
          title={`${t('order.revisionCurrentVersion', '当前版本')}: V${base.version} · ${t('order.revisionNextVersion', '修订后版本')}: V${base.version + 1} · ${t('order.postingPlanAt', '计划自动入账时间')}: ${revisionTime(base.autoPostAt || order.autoPostAt)}`}
          description={t(
            'order.revisionReasonHint',
            '修订将保留前后值、操作人与版本；原完结时间及计划自动入账时间不重置。',
          )}
        />
        {(lockedStatus || latest || uncertain) && (
          <div ref={resultRef} className="grid gap-3">
            {lockedStatus && !latest && (
              <Alert
                showIcon
                type="warning"
                title={
                  lockedStatus === 'LEGACY'
                    ? t(
                        'order.revisionLockedLegacy',
                        '历史完结记录只读，不能修订。',
                      )
                    : t(
                        'order.revisionLockedPosted',
                        '订单已入账，财务字段已锁定，不能再修订。',
                      )
                }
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
                      ? t(
                          'order.revisionLockedLegacy',
                          '历史完结记录只读，不能修订。',
                        )
                      : uncertain
                        ? t(
                            'order.revisionPostedAfterUncertain',
                            '订单已入账，财务数据已锁定；入账成功不代表本次修订已保存。请核对以下实际入账结果。',
                          )
                        : t(
                            'order.revisionLockedPosted',
                            '订单已入账，财务字段已锁定，不能再修订。',
                          )
                    : uncertain
                      ? t(
                          'order.revisionConflictAfterUncertain',
                          '本次提交结果尚未确认。财务数据已被更新（最新版本 V{version}），输入已保留；请核对最新已保存数据后手动加载最新版本并重新预览。',
                          { version: latest.version },
                        )
                      : t(
                          'order.revisionLatestConflict',
                          '完结资料已更新（当前版本 V{version}），输入已保留；请核对最新资料后重新预览。',
                          { version: latest.version },
                        )
                }
                description={latestDetails(latest)}
                action={
                  latest.postingStatus === 'POSTED' ||
                  latest.postingStatus === 'LEGACY' ? (
                    <Button size="small" disabled={busy} onClick={close}>
                      {t('order.close', '关闭')}
                    </Button>
                  ) : (
                    <Button size="small" disabled={busy} onClick={applyLatest}>
                      {t('order.revisionApplyLatest', '应用最新版本并保留输入')}
                    </Button>
                  )
                }
              />
            )}
            {uncertain && !latest && (
              <Alert
                showIcon
                type="warning"
                title={
                  recheckFailed
                    ? t(
                        'order.revisionRecheckFailed',
                        '当前无法确认提交结果。输入已保留，请重新查询最新结果后再操作，系统不会自动重复提交。',
                      )
                    : sameVersion
                      ? t(
                          'order.revisionSubmittedUncertain',
                          '提交结果尚未确认：最新记录仍为待入账且版本未变化，输入已保留；请重新查询核对后再操作，系统不会自动重复提交。',
                        )
                      : t(
                          'order.revisionCheckingResult',
                          '提交结果尚未确认，正在重新查询最新完结记录…',
                        )
                }
                action={
                  <Button
                    size="small"
                    loading={rechecking}
                    disabled={rechecking || submitting}
                    onClick={() => void checkLatest()}
                  >
                    {t('order.revisionRecheck', '重新查询最新结果')}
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
            title={t(
              'order.revisionAccountUnavailable',
              '原公司入账账户当前不可用，请重新选择启用且已启账的账户。',
            )}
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
          orderTotalAmount={order.totalAmount}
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
        <Field label={t('order.revisionReason', '修订原因')} required>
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
        <p className={styles.muted}>
          {t(
            'order.revisionReasonHint',
            '修订将保留前后值、操作人与版本；原完结时间及计划自动入账时间不重置。',
          )}
        </p>
        {stalePreview && !preview && !previewing && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.settlementPreviewStale',
              '输入已变化，原预览已失效，请重新预览。',
            )}
          />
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
