import { useMutation, useQuery } from '@tanstack/react-query';
import { history } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Radio,
  Select,
  Tag,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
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
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { OrderStatusTag } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  currencySymbol,
  errorMessage,
  Field,
  money,
  Panel,
} from '@/pages/sales-manager/shared/ui';
import { getOrder } from '@/services/sales/salesOrder';
import {
  createProblem,
  listProblemOrderOptions,
  updateProblem,
} from '@/services/sales/salesOrderProblem';
import { ORDER_PROBLEM_ATTACHMENT_MODEL } from '@/services/system/attachment';
import LossItemsEditor, { nextLossItemKey } from './LossItemsEditor';
import { computeCompensableLimit, useOrderLossSources } from './lossSources';
import ProblemOrderPickerModal from './ProblemOrderPickerModal';
import {
  isReloadableProblemError,
  type LossItemDraft,
  PROBLEM_TYPES,
  problemDetailPath,
  problemPath,
  problemTypeKey,
  summarizeLossItems,
  useProblemText,
  validateFinancialDraft,
} from './shared';

type OrderContext = {
  id: Sales.Id;
  orderNumber: string;
  customerName?: string | null;
  salespersonName?: string | null;
  agentName?: string | null;
  currency: Sales.Currency;
  status?: Sales.OrderStatus | null;
  receivableAmount?: number | null;
  orderPosted?: boolean | null;
  postingStatus?: Finance.PostingStatus | null;
  finalProfitAmount?: number | null;
  effectiveNewLossAmount?: number | null;
  adjustedOperatingResult?: number | null;
  salesCommissionAvailable?: number | null;
  salesCommissionDeductible?: boolean | null;
};

function orderContextFromProblem(problem: Sales.Problem): OrderContext {
  return {
    id: String(problem.orderId),
    orderNumber: problem.orderNumber || String(problem.orderId),
    customerName: problem.customerName,
    salespersonName: problem.salespersonName,
    agentName: problem.agentName,
    currency: problem.orderCurrency ?? 'CNY',
    status: problem.orderStatus,
    receivableAmount:
      problem.orderReceivableAmount ?? problem.orderTotalAmount ?? null,
    orderPosted: problem.orderPosted,
    finalProfitAmount: problem.orderOriginalFinalProfit,
    effectiveNewLossAmount: problem.orderTotalEffectiveNewLoss,
    adjustedOperatingResult: problem.orderAdjustedOperatingResult,
    salesCommissionAvailable: problem.salesCommissionAvailable,
    salesCommissionDeductible: problem.salesCommissionDeductible,
  };
}

function orderContextFromOption(opt: Sales.ProblemOrderOption): OrderContext {
  return {
    id: String(opt.id),
    orderNumber: opt.orderNumber,
    customerName: opt.customerName,
    salespersonName: opt.salespersonName,
    agentName: opt.agentName,
    currency: opt.currency,
    status: opt.status,
    receivableAmount: opt.receivableAmount ?? opt.totalAmount,
    orderPosted: opt.postingStatus === 'POSTED',
    postingStatus: opt.postingStatus,
    finalProfitAmount: opt.finalProfitAmount,
    effectiveNewLossAmount: opt.effectiveNewLossAmount,
    adjustedOperatingResult: opt.adjustedOperatingResult,
    salesCommissionAvailable: opt.salesCommissionAvailable,
    salesCommissionDeductible: opt.salesCommissionDeductible,
  };
}

