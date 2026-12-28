import { useMutation, useQuery } from '@tanstack/react-query';
import { useModel } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  Checkbox,
  DatePicker,
  Input,
  Modal,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import {
  centsText,
  cny,
  type IdempotentSubmission,
  isUncertainError,
  isVersionConflict,
  nextSubmissionSafely,
  parseAmountResult,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import {
  listPurchaseOrderSourceItems,
  savePurchaseDraft,
  submitPurchaseChange,
  submitPurchaseOrder,
} from '@/services/purchase/purchaseOrder';
import { listSupplierOptions } from '@/services/purchase/supplier';
import { PURCHASE_VOUCHER_MODEL } from '@/services/system/attachment';
import { findUsersByPage } from '@/services/user/user';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
import { cleanInput } from '@/utils/string';
import {
  type AdvanceMode,
  calcLineAmountCents,
  calcPurchaseSplit,
  centsToNumber,
  detectAdvanceMode,
  validateChangePaidProtection,
  validateQuantity,
} from '../shared/model';
import { formatPaidProtectionViolation } from '../shared/ui';
import OrderPickerModal from './OrderPickerModal';
import { PurchaseOrderBasicFields } from './PurchaseOrderBasicFields';
import {
  type DraftLine,
  PurchaseOrderItemsEditor,
} from './PurchaseOrderItemsEditor';

let lineSeq = 1;
const nextLineKey = () => `po-line-${lineSeq++}`;

function toDraftLines(items?: Purchase.PurchaseOrderItem[]): DraftLine[] {
  return (items ?? []).map((item) => ({
    key: nextLineKey(),
    orderItemId: item.orderItemId ?? null,
    snapshotId: item.snapshotId ?? null,
    productName: item.productName ?? '',
    specification: item.specification ?? '',
    unitName: item.unitName ?? '',
    quantityScale: item.quantityScale ?? null,
    quantity: item.quantity != null ? String(item.quantity) : '',
    unitPrice: item.unitPrice != null ? String(item.unitPrice) : '',
    remark: item.remark ?? '',
  }));
}

function fromOrderSourceItems(items: Purchase.OrderSourceItem[]): DraftLine[] {
  return items.map((item) => ({
    key: nextLineKey(),
    orderItemId: item.orderItemId,
    snapshotId: item.snapshotId ?? null,
    productName: item.productName,
    specification: item.specification ?? '',
    unitName: item.unitName ?? '',
    quantityScale: item.quantityScale ?? null,
    quantity: String(item.orderQuantity),
    // 订单带入只带商品/数量，采购单价 CNY 留空由采购人手工填写。
    unitPrice: '',
    remark: '',
  }));
}

export default function PurchaseOrderFormModal({
  mode,
  order,
  presetOrder,
  onCancel,
  onSaved,
}: {
  mode: 'create' | 'edit' | 'change';
  order?: Purchase.PurchaseOrder;
  presetOrder?: {
    id: Purchase.Id;
    orderNumber: string;
    customerName?: string | null;
  };
  onCancel: () => void;
  onSaved: (saved: Purchase.PurchaseOrder) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const scopeKey = useUserScopeKey();
  useRestoreFocus();

  const baseRev =
    mode === 'edit'
      ? (order?.openRevision ?? order?.currentRevision ?? undefined)
      : (order?.currentRevision ?? undefined);

  const initAdvanceMode: AdvanceMode = baseRev
    ? detectAdvanceMode(baseRev.totalAmount, baseRev.advanceAmount)
    : 'NONE';

  const [changeReason, setChangeReason] = useState('');
  const [linkedOrderId, setLinkedOrderId] = useState<Purchase.Id | null>(
    order?.orderId ?? presetOrder?.id ?? null,
  );
  const [linkedOrderLabel, setLinkedOrderLabel] = useState<string>(
    order?.orderNumber
      ? order.orderNumber
      : presetOrder
        ? `${presetOrder.orderNumber}${presetOrder.customerName ? ` · ${presetOrder.customerName}` : ''}`
        : '',
  );
  const [pickingOrder, setPickingOrder] = useState(false);
  const [supplierId, setSupplierId] = useState<string>(
    baseRev?.supplierId ? String(baseRev.supplierId) : '',
  );
  const [businessDate, setBusinessDate] = useState<Dayjs>(
    baseRev?.businessDate ? dayjs(baseRev.businessDate) : dayjs(),
  );
  const [externalNumber, setExternalNumber] = useState(
    order?.externalNumber ?? '',
  );
  const [remark, setRemark] = useState(baseRev?.remark ?? '');
  const [lines, setLines] = useState<DraftLine[]>(() =>
    toDraftLines(baseRev?.items),
  );

  // 垫付三态与草稿保留：partialAdvanceRaw 独立保存上次部分垫付额，切走再切回可恢复。
  const [advanceMode, setAdvanceMode] = useState<AdvanceMode>(initAdvanceMode);
  const [partialAdvanceRaw, setPartialAdvanceRaw] = useState<string>(
    initAdvanceMode === 'PARTIAL' && baseRev?.advanceAmount != null
      ? String(baseRev.advanceAmount)
      : '',
  );
  const [employeeId, setEmployeeId] = useState<string>(
    baseRev?.employeeId ? String(baseRev.employeeId) : '',
  );
  const [advancedAt, setAdvancedAt] = useState<Dayjs | null>(
    baseRev?.advancedAt ? dayjs(baseRev.advancedAt) : null,
  );
  const [advanceFiles, setAdvanceFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(baseRev?.advanceAttachments),
  );

  // 公司直付草稿（切换至全额垫付仅隐藏，不清空表单草稿）
  const [paymentTerm, setPaymentTerm] = useState<Purchase.PaymentTerm>(
    baseRev?.paymentTerm ?? 'PREPAID',
  );
  const [depositRaw, setDepositRaw] = useState<string>(
    baseRev?.depositAmount != null && Number(baseRev.depositAmount) > 0
      ? String(baseRev.depositAmount)
      : '',
  );
  const [invoiceRequired, setInvoiceRequired] = useState<boolean>(
    Boolean(baseRev?.invoiceRequired),
  );

  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const [importingItems, setImportingItems] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const orderTriggerRef = useRef<HTMLButtonElement>(null);
  const presetLoadedRef = useRef(false);
  const importSeqRef = useRef(0);

  // 输入变化后旧校验错误立即失效，提交时再按最新值重新校验。
  useEffect(() => {
    setError(undefined);
  }, [
    lines,
    supplierId,
    businessDate,
    advanceMode,
    partialAdvanceRaw,
    employeeId,
    advancedAt,
    advanceFiles,
    paymentTerm,
    depositRaw,
    invoiceRequired,
    changeReason,
    linkedOrderId,
  ]);

  const suppliersQuery = useQuery({
    queryKey: ['supplier-options', scopeKey],
    queryFn: listSupplierOptions,
    retry: false,
  });

  const usersQuery = useQuery({
    queryKey: ['purchase-employee-options', scopeKey],
    queryFn: () => findUsersByPage({ status: 1, pageNum: 1, pageSize: 200 }),
    retry: false,
  });

  // 从销售订单详情发起新建采购时自动带入订单商品明细。
  useEffect(() => {
    if (mode !== 'create' || !presetOrder?.id || presetLoadedRef.current)
      return;
    presetLoadedRef.current = true;
    setImportingItems(true);
    listPurchaseOrderSourceItems(presetOrder.id)
      .then((sourceItems) => {
        setLines(fromOrderSourceItems(sourceItems));
      })
      .catch((cause) => {
        message.error(
          errorMessage(
            cause,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      })
      .finally(() => setImportingItems(false));
  }, [message, mode, t, presetOrder?.id]);

  const supplierOptions = useMemo(() => {
    const enabled = suppliersQuery.data ?? [];
    const list = enabled.map((s) => ({
      value: String(s.id),
      label: s.name,
    }));
    // 原供应商若已停用，编辑/变更态保留原供应商项并标注。
    if (
      baseRev?.supplierId &&
      !list.some((item) => item.value === String(baseRev.supplierId))
    ) {
      list.unshift({
        value: String(baseRev.supplierId),
        label: `${baseRev.supplierName}${t('purchase.supplierDisabledRetain', '（已停用 · 保留原供应商）')}`,
      });
    }
    return list;
  }, [baseRev?.supplierId, baseRev?.supplierName, t, suppliersQuery.data]);

  const employeeOptions = useMemo(() => {
    const users = usersQuery.data?.records ?? [];
    const list = users.map((u) => ({
      value: String(u.id),
      label: u.realName || u.username || String(u.id),
    }));
    if (
      baseRev?.employeeId &&
      !list.some((item) => item.value === String(baseRev.employeeId))
    ) {
      list.unshift({
        value: String(baseRev.employeeId),
        label: baseRev.employeeName || String(baseRev.employeeId),
      });
    }
    return list;
  }, [baseRev?.employeeId, baseRev?.employeeName, usersQuery.data]);

  const totalCents = useMemo(() => {
    let sum = 0n;
    for (const line of lines) {
      const c = calcLineAmountCents(line.quantity, line.unitPrice);
      if (c != null) sum += c;
    }
    return sum;
  }, [lines]);

  const split = useMemo(
    () =>
      calcPurchaseSplit({
        totalCents,
        advanceMode,
        partialAdvanceRaw,
        paymentTerm,
        depositRaw,
      }),
    [advanceMode, depositRaw, partialAdvanceRaw, paymentTerm, totalCents],
  );

  // C4 变更实时检查已实付保护
  const paidViolations = useMemo(() => {
    if (mode !== 'change' || !baseRev || !order) return [];
    if (split.advanceCents == null || split.directCents == null) return [];
    return validateChangePaidProtection({
      currentRevision: baseRev,
      payments: order.payments ?? [],
      nextSupplierId: supplierId || baseRev.supplierId,
      nextAdvanceCents: split.advanceCents,
      nextDirectCents: split.directCents,
      nextEmployeeId: advanceMode === 'NONE' ? null : employeeId || null,
      nextPaymentTerm: advanceMode === 'FULL' ? null : paymentTerm,
      nextDepositCents:
        advanceMode === 'FULL'
          ? 0n
          : paymentTerm === 'SPLIT'
            ? split.depositCents
            : 0n,
      nextBalanceCents:
        advanceMode === 'FULL'
          ? 0n
          : paymentTerm === 'SPLIT'
            ? split.balanceCents
            : 0n,
    });
  }, [
    advanceMode,
    baseRev,
    employeeId,
    mode,
    order,
    paymentTerm,
    split.advanceCents,
    split.balanceCents,
    split.depositCents,
    split.directCents,
    supplierId,
  ]);

  const runImportFromOrder = async (orderId: Purchase.Id, label?: string) => {
    const seq = ++importSeqRef.current;
    setImportingItems(true);
    try {
      const sourceItems = await listPurchaseOrderSourceItems(orderId);
      if (seq !== importSeqRef.current) return;
      setLinkedOrderId(orderId);
      if (label !== undefined) setLinkedOrderLabel(label);
      setLines(fromOrderSourceItems(sourceItems));
      setDirty(true);
    } catch (cause) {
      if (seq !== importSeqRef.current) return;
      message.error(
        errorMessage(cause, t('purchase.actionFailed', '操作失败，请稍后重试')),
      );
    } finally {
      if (seq === importSeqRef.current) {
        setImportingItems(false);
      }
    }
  };

  const confirmAndImportOrder = (orderId: Purchase.Id, label?: string) => {
    const hasContent = lines.some(
      (line) =>
        line.productName.trim() || line.unitPrice.trim() || line.remark.trim(),
    );
    if (!hasContent) {
      void runImportFromOrder(orderId, label);
      return;
    }
    modal.confirm({
      centered: true,
      width: 416,
      maskClosable: false,
      autoFocusButton: 'cancel',
      title: t('purchase.overwriteItemsTitle', '确认覆盖当前采购明细？'),
      content: t(
        'purchase.overwriteItemsHint',
        '重新带入订单商品将覆盖当前已编辑的采购明细，采购单价需重新填写；原销售订单资料不受影响。',
      ),
      okText: t('purchase.confirmOverwrite', '确认覆盖'),
      cancelText: t('purchase.cancel', '取消'),
      onOk: () => runImportFromOrder(orderId, label),
    });
  };

  const addLine = () => {
    setDirty(true);
    setLines((prev) => [
      ...prev,
      {
        key: nextLineKey(),
        orderItemId: null,
        snapshotId: null,
        productName: '',
        specification: '',
        unitName: '',
        quantityScale: null,
        quantity: '1',
        unitPrice: '',
        remark: '',
      },
    ]);
  };

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setDirty(true);
    setLines((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const removeLine = (key: string) => {
    setDirty(true);
    setLines((prev) => prev.filter((item) => item.key !== key));
  };

  const validateAndBuildInput = (
    action: 'draft' | 'submit' | 'change',
  ): Purchase.PurchaseOrderFormInput | null => {
    if (action === 'change' && !changeReason.trim()) {
      setError(t('purchase.changeReasonRequired', '请输入变更原因'));
      return null;
    }
    if (!supplierId) {
      setError(t('purchase.validationSupplierRequired', '请选择供应商'));
      return null;
    }
    if (!businessDate) {
      setError(t('purchase.validationBusinessDateRequired', '请选择业务日期'));
      return null;
    }
    if (!lines.length) {
      setError(t('purchase.validationItemsRequired', '请至少添加一项采购明细'));
      return null;
    }

    const builtItems: Purchase.PurchaseOrderItem[] = [];
    let computedTotal = 0n;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const idx = i + 1;
      if (!line.productName.trim()) {
        setError(
          t(
            'purchase.validationItemNameRequired',
            '第 {index} 行请填写采购项名称',
            { index: idx },
          ),
        );
        return null;
      }
      const maxScale =
        line.orderItemId && line.quantityScale != null ? line.quantityScale : 2;
      const qtyCheck = validateQuantity(line.quantity, maxScale);
      if (!qtyCheck.ok) {
        setError(
          qtyCheck.reason === 'scale'
            ? t(
                'purchase.validationItemQtyScale',
                '第 {index} 行数量最多允许 {scale} 位小数，禁止自动舍入',
                {
                  index: idx,
                  scale: qtyCheck.maxScale,
                },
              )
            : t(
                'purchase.validationItemQtyInvalid',
                '第 {index} 行数量必须大于 0',
                { index: idx },
              ),
        );
        return null;
      }
      const priceRes = parseAmountResult(line.unitPrice, { allowZero: true });
      if (priceRes.value == null) {
        setError(
          t(
            'purchase.validationItemPriceInvalid',
            '第 {index} 行采购单价须为不小于 0 且最多 2 位小数的金额',
            { index: idx },
          ),
        );
        return null;
      }
      const lineCents = calcLineAmountCents(line.quantity, line.unitPrice);
      if (lineCents == null) {
        setError(
          t(
            'purchase.validationItemPriceInvalid',
            '第 {index} 行采购单价须为不小于 0 且最多 2 位小数的金额',
            { index: idx },
          ),
        );
        return null;
      }
      computedTotal += lineCents;
      builtItems.push({
        orderItemId: line.orderItemId ?? null,
        snapshotId: line.snapshotId ?? null,
        productName: line.productName.trim(),
        specification: cleanInput(line.specification) ?? null,
        unitName: cleanInput(line.unitName) ?? null,
        quantityScale: line.quantityScale ?? null,
        quantity: qtyCheck.value,
        unitPrice: priceRes.value,
        remark: cleanInput(line.remark) ?? null,
        sortOrder: i,
      });
    }

    if (computedTotal <= 0n) {
      setError(t('purchase.validationTotalPositive', '采购总额必须大于 0'));
      return null;
    }

    let advanceAmount = 0;
    let advanceCentsVal = 0n;
    if (advanceMode === 'FULL') {
      advanceCentsVal = computedTotal;
      advanceAmount = centsToNumber(computedTotal);
    } else if (advanceMode === 'PARTIAL') {
      const advRes = parseAmountResult(partialAdvanceRaw, { positive: true });
      if (
        advRes.value == null ||
        split.advanceCents == null ||
        split.advanceCents <= 0n ||
        split.advanceCents >= computedTotal
      ) {
        setError(
          t(
            'purchase.validationAdvanceAmountInvalid',
            '部分垫付金额须大于 0 且严格小于采购总额',
          ),
        );
        return null;
      }
      advanceCentsVal = split.advanceCents;
      advanceAmount = advRes.value;
    }

    const directCentsVal = computedTotal - advanceCentsVal;
    const hasAdvance = advanceCentsVal > 0n;
    const hasDirect = directCentsVal > 0n;

    if (hasAdvance) {
      if (!employeeId) {
        setError(
          t('purchase.validationEmployeeRequired', '请选择实际垫付员工'),
        );
        return null;
      }
      if (!advancedAt || advancedAt.isAfter(dayjs())) {
        setError(
          t(
            'purchase.validationAdvancedAtRequired',
            '请选择实际垫付时间且不得晚于当前时间',
          ),
        );
        return null;
      }
      if (!uploadsReady(advanceFiles)) {
        setError(
          t(
            'purchase.validationAdvanceVoucherRequired',
            '请上传员工垫付凭证并等待上传完成',
          ),
        );
        return null;
      }
    }

    let finalTerm: Purchase.PaymentTerm | null = null;
    let finalDeposit: number | null = null;
    let finalInvoiceRequired: boolean | null = false;

    if (hasDirect) {
      if (!paymentTerm) {
        setError(
          t('purchase.validationPaymentTermRequired', '请选择供应商付款约定'),
        );
        return null;
      }
      finalTerm = paymentTerm;
      finalInvoiceRequired = invoiceRequired;
      if (paymentTerm === 'SPLIT') {
        const depRes = parseAmountResult(depositRaw, { positive: true });
        if (
          depRes.value == null ||
          split.depositCents == null ||
          split.depositCents <= 0n ||
          split.depositCents >= directCentsVal
        ) {
          setError(
            t(
              'purchase.validationDepositInvalid',
              '订金金额须大于 0 且严格小于公司直付金额',
            ),
          );
          return null;
        }
        finalDeposit = depRes.value;
      }
    }

    if (action === 'change' && paidViolations.length > 0) {
      setError(formatPaidProtectionViolation(paidViolations[0], t));
      return null;
    }

    setError(undefined);

    const payload: Purchase.PurchaseOrderFormInput = {
      businessDate: businessDate.format('YYYY-MM-DD'),
      supplierId,
      orderId: mode === 'change' ? (order?.orderId ?? null) : linkedOrderId,
      externalNumber: cleanInput(externalNumber) ?? null,
      remark: cleanInput(remark) ?? null,
      advanceAmount,
      ...(hasAdvance
        ? {
            employeeId,
            advancedAt: advancedAt?.toISOString() ?? null,
            advanceAttachmentIds: uploadedIds(advanceFiles),
          }
        : {}),
      ...(hasDirect
        ? {
            paymentTerm: finalTerm,
            depositAmount: finalDeposit,
            invoiceRequired: finalInvoiceRequired,
          }
        : {}),
      items: builtItems,
    };

    if (mode === 'edit' && order) {
      payload.id = order.id;
      payload.version = order.version;
      if (baseRev) {
        payload.revisionId = baseRev.id;
        payload.revisionVersion = baseRev.version;
      }
    }

    if (mode === 'change' && order && baseRev) {
      payload.id = order.id;
      payload.approvedRevisionId = baseRev.id;
      payload.approvedRevisionVersion = baseRev.version;
      payload.changeReason = changeReason.trim();
    }

    return payload;
  };

  const submitMutation = useMutation({
    mutationFn: async (action: 'draft' | 'submit' | 'change') => {
      const payload = validateAndBuildInput(action);
      if (!payload) {
        throw new Error('__VALIDATION__');
      }
      const submission = nextSubmissionSafely(submissionRef.current, {
        action,
        payload,
      });
      if (!submission)
        throw new Error(
          t(
            'purchase.randomUnavailable',
            '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
          ),
        );
      submissionRef.current = submission;
      const body = { ...payload, requestId: submission.requestId };
      if (action === 'draft') return savePurchaseDraft(body);
      if (action === 'change') return submitPurchaseChange(body);
      return submitPurchaseOrder(body);
    },
    onSuccess: (saved, action) => {
      message.success(
        action === 'draft'
          ? t('purchase.draftSaved', '采购草稿已保存')
          : action === 'change'
            ? t('purchase.changeSubmittedSuccess', '采购变更已提交审批')
            : t('purchase.submittedSuccess', '已提交采购审批'),
      );
      allowNavigation();
      onSaved(saved);
    },
    onError: (cause) => {
      if (cause instanceof Error && cause.message === '__VALIDATION__') return;
      if (isVersionConflict(cause)) {
        setError(
          t(
            'purchase.versionConflict',
            '记录已被更新，已刷新最新数据，请确认后重试',
          ),
        );
      } else if (isUncertainError(cause)) {
        setError(
          t(
            'purchase.uncertainResult',
            '请求结果不确定（网络超时或服务中断），请先刷新核对，切勿重复提交',
          ),
        );
      } else {
        setError(
          errorMessage(
            cause,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      }
    },
  });

  const busy = submitMutation.isPending || importingItems;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  const modalTitle =
    mode === 'change'
      ? t('purchase.changePurchase', '发起采购变更')
      : mode === 'edit'
        ? t('purchase.editPurchase', '编辑采购单')
        : t('purchase.newPurchase', '新建采购单');

  const purchaserLabel =
    order?.purchaserName ||
    currentUser?.realName ||
    currentUser?.username ||
    '—';

  const summaryFooterText = useMemo(() => {
    const parts = [
      `${t('purchase.colTotalAmount', '采购总额（CNY）')}: ${cny(centsText(totalCents))}`,
    ];
    if (split.advanceCents != null) {
      parts.push(
        `${t('purchase.splitSummaryEmployee', '员工垫付（CNY）')}: ${cny(centsText(split.advanceCents))}`,
      );
    }
    if (split.directCents != null) {
      parts.push(
        `${t('purchase.splitSummaryDirect', '公司直付（CNY）')}: ${cny(centsText(split.directCents))}`,
      );
    }
    if (
      advanceMode !== 'FULL' &&
      paymentTerm === 'SPLIT' &&
      split.depositCents != null &&
      split.balanceCents != null
    ) {
      parts.push(
        `${t('purchase.stageDeposit', '供应商订金')} ${cny(centsText(split.depositCents))} + ${t('purchase.stageBalance', '供应商尾款')} ${cny(centsText(split.balanceCents))}`,
      );
    }
    return parts.join(' · ');
  }, [advanceMode, t, paymentTerm, split, totalCents]);

  return (
    <>
      <Modal
        open
        destroyOnHidden
        keyboard={!pickingOrder}
        width="min(1280px, calc(100vw - 48px))"
        title={modalTitle}
        onCancel={close}
        styles={{
          body: {
            background: 'var(--ant-color-bg-layout)',
            padding: '20px 24px 24px',
            maxHeight: 'calc(min(900px, 100dvh - 40px) - 128px)',
            overflowY: 'auto',
          },
        }}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-left text-xs font-medium text-[var(--ant-color-text)]">
              {error ? (
                <span className="text-[var(--ant-color-error)]">{error}</span>
              ) : (
                summaryFooterText
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={close} disabled={busy}>
                {t('purchase.cancel', '取消')}
              </Button>
              {mode !== 'change' && (
                <Button
                  loading={
                    submitMutation.isPending &&
                    submitMutation.variables === 'draft'
                  }
                  disabled={busy}
                  onClick={() => submitMutation.mutate('draft')}
                >
                  {t('purchase.saveDraft', '保存草稿')}
                </Button>
              )}
              <Button
                type="primary"
                loading={
                  submitMutation.isPending &&
                  submitMutation.variables !== 'draft'
                }
                disabled={
                  busy || (mode === 'change' && paidViolations.length > 0)
                }
                onClick={() =>
                  submitMutation.mutate(mode === 'change' ? 'change' : 'submit')
                }
              >
                {mode === 'change'
                  ? t('purchase.submitChange', '提交变更审批')
                  : t('purchase.submitApproval', '提交采购审批')}
              </Button>
            </div>
          </div>
        }
      >
        <div className={styles.stack} inert={busy}>
          {/* C4 变更说明卡 */}
          {mode === 'change' && (
            <section className={`${styles.panel} ${styles.padded}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 text-base font-semibold">
                  {t('purchase.changeSectionTitle', '采购变更说明')}
                </h3>
                <span className={styles.muted}>
                  {order?.purchaseNumber} · {cny(baseRev?.totalAmount)}
                </span>
              </div>
              <Alert
                showIcon
                type="warning"
                className="mb-3"
                title={t(
                  'purchase.changeSectionHint',
                  '变更审批期间将暂停下游报销核对、付款执行、收货验收与核票；已发生的实付流水与历史记录完整保留。',
                )}
              />
              {paidViolations.length > 0 && (
                <Alert
                  showIcon
                  type="error"
                  className="mb-3"
                  title={t('purchase.paidProtectionTitle', '已实付保护校验')}
                  description={
                    <ul className="m-0 pl-4">
                      {paidViolations.map((v) => (
                        <li
                          key={
                            v.code === 'STAGE_LOWER'
                              ? `${v.code}-${v.stage}`
                              : v.code
                          }
                        >
                          {formatPaidProtectionViolation(v, t)}
                        </li>
                      ))}
                    </ul>
                  }
                />
              )}
              <Field label={t('purchase.changeReason', '变更原因')} required>
                {(id) => (
                  <Input.TextArea
                    id={id}
                    rows={2}
                    maxLength={1024}
                    placeholder={t(
                      'purchase.changeReasonPlaceholder',
                      '请说明价格、数量、供应商或付款约定的调整原因',
                    )}
                    value={changeReason}
                    onChange={(e) => {
                      setChangeReason(e.target.value);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </section>
          )}

          {/* 卡片 1：基本信息 */}
          <PurchaseOrderBasicFields
            mode={mode}
            linkedOrderId={linkedOrderId}
            linkedOrderLabel={linkedOrderLabel}
            orderTriggerRef={orderTriggerRef}
            onPickOrder={() => setPickingOrder(true)}
            onClearOrder={() => {
              importSeqRef.current += 1;
              setImportingItems(false);
              setLinkedOrderId(null);
              setLinkedOrderLabel('');
              setDirty(true);
            }}
            supplierId={supplierId}
            supplierOptions={supplierOptions}
            onSupplierChange={(val) => {
              setSupplierId(val);
              setDirty(true);
            }}
            purchaserLabel={purchaserLabel}
            businessDate={businessDate}
            onBusinessDateChange={(val) => {
              setBusinessDate(val);
              setDirty(true);
            }}
            externalNumber={externalNumber}
            onExternalNumberChange={(value) => {
              setExternalNumber(value);
              setDirty(true);
            }}
            remark={remark}
            onRemarkChange={(value) => {
              setRemark(value);
              setDirty(true);
            }}
          />

          {/* 卡片 2：采购明细 */}
          <PurchaseOrderItemsEditor
            mode={mode}
            lines={lines}
            linkedOrderId={linkedOrderId}
            importingItems={importingItems}
            totalCents={totalCents}
            onPickOrder={() => setPickingOrder(true)}
            onReimportOrder={() => {
              if (linkedOrderId) confirmAndImportOrder(linkedOrderId);
            }}
            onAddLine={addLine}
            onUpdateLine={updateLine}
            onRemoveLine={removeLine}
          />

          {/* 卡片 3：付款安排 */}
          <section className={`${styles.panel} ${styles.padded}`}>
            <div className="mb-3 flex items-start gap-3">
              <span
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-[var(--ant-color-primary)]"
                style={{ background: 'var(--ant-color-primary-bg)' }}
                aria-hidden="true"
              >
                3
              </span>
              <div>
                <h3 className="m-0 text-base font-semibold">
                  {t('purchase.paymentPlanCard', '付款安排')}
                </h3>
                <div className={`${styles.muted} mt-1`}>
                  {t(
                    'purchase.paymentPlanSubtitle',
                    '先确认员工垫付方式，再安排公司付款条件；审批后自动锁定，下游不重复业务审批',
                  )}
                </div>
              </div>
            </div>

            {/* 1. 员工垫付方式三态卡片 */}
            <div className="mb-2 text-xs font-medium text-[var(--ant-color-text)]">
              {t('purchase.advanceModeLabel', '员工垫付方式')}
            </div>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    value: 'NONE' as const,
                    title: t('purchase.advanceNone', '不垫付'),
                    desc: t(
                      'purchase.advanceNoneDesc',
                      '全部由公司直接支付给供应商',
                    ),
                  },
                  {
                    value: 'PARTIAL' as const,
                    title: t('purchase.advancePartial', '部分垫付'),
                    desc: t(
                      'purchase.advancePartialDesc',
                      '员工垫付一部分，余款由公司直付',
                    ),
                  },
                  {
                    value: 'FULL' as const,
                    title: t('purchase.advanceFull', '全额垫付'),
                    desc: t(
                      'purchase.advanceFullDesc',
                      '全部由员工先行垫付，审批后走报销',
                    ),
                  },
                ] as const
              ).map((opt) => {
                const active = advanceMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`cursor-pointer rounded-lg border p-3 text-left transition ${
                      active
                        ? 'border-[var(--ant-color-primary)] bg-[var(--ant-color-primary-bg)]'
                        : 'border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] hover:border-[var(--ant-color-primary-border-hover)]'
                    }`}
                    onClick={() => {
                      setAdvanceMode(opt.value);
                      setDirty(true);
                    }}
                  >
                    <div className="font-semibold">{opt.title}</div>
                    <div className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 2. 员工垫付子卡（部分/全额显示，保留草稿） */}
            {advanceMode !== 'NONE' && (
              <div className="mb-4 rounded-lg border border-[var(--ant-color-success-border)] bg-[var(--ant-color-success-bg)] p-4">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ant-color-success-text-active)]">
                    {t('purchase.employeeAdvanceCard', '员工垫付信息')}
                  </span>
                  <span className="text-xs font-medium text-[var(--ant-color-success-text-active)]">
                    {t('purchase.employeeAdvanceBadge', '审批后自动生成报销单')}
                  </span>
                </div>
                <p className={`${styles.muted} mb-3`}>
                  {t(
                    'purchase.employeeAdvanceSubtitle',
                    '登记员工已实际支付的金额、时间与凭证，审批后自动生成报销单',
                  )}
                </p>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  <Field
                    label={t(
                      'purchase.employeeAdvanceAmount',
                      '员工实际垫付金额（CNY）',
                    )}
                    required
                  >
                    {(id) => (
                      <div>
                        <Input
                          id={id}
                          prefix={currencySymbol('CNY')}
                          inputMode="decimal"
                          readOnly={advanceMode === 'FULL'}
                          value={
                            advanceMode === 'FULL'
                              ? centsText(totalCents)
                              : partialAdvanceRaw
                          }
                          onChange={(e) => {
                            if (advanceMode === 'PARTIAL') {
                              setPartialAdvanceRaw(e.target.value);
                              setDirty(true);
                            }
                          }}
                        />
                        <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                          {advanceMode === 'FULL'
                            ? t(
                                'purchase.advanceFullReadonlyHint',
                                '全额垫付自动等于采购总额',
                              )
                            : t(
                                'purchase.advancePartialHint',
                                '须大于 0 且小于采购总额，剩余部分自动计为公司直付',
                              )}
                        </div>
                      </div>
                    )}
                  </Field>

                  <Field
                    label={t('purchase.advanceEmployee', '实际垫付员工')}
                    required
                  >
                    {(id) => (
                      <Select
                        id={id}
                        showSearch={{ optionFilterProp: 'label' }}
                        value={employeeId || undefined}
                        options={employeeOptions}
                        onChange={(v) => {
                          setEmployeeId(v);
                          setDirty(true);
                        }}
                      />
                    )}
                  </Field>

                  <Field
                    label={t('purchase.advanceTime', '实际垫付时间')}
                    required
                  >
                    {(id) => (
                      <DatePicker
                        id={id}
                        showTime
                        className="w-full"
                        value={advancedAt}
                        disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                        onChange={(v) => {
                          setAdvancedAt(v);
                          setDirty(true);
                        }}
                      />
                    )}
                  </Field>
                </div>
                <div className="mt-3">
                  <Field
                    label={t('purchase.advanceVoucher', '员工垫付凭证')}
                    required
                  >
                    {() => (
                      <VoucherUpload
                        model={PURCHASE_VOUCHER_MODEL}
                        files={advanceFiles}
                        onChange={(files) => {
                          setAdvanceFiles(files);
                          setDirty(true);
                        }}
                      />
                    )}
                  </Field>
                </div>
              </div>
            )}

            {/* 3. 公司直付供应商子卡（不垫付/部分垫付显示） */}
            {advanceMode !== 'FULL' && (
              <div className="mb-4 rounded-lg border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[var(--ant-color-primary-text)]">
                      {t('purchase.companyDirectCard', '公司直付供应商')}
                    </span>
                    <p className={`${styles.muted} mt-1`}>
                      {t(
                        'purchase.companyDirectSubtitle',
                        '剩余款项（采购总额 − 员工垫付）由公司按约定条件直接支付给供应商',
                      )}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[var(--ant-color-primary-text)]">
                    {t(
                      'purchase.companyDirectAmountLabelAuto',
                      '公司直付金额 · 自动计算（CNY）',
                    )}
                    ：
                    {split.directCents != null
                      ? cny(centsText(split.directCents))
                      : t('purchase.directWaitingCalc', '待计算')}
                  </span>
                </div>

                <div className="mb-2 text-xs font-medium text-[var(--ant-color-text)]">
                  {t('purchase.supplierPaymentTerm', '供应商付款约定')}
                </div>
                <div className="mb-3 grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        value: 'PREPAID' as const,
                        title: t('purchase.termPrepaid', '先付款后收货'),
                        hint: t(
                          'purchase.termPrepaidHint',
                          '业务审批通过后自动生成全款待付',
                        ),
                      },
                      {
                        value: 'ON_ACCEPTANCE' as const,
                        title: t('purchase.termOnAcceptance', '验收后付款'),
                        hint: t(
                          'purchase.termOnAcceptanceHint',
                          '审批及验收通过后自动生成全款待付',
                        ),
                      },
                      {
                        value: 'SPLIT' as const,
                        title: t('purchase.termSplit', '订金＋尾款'),
                        hint: t(
                          'purchase.termSplitHint',
                          '审批通过生成订金，验收通过生成尾款',
                        ),
                      },
                    ] as const
                  ).map((opt) => {
                    const active = paymentTerm === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={`cursor-pointer rounded-lg border p-3 text-left transition ${
                          active
                            ? 'border-[var(--ant-color-primary)] bg-[var(--ant-color-primary-bg)]'
                            : 'border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] hover:border-[var(--ant-color-primary-border-hover)]'
                        }`}
                        onClick={() => {
                          setPaymentTerm(opt.value);
                          setDirty(true);
                        }}
                      >
                        <div className="font-semibold">{opt.title}</div>
                        <div className="mt-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {paymentTerm === 'SPLIT' && (
                  <div className="mb-3 grid items-end gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
                    <div>
                      <Field
                        label={t('purchase.depositAmount', '订金金额（CNY）')}
                        required
                      >
                        {(id) => (
                          <Input
                            id={id}
                            prefix={currencySymbol('CNY')}
                            inputMode="decimal"
                            value={depositRaw}
                            onChange={(e) => {
                              setDepositRaw(e.target.value);
                              setDirty(true);
                            }}
                          />
                        )}
                      </Field>
                      <div className={`${styles.muted} mt-1`}>
                        {t(
                          'purchase.depositHint',
                          '须大于 0 且小于公司直付额，审批通过后生成',
                        )}
                      </div>
                    </div>
                    <span className="hidden pb-2 text-center font-semibold text-[var(--ant-color-text-tertiary)] lg:block">
                      +
                    </span>
                    <div className="rounded border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-3 py-2">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {t(
                          'purchase.balanceAmountAuto',
                          '尾款金额（验收后生成）（CNY）',
                        )}
                      </div>
                      <div className="font-semibold tabular-nums">
                        {split.balanceCents != null
                          ? cny(centsText(split.balanceCents))
                          : t('purchase.directWaitingCalc', '待计算')}
                      </div>
                    </div>
                    <span className="hidden pb-2 text-center font-semibold text-[var(--ant-color-text-tertiary)] lg:block">
                      =
                    </span>
                    <div className="rounded border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-3 py-2">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {t('purchase.directTotalLabel', '公司直付总额（CNY）')}
                      </div>
                      <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                        {split.directCents != null
                          ? cny(centsText(split.directCents))
                          : t('purchase.directWaitingCalc', '待计算')}
                      </div>
                    </div>
                  </div>
                )}

                <div className="rounded-lg border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] p-3">
                  <Checkbox
                    checked={invoiceRequired}
                    onChange={(e) => {
                      setInvoiceRequired(e.target.checked);
                      setDirty(true);
                    }}
                  >
                    <span className="text-sm font-medium">
                      {paymentTerm === 'SPLIT'
                        ? t(
                            'purchase.invoiceRequiredSplitLabel',
                            '尾款须票后付款（订金不等票）',
                          )
                        : t('purchase.invoiceRequiredLabel', '须票后付款')}
                    </span>
                  </Checkbox>
                  <div className="mt-1 pl-6 text-xs text-[var(--ant-color-text-secondary)]">
                    {t(
                      'purchase.invoiceRequiredHint',
                      '未勾选时发票可后补，不阻断已满足条件的付款。',
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 4. 拆分比例条 */}
            <div className="rounded-lg border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] p-3">
              <div className="mb-2 flex h-2.5 overflow-hidden rounded-full bg-black/5">
                {split.advancePercent > 0 && (
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${split.advancePercent}%` }}
                  />
                )}
                {split.directPercent > 0 && (
                  <div
                    className="bg-blue-500 transition-all"
                    style={{ width: `${split.directPercent}%` }}
                  />
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.splitSummaryTotal', '采购总额（CNY）')}
                  </div>
                  <div className="font-semibold tabular-nums">
                    {cny(centsText(totalCents))}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.splitTotalHint', '审批后锁定')} ·{' '}
                    {split.advancePercent}% / {split.directPercent}%
                  </div>
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                    <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                    {t('purchase.splitSummaryEmployee', '员工垫付（CNY）')}
                  </div>
                  <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
                    {split.advanceCents != null
                      ? cny(centsText(split.advanceCents))
                      : t('purchase.directWaitingCalc', '待计算')}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t(
                      'purchase.splitSummaryEmployeeHint',
                      '审批后自动生成报销单',
                    )}
                  </div>
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                    <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
                    {t('purchase.splitSummaryDirect', '公司直付（CNY）')}
                  </div>
                  <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                    {split.directCents != null
                      ? cny(centsText(split.directCents))
                      : t('purchase.directWaitingCalc', '待计算')}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t(
                      'purchase.splitSummaryDirectHint',
                      '按供应商付款约定生成待付',
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {error && <Alert showIcon type="error" title={error} />}
        </div>
      </Modal>

      {pickingOrder && (
        <OrderPickerModal
          currentOrderId={linkedOrderId}
          onCancel={() => {
            setPickingOrder(false);
            requestAnimationFrame(() => orderTriggerRef.current?.focus());
          }}
          onSelect={(selected) => {
            setPickingOrder(false);
            requestAnimationFrame(() => orderTriggerRef.current?.focus());
            const label = `${selected.orderNumber}${selected.customerName ? ` · ${selected.customerName}` : ''}`;
            confirmAndImportOrder(selected.id, label);
          }}
        />
      )}
    </>
  );
}
