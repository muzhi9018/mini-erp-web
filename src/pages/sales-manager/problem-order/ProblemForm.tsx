import { useMutation, useQuery } from '@tanstack/react-query';
import { history } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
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
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { getOrder } from '@/services/sales/salesOrder';
import {
  createProblem,
  listProblemOrderOptions,
  updateProblem,
} from '@/services/sales/salesOrderProblem';
import { ORDER_PROBLEM_ATTACHMENT_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import { currencySymbol, money } from '@/utils/money';
import { CompensationFields } from './components/CompensationFields';
import {
  DeductionFields,
  type DeductionFieldsValue,
} from './components/DeductionFields';
import { LossAmountFields } from './components/LossAmountFields';
import type { ProblemOrderContext } from './components/ProblemOrderSection';
import { ProblemOrderSection } from './components/ProblemOrderSection';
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
  validateFinancialDraft,
} from './shared';

type OrderContext = ProblemOrderContext;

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
  embedded = false,
  onFinished,
  onCancelEmbedded,
  onDirtyChange,
  onPendingChange,
  onPickingOrderChange,
}: {
  problem?: Sales.Problem;
  initialOrderId?: Sales.Id;
  onReload?: () => void;
  embedded?: boolean;
  onFinished?: (saved: Sales.Problem) => void;
  onCancelEmbedded?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onPickingOrderChange?: (picking: boolean) => void;
}) {
  const t = useI18n();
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
  const [currencyChangedNotice, setCurrencyChangedNotice] = useState(false);
  const errorRef = useRef<HTMLDivElement | null>(null);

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
  const [deduction, setDeduction] = useState<DeductionFieldsValue>(() => ({
    needDeduction: (initialRev?.deductionAmount ?? 0) > 0,
    deductionAmountRaw:
      (initialRev?.deductionAmount ?? 0) > 0
        ? String(initialRev?.deductionAmount)
        : '',
    deductionReason: initialRev?.deductionReason ?? '',
    deductionBasis: initialRev?.deductionBasis ?? '',
  }));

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
        isEdit
          ? t('problem.msgUpdated', '已保存问题单修改')
          : variables.submit
            ? t('problem.msgCreated', '已创建并提交问题单')
            : t('problem.msgDraftSaved', '已保存问题单草稿'),
      );
      allowNavigation();
      refreshFinance(['problem', 'ledger']);
      if (embedded) onFinished?.(saved);
      else history.push(problemDetailPath(saved.id));
    },
    onError: (causeErr) => {
      if (isVersionConflict(causeErr)) {
        setReloadableError(true);
        setError(
          t(
            'problem.valVersionConflict',
            '数据已被其他操作更新，请先重新加载最新数据核对后再提交（已保留当前输入）。',
          ),
        );
      } else {
        setReloadableError(isReloadableProblemError(causeErr));
        setError(
          errorMessage(
            causeErr,
            t('problem.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      }
    },
  });

  const allowNavigation = useUnsavedChanges(
    !embedded && dirty,
    undefined,
    mutation.isPending,
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    onPendingChange?.(mutation.isPending);
  }, [mutation.isPending, onPendingChange]);

  useEffect(() => {
    onPickingOrderChange?.(pickingOrder);
  }, [pickingOrder, onPickingOrderChange]);

  useEffect(() => {
    if (error && errorRef.current?.scrollIntoView) {
      errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [error]);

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
  const parsedDed = deduction.needDeduction
    ? parseAmountResult(deduction.deductionAmountRaw, { positive: true })
    : { value: 0 };
  const dedCents =
    deduction.needDeduction && parsedDed.value != null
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
      // 更换原订单时清理依赖原订单的已计损引用和例外扣成，避免跨单引用；币种变化时清空原币金额，防止误将旧币种数值当作新币种。
      const currencyChanged = Boolean(
        orderCtx && orderCtx.currency !== nextCtx.currency,
      );
      if (currencyChanged && originalLossRaw.trim() !== '') {
        setOriginalLossRaw('');
      }
      setCurrencyChangedNotice(currencyChanged);
      setLossItems((prev) =>
        prev.map((row) =>
          row.sourceType
            ? { ...row, sourceType: undefined, sourceId: undefined }
            : row,
        ),
      );
      if (deduction.needDeduction && !nextCtx.salesCommissionDeductible) {
        setDeduction((prev) => ({
          ...prev,
          needDeduction: false,
          deductionAmountRaw: '',
        }));
      }
      setOrderChangedNotice(true);
    }
  };

  const handleSave = (submit: boolean) => {
    setError(undefined);
    setReloadableError(false);
    if (!orderCtx) {
      setError(t('problem.valOrderRequired', '请选择关联原销售订单'));
      return;
    }
    if (!title.trim()) {
      setError(t('problem.valTitleRequired', '请输入问题标题'));
      return;
    }
    if (!discoveredDate?.isValid()) {
      setError(t('problem.valDiscoveredDateRequired', '请选择发现日期'));
      return;
    }
    if (discoveredDate.isAfter(dayjs(), 'day')) {
      setError(t('problem.valDiscoveredDateFuture', '发现日期不能晚于今天'));
      return;
    }
    if (!description.trim()) {
      setError(t('problem.valDescriptionRequired', '请输入具体情况描述'));
      return;
    }
    if (!cause.trim()) {
      setError(
        t(
          'problem.valCauseRequired',
          '请输入产生原因（未明确时可填写“待核实”）',
        ),
      );
      return;
    }

    let originalLossAmount: number | null = null;
    if (originalLossRaw.trim() !== '') {
      const parsedOrig = parseAmountResult(originalLossRaw, {
        allowZero: true,
      });
      if (parsedOrig.value == null) {
        setError(
          t(
            'problem.valOriginalLossInvalid',
            '原币损失须为非负数字，最多两位小数',
          ),
        );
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
          ...deduction,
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
        setError(
          t(
            `problem.${checked.errorKey}`,
            (problemZh as Record<string, string>)[checked.errorKey],
            checked.errorValues,
          ),
        );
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

  const currency = orderCtx?.currency ?? 'CNY';

  const formBody = (
    <>
      <div className={styles.stack} inert={mutation.isPending}>
        {everConfirmed && (
          <Alert
            showIcon
            type="info"
            title={t(
              'problem.confirmedFormReadonlyNotice',
              '当前问题单已完成财务确认，此处仅修改基础问题信息与原币溯源记录；如需调整人民币损失、赔付总额或例外扣成决定，请前往详情页执行「变更财务方案」并填写变更原因。',
            )}
          />
        )}

        {/* 第一卡：关联订单与问题描述 */}
        <section className={styles.problemFormCard}>
          <header className={styles.problemFormCardHead}>
            <span className={styles.problemFormStep} aria-hidden="true">
              1
            </span>
            <div>
              <h3>{t('problem.card1Title', '关联订单与问题描述')}</h3>
              <p>
                {t(
                  'problem.card1Subtitle',
                  '一张问题单关联一张原订单，同一订单可建多张问题单；不复制或改写原订单',
                )}
              </p>
            </div>
          </header>
          <div className={styles.problemFormCardBody}>
            <ProblemOrderSection
              orderCtx={orderCtx}
              orderChangedNotice={orderChangedNotice}
              currencyChangedNotice={currencyChangedNotice}
              locked={everConfirmed}
              embedded
              onPick={() => setPickingOrder(true)}
            />
            <div className="grid gap-3 border-t border-[var(--ant-color-border-secondary)] pt-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label={t('problem.fieldTitle', '问题标题')} required>
                  {(id) => (
                    <Input
                      id={id}
                      maxLength={256}
                      placeholder={t(
                        'problem.fieldTitlePlaceholder',
                        '简明概括本次订单问题（最多 256 字）',
                      )}
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        setDirty(true);
                      }}
                    />
                  )}
                </Field>
              </div>
              <Field label={t('problem.fieldProblemType', '问题类型')}>
                {(id) => (
                  <Select
                    id={id}
                    className="w-full"
                    allowClear
                    placeholder={t(
                      'problem.fieldProblemTypePlaceholder',
                      '请选择问题类型（选填）',
                    )}
                    value={problemType}
                    options={PROBLEM_TYPES.map((pt) => ({
                      value: pt,
                      label: t(
                        `problem.${problemTypeKey(pt)}`,
                        (problemZh as Record<string, string>)[
                          problemTypeKey(pt)
                        ],
                      ),
                    }))}
                    onChange={(v) => {
                      setProblemType(v);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
              <Field
                label={t('problem.fieldDiscoveredDate', '发现日期')}
                required
              >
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
                <Field
                  label={t('problem.fieldDescription', '具体情况')}
                  required
                >
                  {(id) => (
                    <Input.TextArea
                      id={id}
                      rows={3}
                      maxLength={4096}
                      placeholder={t(
                        'problem.fieldDescriptionPlaceholder',
                        '描述问题发生的客观经过与影响',
                      )}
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
                <Field label={t('problem.fieldCause', '产生原因')} required>
                  {(id) => (
                    <div className="grid gap-1.5">
                      <Input.TextArea
                        id={id}
                        rows={2}
                        maxLength={4096}
                        placeholder={t(
                          'problem.fieldCausePlaceholder',
                          '说明产生原因；尚未查明时可填写“待核实”',
                        )}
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
                            setCause(t('problem.causePendingValue', '待核实'));
                            setDirty(true);
                          }}
                        >
                          {t('problem.fillCausePending', '填入「待核实」')}
                        </Button>
                      </div>
                    </div>
                  )}
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label={t('problem.fieldResolution', '处理说明')}>
                  {(id) => (
                    <Input.TextArea
                      id={id}
                      rows={3}
                      maxLength={4096}
                      placeholder={t(
                        'problem.fieldResolutionPlaceholder',
                        '记录协商结果、补救措施或结案说明（关闭前必填）',
                      )}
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
                <Field label={t('problem.fieldAttachments', '问题证明附件')}>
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
                        {t(
                          'problem.fieldAttachmentsHint',
                          '支持上传图片或 PDF 证明材料；无需上传换汇凭证。',
                        )}
                      </span>
                    </div>
                  )}
                </Field>
              </div>
            </div>
          </div>
        </section>

        {/* 第二卡：双币种损失与计损来源 */}
        <section className={styles.problemFormCard}>
          <header className={styles.problemFormCardHead}>
            <span className={styles.problemFormStep} aria-hidden="true">
              2
            </span>
            <div>
              <h3>{t('problem.card2Title', '双币种损失与计损来源')}</h3>
              <p>
                {t(
                  'problem.card2Subtitle',
                  '销售币种仅溯源、人民币进入经营核算；两种金额独立填写，无汇率、不换算、不相加',
                )}
              </p>
            </div>
          </header>
          <div className={styles.problemFormCardBody}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={t(
                  'problem.fieldOriginalLossAmount',
                  '原销售币种损失金额（{currency} · 选填）',
                  { currency },
                )}
              >
                {(id) => (
                  <Input
                    id={id}
                    prefix={currencySymbol(currency)}
                    inputMode="decimal"
                    placeholder={t(
                      'problem.fieldOriginalLossPlaceholder',
                      '资料不足可留空（未记录）；无原币损失可显式填 0',
                    )}
                    value={originalLossRaw}
                    onChange={(e) => {
                      setOriginalLossRaw(e.target.value);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
              <div className="flex items-end">
                <Alert
                  showIcon
                  type="info"
                  title={t(
                    'problem.fieldOriginalLossHint',
                    '币种由原订单带入，仅用于业务记录与溯源。留空表示「未记录」，填写 0 表示「{amount}」。严禁按汇率自动折算人民币损失。',
                    { amount: money(0, currency) },
                  )}
                />
              </div>
            </div>
            <div className="grid gap-3 border-t border-[var(--ant-color-border-secondary)] pt-3">
              {everConfirmed ? (
                <dl className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <dt className={styles.muted}>
                      {t('problem.fieldLossAmount', '人民币确认损失（CNY）')}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(problem?.confirmedLossAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {t('problem.statNewLoss', '本次新增计损（CNY）')}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(problem?.confirmedNewLossAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {t('problem.fieldLossRemark', '损失组成及核对说明')}
                    </dt>
                    <dd className="m-0">
                      {problem?.confirmedRevision?.lossRemark || '—'}
                    </dd>
                  </div>
                </dl>
              ) : (
                <>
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
                      setLossItems([]);
                      setNeedCompensation(false);
                      setCompensationAmountRaw('');
                      setDeduction((prev) => ({
                        ...prev,
                        needDeduction: false,
                        deductionAmountRaw: '',
                      }));
                    }}
                  />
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
          </div>
        </section>

        {/* 第三卡：赔付决定与例外扣成 */}
        <section className={styles.problemFormCard}>
          <header className={styles.problemFormCardHead}>
            <span className={styles.problemFormStep} aria-hidden="true">
              3
            </span>
            <div>
              <h3>{t('problem.card3Title', '赔付决定与例外扣成')}</h3>
              <p>
                {t(
                  'problem.card3Subtitle',
                  '默认全部损失由公司承担，不改变原销售提成、代理佣金及员工工资',
                )}
              </p>
            </div>
          </header>
          <div className={styles.problemFormCardBody}>
            <div className="grid gap-3">
              {everConfirmed ? (
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className={styles.muted}>
                      {t(
                        'problem.fieldCompensationAmount',
                        '确认人民币赔付总额（CNY）',
                      )}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(problem?.confirmedCompensationAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {t('problem.fieldCompensationRemark', '赔付说明')}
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
                        {t('problem.fieldLossAmount', '人民币确认损失（CNY）')}
                        ：<strong>{cny(centsText(lossCents))}</strong>
                      </span>
                      <span>
                        {t('problem.lossSummaryNewLoss', '本次新增计损（CNY）')}
                        ：
                        <strong>
                          {cny(centsText(compLimit.newLossCents))}
                        </strong>
                      </span>
                      <span>
                        {t(
                          'problem.lossSummaryReferenced',
                          '已计损引用（不重复扣减）（CNY）',
                        )}
                        ：
                        <strong>
                          {cny(centsText(compLimit.referencedCents))}
                        </strong>
                      </span>
                      <span>
                        {t(
                          'problem.lossSummaryMaxCompensable',
                          '当前可赔付上限（CNY）',
                        )}
                        ：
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
                                centsText(
                                  compLimit.effectiveMaxCompensableCents,
                                ),
                              )
                            : t(
                                'problem.lossSummaryCompensableUnverified',
                                '来源未就绪（待加载核验）',
                              )}
                        </strong>
                      </span>
                    </div>
                  )}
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
                </>
              )}
              <Alert
                showIcon
                type="info"
                title={t(
                  'problem.compensationNotice',
                  '确认赔付属于人民币确认损失的组成部分，不能超过人民币确认损失；后续实际执行赔付仅扣减公司账户余额，不会再次扣减经营结果。',
                )}
              />
            </div>
            <div className="grid gap-3 border-t border-[var(--ant-color-border-secondary)] pt-3">
              {everConfirmed ? (
                <dl className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <dt className={styles.muted}>
                      {t(
                        'problem.fieldPlannedCompanyBear',
                        '计划公司承担金额（CNY）',
                      )}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(problem?.plannedCompanyBearAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {t(
                        'problem.fieldDeductionAmount',
                        '本次拟扣人民币金额（CNY）',
                      )}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(problem?.confirmedDeductionAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {t('problem.fieldDeductionReason', '扣成原因')}
                    </dt>
                    <dd className="m-0">
                      {problem?.confirmedRevision?.deductionReason || '—'}
                    </dd>
                  </div>
                </dl>
              ) : (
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
                        <strong>{orderCtx?.salespersonName || '—'}</strong>
                      </span>
                      <span>
                        {t(
                          'problem.fieldDeductionAvailable',
                          '原订单剩余可扣销售提成额度（CNY）',
                        )}
                        ：
                        <strong className="tabular-nums">
                          {orderCtx?.salesCommissionDeductible
                            ? cny(orderCtx.salesCommissionAvailable)
                            : t(
                                'problem.fieldDeductionUnavailable',
                                '原订单未入账或无剩余正数销售提成，当前无有效可扣依据',
                              )}
                        </strong>
                      </span>
                      <span>
                        {t(
                          'problem.fieldPlannedCompanyBear',
                          '计划公司承担金额（CNY）',
                        )}
                        ：
                        <strong className="tabular-nums">
                          {plannedBearCents != null
                            ? cny(centsText(plannedBearCents))
                            : '—'}
                        </strong>
                      </span>
                    </div>
                  }
                />
              )}
            </div>
          </div>
        </section>

        {error && (
          <div ref={errorRef}>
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
                    {t('problem.reloadLatest', '重新加载最新数据')}
                  </Button>
                ) : undefined
              }
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ant-color-border-secondary)] p-4">
          <div className="text-xs tabular-nums text-[var(--ant-color-text-secondary)]">
            {!everConfirmed && lossCents != null && (
              <>
                {t('problem.fieldLossAmount', '人民币确认损失（CNY）')}{' '}
                {cny(centsText(lossCents))} ·{' '}
                {t('problem.statNewLoss', '本次新增计损（CNY）')}{' '}
                {lossCents === 0n
                  ? cny(0)
                  : cny(centsText(summary.newLossCents))}
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={mutation.isPending}
              onClick={() => {
                if (embedded) onCancelEmbedded?.();
                else
                  history.push(
                    isEdit && problem
                      ? problemDetailPath(problem.id)
                      : problemPath,
                  );
              }}
            >
              {t('problem.cancel', '取消')}
            </Button>
            {isEdit ? (
              <Button
                type="primary"
                loading={mutation.isPending}
                onClick={() => handleSave(false)}
              >
                {t('problem.saveChanges', '保存修改')}
              </Button>
            ) : (
              <>
                <Button
                  loading={mutation.isPending}
                  onClick={() => handleSave(false)}
                >
                  {t('problem.saveDraft', '保存草稿')}
                </Button>
                <Button
                  type="primary"
                  loading={mutation.isPending}
                  onClick={() => handleSave(true)}
                >
                  {t('problem.saveAndSubmit', '保存并提交处理')}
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
    </>
  );
  if (embedded) return formBody;
  return (
    <WorkspacePage
      title={
        isEdit
          ? `${t('problem.editTitle', '编辑问题单')} · ${problem?.problemNumber}`
          : t('problem.createTitle', '新建问题单')
      }
      subtitle={t(
        'problem.subtitle',
        '独立记录订单问题、原因、双币种损失与人民币赔付；默认公司承担，不自动改写原提成或工资。',
      )}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              history.push(
                isEdit && problem ? problemDetailPath(problem.id) : problemPath,
              )
            }
          >
            {t('problem.backToList', '返回列表')}
          </Button>
          {everConfirmed && problem && (
            <Button onClick={() => history.push(problemDetailPath(problem.id))}>
              {t('problem.goFinancialChange', '前往详情变更财务方案')}
            </Button>
          )}
        </div>
      }
    >
      {formBody}
    </WorkspacePage>
  );
}