export default function ProblemForm({
  problem,
  initialOrderId,
  onReload,
}: {
  problem?: Sales.Problem;
  initialOrderId?: Sales.Id;
  onReload?: () => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const isEdit = Boolean(problem);
  const everConfirmed = Boolean(
    problem &&
      (problem.orderLocked || problem.financeConfirmStatus !== 'UNCONFIRMED'),
  );
  const initialRev = problem?.draftRevision ?? problem?.confirmedRevision;

  const [orderCtx, setOrderCtx] = useState<OrderContext | undefined>(() =>
    problem ? orderContextFromProblem(problem) : undefined,
  );
  const [pickingOrder, setPickingOrder] = useState(false);
  const [orderChangedNotice, setOrderChangedNotice] = useState(false);

  const [title, setTitle] = useState(problem?.title ?? '');
  const [problemType, setProblemType] = useState<Sales.ProblemType | undefined>(
    problem?.problemType ?? undefined,
  );
  const [discoveredDate, setDiscoveredDate] = useState<Dayjs | null>(() =>
    problem?.discoveredDate ? dayjs(problem.discoveredDate) : dayjs(),
  );
  const [description, setDescription] = useState(problem?.description ?? '');
  const [cause, setCause] = useState(problem?.cause ?? '');
  const [resolution, setResolution] = useState(problem?.resolution ?? '');
  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(problem?.attachments),
  );
  const [originalLossRaw, setOriginalLossRaw] = useState(
    problem?.originalLossAmount != null
      ? String(problem.originalLossAmount)
      : '',
  );

  // 未确认前的草稿财务字段
  const [lossAmountRaw, setLossAmountRaw] = useState(
    initialRev?.lossAmount != null ? String(initialRev.lossAmount) : '',
  );
  const [lossRemark, setLossRemark] = useState(initialRev?.lossRemark ?? '');
  const [lossItems, setLossItems] = useState<LossItemDraft[]>(() =>
    (initialRev?.lossItems ?? []).map((item) => ({
      key: nextLossItemKey(),
      id: item.id,
      description: item.description ?? '',
      amount: item.amount != null ? String(item.amount) : '',
      sourceType: item.sourceType ?? undefined,
      sourceId: item.sourceId != null ? String(item.sourceId) : undefined,
    })),
  );
  const [needCompensation, setNeedCompensation] = useState(
    (initialRev?.compensationAmount ?? 0) > 0,
  );
  const [compensationAmountRaw, setCompensationAmountRaw] = useState(
    (initialRev?.compensationAmount ?? 0) > 0
      ? String(initialRev?.compensationAmount)
      : '',
  );
  const [compensationRemark, setCompensationRemark] = useState(
    initialRev?.compensationRemark ?? '',
  );
  const [needDeduction, setNeedDeduction] = useState(
    (initialRev?.deductionAmount ?? 0) > 0,
  );
  const [deductionAmountRaw, setDeductionAmountRaw] = useState(
    (initialRev?.deductionAmount ?? 0) > 0
      ? String(initialRev?.deductionAmount)
      : '',
  );
  const [deductionReason, setDeductionReason] = useState(
    initialRev?.deductionReason ?? '',
  );
  const [deductionBasis, setDeductionBasis] = useState(
    initialRev?.deductionBasis ?? '',
  );

  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const [reloadableError, setReloadableError] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const lossSources = useOrderLossSources({
    orderId: orderCtx?.id,
    currentProblemId: problem?.id,
    confirmedRevision: problem?.confirmedRevision,
    disabled: everConfirmed,
  });

  // 从原订单详情带入 initialOrderId 时自动预选订单
  const prefillOrderQuery = useQuery({
    queryKey: ['problem-prefill-order', initialOrderId],
    queryFn: async () => {
      const detail = await getOrder(initialOrderId as Sales.Id);
      const opts = await listProblemOrderOptions({
        keyword: detail.orderNumber,
        pageNum: 1,
        pageSize: 15,
      });
      const matched = opts.records.find(
        (item) => String(item.id) === String(initialOrderId),
      );
      if (matched) return orderContextFromOption(matched);
      return {
        id: String(detail.id),
        orderNumber: detail.orderNumber,
        customerName: detail.customerName,
        salespersonName: detail.salespersonName,
        agentName: detail.agentName,
        currency: detail.currency,
        status: detail.status,
        receivableAmount: detail.receivableAmount ?? detail.totalAmount,
        orderPosted: detail.postingStatus === 'POSTED',
        postingStatus: detail.postingStatus,
        finalProfitAmount: detail.finalProfitAmount,
        effectiveNewLossAmount: detail.effectiveProblemNewLossAmount,
        adjustedOperatingResult: detail.adjustedOperatingResult,
      } satisfies OrderContext;
    },
    enabled: !isEdit && Boolean(initialOrderId) && !orderCtx,
    retry: false,
  });

  useEffect(() => {
    if (!orderCtx && prefillOrderQuery.data) {
      setOrderCtx(prefillOrderQuery.data);
    }
  }, [orderCtx, prefillOrderQuery.data]);

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemSaveInput) =>
      isEdit ? updateProblem(payload) : createProblem(payload),
    onSuccess: (saved, variables) => {
      message.success(
        t(
          isEdit
            ? 'msgUpdated'
            : variables.submit
              ? 'msgCreated'
              : 'msgDraftSaved',
        ),
      );
      allowNavigation();
      refreshFinance(['problem', 'ledger']);
      history.push(problemDetailPath(saved.id));
    },
    onError: (causeErr) => {
      if (isVersionConflict(causeErr)) {
        setReloadableError(true);
        setError(t('valVersionConflict'));
      } else {
        setReloadableError(isReloadableProblemError(causeErr));
        setError(errorMessage(causeErr, t('actionFailed')));
      }
    },
  });

  const allowNavigation = useUnsavedChanges(
    dirty,
    undefined,
    mutation.isPending,
  );

  const summary = useMemo(() => summarizeLossItems(lossItems), [lossItems]);
  const compLimit = useMemo(
    () => computeCompensableLimit(lossItems, lossSources.analysis),
    [lossItems, lossSources.analysis],
  );
  const compSourcesVerified =
    compLimit.unverifiedTypes.length === 0 &&
    compLimit.unknownSources.length === 0;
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

  const handleSelectOrder = (opt: Sales.ProblemOrderOption) => {
    const nextCtx = orderContextFromOption(opt);
    const changed = Boolean(
      orderCtx && String(orderCtx.id) !== String(nextCtx.id),
    );
    setOrderCtx(nextCtx);
    setPickingOrder(false);
    setDirty(true);
    if (changed) {
      // 更换原订单时清理依赖原订单的已计损引用和例外扣成，避免跨单引用。
      setLossItems((prev) =>
        prev.map((row) =>
          row.sourceType
            ? { ...row, sourceType: undefined, sourceId: undefined }
            : row,
        ),
      );
      if (needDeduction && !nextCtx.salesCommissionDeductible) {
        setNeedDeduction(false);
        setDeductionAmountRaw('');
      }
      setOrderChangedNotice(true);
    }
  };

  const handleSave = (submit: boolean) => {
    setError(undefined);
    setReloadableError(false);
    if (!orderCtx) {
      setError(t('valOrderRequired'));
      return;
    }
    if (!title.trim()) {
      setError(t('valTitleRequired'));
      return;
    }
    if (!discoveredDate?.isValid()) {
      setError(t('valDiscoveredDateRequired'));
      return;
    }
    if (discoveredDate.isAfter(dayjs(), 'day')) {
      setError(t('valDiscoveredDateFuture'));
      return;
    }
    if (!description.trim()) {
      setError(t('valDescriptionRequired'));
      return;
    }
    if (!cause.trim()) {
      setError(t('valCauseRequired'));
      return;
    }

    let originalLossAmount: number | null = null;
    if (originalLossRaw.trim() !== '') {
      const parsedOrig = parseAmountResult(originalLossRaw, {
        allowZero: true,
      });
      if (parsedOrig.value == null) {
        setError(t('valOriginalLossInvalid'));
        return;
      }
      originalLossAmount = parsedOrig.value;
    }

    // 已经财务确认的问题单通过 /update 仅修改基础信息，不提交财务字段（需走 /revision/change）。
    let financialPatch: Sales.ProblemDraftFinancialInput = {};
    if (!everConfirmed) {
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
          requireLossAmount: false,
          salesCommissionDeductible: orderCtx.salesCommissionDeductible,
          salesCommissionAvailable: orderCtx.salesCommissionAvailable,
          lossSourceAnalysis: lossSources.analysis,
          requireVerifiedSources: true,
        },
      );
      if (!checked.ok) {
        setError(t(checked.errorKey, checked.errorValues));
        return;
      }
      if (!checked.empty && checked.payload) {
        financialPatch = checked.payload;
      }
    }

    const corePayload: Omit<Sales.ProblemSaveInput, 'requestId'> = {
      ...(isEdit && problem
        ? { id: problem.id, version: problem.version }
        : { submit }),
      ...(everConfirmed ? {} : { orderId: orderCtx.id }),
      title: title.trim(),
      problemType: problemType ?? null,
      discoveredDate: discoveredDate.format('YYYY-MM-DD'),
      description: description.trim(),
      cause: cause.trim(),
      resolution: resolution.trim() || null,
      originalLossAmount,
      attachmentIds: uploadedIds(files),
      ...financialPatch,
    };

    const sub = nextSubmissionSafely(submissionRef.current, corePayload);
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...corePayload, requestId: sub.requestId });
  };

  const currency = orderCtx?.currency ?? 'CNY';

  return (
    <WorkspacePage
      title={
        isEdit
          ? `${t('editTitle')} · ${problem?.problemNumber}`
          : t('createTitle')
      }
      subtitle={t('subtitle')}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              history.push(
                isEdit && problem ? problemDetailPath(problem.id) : problemPath,
              )
            }
          >
            {t('backToList')}
          </Button>
          {everConfirmed && problem && (
            <Button onClick={() => history.push(problemDetailPath(problem.id))}>
              {t('goFinancialChange')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        {everConfirmed && (
          <Alert
            showIcon
            type="info"
            title={t('confirmedFormReadonlyNotice')}
          />
        )}

        {/* 第一部分：关联原订单 */}
        <Panel
          title={t('sectionOrder')}
          action={
            !everConfirmed ? (
              <Button
                type={orderCtx ? 'default' : 'primary'}
                onClick={() => setPickingOrder(true)}
              >
                {t(orderCtx ? 'pickerChangeOrderBtn' : 'pickerSelectOrderBtn')}
              </Button>
            ) : (
              <Tag color="blue">{t('pickerLockedHint')}</Tag>
            )
          }
        >
          <div className="mt-3 grid gap-3">
            {orderChangedNotice && (
              <Alert
                showIcon
                type="warning"
                title={t('pickerOrderChangedNotice')}
              />
            )}
            {orderCtx ? (
              <dl className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className={styles.muted}>{t('fieldOrder')}</dt>
                  <dd className="m-0 flex items-center gap-2 font-mono font-semibold">
                    {orderCtx.orderNumber}
                    {orderCtx.status && (
                      <OrderStatusTag status={orderCtx.status} />
                    )}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('fieldCustomer')}</dt>
                  <dd className="m-0 font-medium">
                    {orderCtx.customerName || '—'}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('fieldSalesperson')}</dt>
                  <dd className="m-0 font-medium">
                    {orderCtx.salespersonName || '—'}
                    {orderCtx.agentName ? ` · ${orderCtx.agentName}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('fieldOrderAmount')}</dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {money(orderCtx.receivableAmount, orderCtx.currency)} (
                    {orderCtx.currency})
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('fieldOrderOriginalProfit')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {orderCtx.orderPosted && orderCtx.finalProfitAmount != null
                      ? cny(orderCtx.finalProfitAmount)
                      : t('pendingPostingCalc')}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('fieldOrderCumulativeNewLoss')}
                  </dt>
                  <dd className="m-0 tabular-nums">
                    {cny(orderCtx.effectiveNewLossAmount ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('fieldOrderAdjustedResult')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {orderCtx.orderPosted &&
                    orderCtx.adjustedOperatingResult != null
                      ? cny(orderCtx.adjustedOperatingResult)
                      : t('pendingPostingCalc')}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('fieldCommissionDeductible')}
                  </dt>
                  <dd className="m-0 tabular-nums">
                    {orderCtx.salesCommissionDeductible
                      ? cny(orderCtx.salesCommissionAvailable)
                      : t('fieldDeductionUnavailable')}
                  </dd>
                </div>
              </dl>
            ) : (
              <Alert showIcon type="warning" title={t('valOrderRequired')} />
            )}
          </div>
        </Panel>

        {/* 第二部分：问题信息 */}
        <Panel title={t('sectionProblemInfo')}>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label={t('fieldTitle')} required>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={256}
                    placeholder={t('fieldTitlePlaceholder')}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </div>
            <Field label={t('fieldProblemType')}>
              {(id) => (
                <Select
                  id={id}
                  className="w-full"
                  allowClear
                  placeholder={t('fieldProblemTypePlaceholder')}
                  value={problemType}
                  options={PROBLEM_TYPES.map((pt) => ({
                    value: pt,
                    label: t(problemTypeKey(pt)),
                  }))}
                  onChange={(v) => {
                    setProblemType(v);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('fieldDiscoveredDate')} required>
              {(id) => (
                <DatePicker
                  id={id}
                  className="w-full"
                  format="YYYY-MM-DD"
                  value={discoveredDate}
                  disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                  onChange={(v) => {
                    setDiscoveredDate(v);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <div className="sm:col-span-2">
              <Field label={t('fieldDescription')} required>
                {(id) => (
                  <Input.TextArea
                    id={id}
                    rows={3}
                    maxLength={4096}
                    placeholder={t('fieldDescriptionPlaceholder')}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label={t('fieldCause')} required>
                {(id) => (
                  <div className="grid gap-1.5">
                    <Input.TextArea
                      id={id}
                      rows={2}
                      maxLength={4096}
                      placeholder={t('fieldCausePlaceholder')}
                      value={cause}
                      onChange={(e) => {
                        setCause(e.target.value);
                        setDirty(true);
                      }}
                    />
                    <div>
                      <Button
                        size="small"
                        type="link"
                        className="!h-auto !p-0 text-xs"
                        onClick={() => {
                          setCause(t('causePendingValue'));
                          setDirty(true);
                        }}
                      >
                        {t('fillCausePending')}
                      </Button>
                    </div>
                  </div>
                )}
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label={t('fieldResolution')}>
                {(id) => (
                  <Input.TextArea
                    id={id}
                    rows={3}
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
            </div>
            <div className="sm:col-span-2">
              <Field label={t('fieldAttachments')}>
                {() => (
                  <div className="grid gap-1">
                    <VoucherUpload
                      model={ORDER_PROBLEM_ATTACHMENT_MODEL}
                      files={files}
                      onChange={(next) => {
                        setFiles(next);
                        setDirty(true);
                      }}
                    />
                    <span className={styles.muted}>
                      {t('fieldAttachmentsHint')}
                    </span>
                  </div>
                )}
              </Field>
            </div>
          </div>
        </Panel>

        {/* 第三部分：销售币种损失 */}
        <Panel title={t('sectionOriginalLoss')}>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label={`${t('fieldOriginalLossAmount')} (${currency})`}>
              {(id) => (
                <Input
                  id={id}
                  prefix={currencySymbol(currency)}
                  inputMode="decimal"
                  placeholder={t('fieldOriginalLossPlaceholder')}
                  value={originalLossRaw}
                  onChange={(e) => {
                    setOriginalLossRaw(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <div className="flex items-end">
              <Alert showIcon type="info" title={t('fieldOriginalLossHint')} />
            </div>
          </div>
        </Panel>

        {/* 第四部分：人民币损失 */}
        <Panel title={t('sectionCnyLoss')}>
          <div className="mt-3 grid gap-3">
            {everConfirmed ? (
              <dl className="grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className={styles.muted}>{t('fieldLossAmount')}</dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {cny(problem?.confirmedLossAmount)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('statNewLoss')}</dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {cny(problem?.confirmedNewLossAmount)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('fieldLossRemark')}</dt>
                  <dd className="m-0">
                    {problem?.confirmedRevision?.lossRemark || '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('fieldLossAmount')}>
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
                          if (val.trim() === '0' || val.trim() === '0.00') {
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
                  orderId={orderCtx?.id}
                  currentProblemId={problem?.id}
                  confirmedRevision={problem?.confirmedRevision}
                  lossAmountRaw={lossAmountRaw}
                  items={lossItems}
                  analysis={lossSources.analysis}
                  onReloadSources={() => void lossSources.refetchAll()}
                  onChange={(next) => {
                    setLossItems(next);
                    setDirty(true);
                  }}
                />
              </>
            )}
          </div>
        </Panel>

        {/* 第五部分：赔付决定 */}
        <Panel title={t('sectionCompensation')}>
          <div className="mt-3 grid gap-3">
            {everConfirmed ? (
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className={styles.muted}>
                    {t('fieldCompensationAmount')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {cny(problem?.confirmedCompensationAmount ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>
                    {t('fieldCompensationRemark')}
                  </dt>
                  <dd className="m-0">
                    {problem?.confirmedRevision?.compensationRemark || '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <>
                {lossCents != null && lossCents > 0n && (
                  <div className="flex flex-wrap items-center gap-4 rounded bg-[var(--ant-color-fill-quaternary)] px-3 py-2 text-xs tabular-nums">
                    <span>
                      {t('fieldLossAmount')}：
                      <strong>{cny(centsText(lossCents))}</strong>
                    </span>
                    <span>
                      {t('lossSummaryNewLoss')}：
                      <strong>{cny(centsText(compLimit.newLossCents))}</strong>
                    </span>
                    <span>
                      {t('lossSummaryReferenced')}：
                      <strong>
                        {cny(centsText(compLimit.referencedCents))}
                      </strong>
                    </span>
                    <span>
                      {t('lossSummaryMaxCompensable')}：
                      <strong
                        className={
                          compSourcesVerified &&
                          compLimit.effectiveMaxCompensableCents === 0n
                            ? 'text-[var(--ant-color-warning-text-active)]'
                            : 'text-[var(--ant-color-primary-text)]'
                        }
                      >
                        {compSourcesVerified
                          ? cny(
                              centsText(compLimit.effectiveMaxCompensableCents),
                            )
                          : t('lossSummaryCompensableUnverified')}
                      </strong>
                    </span>
                  </div>
                )}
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
              </>
            )}
            <Alert showIcon type="info" title={t('compensationNotice')} />
          </div>
        </Panel>

        {/* 第六部分：公司承担及例外扣成 */}
        <Panel title={t('sectionDeduction')}>
          <div className="mt-3 grid gap-3">
            {everConfirmed ? (
              <dl className="grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className={styles.muted}>
                    {t('fieldPlannedCompanyBear')}
                  </dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {cny(problem?.plannedCompanyBearAmount)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('fieldDeductionAmount')}</dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {cny(problem?.confirmedDeductionAmount ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.muted}>{t('fieldDeductionReason')}</dt>
                  <dd className="m-0">
                    {problem?.confirmedRevision?.deductionReason || '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <>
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
                        <strong>{orderCtx?.salespersonName || '—'}</strong>
                      </span>
                      <span>
                        {t('fieldDeductionAvailable')}：
                        <strong className="tabular-nums">
                          {orderCtx?.salesCommissionDeductible
                            ? cny(orderCtx.salesCommissionAvailable)
                            : t('fieldDeductionUnavailable')}
                        </strong>
                      </span>
                      <span>
                        {t('fieldPlannedCompanyBear')}：
                        <strong className="tabular-nums">
                          {plannedBearCents != null
                            ? cny(centsText(plannedBearCents))
                            : '—'}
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
                        {() => (
                          <Tag color="orange">{t('deductionPending')}</Tag>
                        )}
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
                    <Alert
                      showIcon
                      type="warning"
                      title={t('deductionNotice')}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </Panel>

        {error && (
          <Alert
            showIcon
            type="error"
            title={error}
            action={
              reloadableError ? (
                <Button
                  size="small"
                  onClick={() => {
                    void lossSources.refetchAll();
                    onReload?.();
                  }}
                >
                  {t('reloadLatest')}
                </Button>
              ) : undefined
            }
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ant-color-border-secondary)] p-4">
          <div className="text-xs tabular-nums text-[var(--ant-color-text-secondary)]">
            {!everConfirmed && lossCents != null && (
              <>
                {t('fieldLossAmount')} {cny(centsText(lossCents))} ·{' '}
                {t('statNewLoss')}{' '}
                {lossCents === 0n
                  ? cny(0)
                  : cny(centsText(summary.newLossCents))}
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={mutation.isPending}
              onClick={() =>
                history.push(
                  isEdit && problem
                    ? problemDetailPath(problem.id)
                    : problemPath,
                )
              }
            >
              {t('cancel')}
            </Button>
            {isEdit ? (
              <Button
                type="primary"
                loading={mutation.isPending}
                onClick={() => handleSave(false)}
              >
                {t('saveChanges')}
              </Button>
            ) : (
              <>
                <Button
                  loading={mutation.isPending}
                  onClick={() => handleSave(false)}
                >
                  {t('saveDraft')}
                </Button>
                <Button
                  type="primary"
                  loading={mutation.isPending}
                  onClick={() => handleSave(true)}
                >
                  {t('saveAndSubmit')}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {pickingOrder && (
        <ProblemOrderPickerModal
          currentOrderId={orderCtx?.id}
          onCancel={() => setPickingOrder(false)}
          onSelect={handleSelectOrder}
        />
      )}
    </WorkspacePage>
  );
}
