import { CheckOutlined, PaperClipOutlined } from '@ant-design/icons';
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
import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Field } from '@/components/Field';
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
  calcPurchaseSplit,
  centsToNumber,
  detectAdvanceMode,
  evaluatePurchaseLine,
  validateChangePaidProtection,
} from '../shared/model';
import { formatPaidProtectionViolation } from '../shared/ui';
import OrderPickerModal from './OrderPickerModal';
import { PurchaseOrderBasicFields } from './PurchaseOrderBasicFields';
import {
  type DraftLine,
  PurchaseOrderItemsEditor,
} from './PurchaseOrderItemsEditor';
import { usePurchaseFormModalStyles } from './purchaseFormModal.style';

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
  const { styles, cx } = usePurchaseFormModalStyles();
  const { message, modal } = App.useApp();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const scopeKey = useUserScopeKey();
  const invoiceCheckId = useId();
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

  // 严格对照原型：只有全部采购项名称、数量与单价均填写完整且合法时才汇总采购总额，否则返回 null（不展示部分金额）。
  const itemsSummary = useMemo(() => {
    if (!lines.length) {
      return {
        totalCents: null as bigint | null,
        status: 'empty' as const,
        message: t(
          'purchase.splitPendingEmptyMsg',
          '请先选择关联订单或添加采购明细并填写单价。',
        ),
      };
    }
    if (lines.some((line) => !line.unitPrice.trim())) {
      return {
        totalCents: null,
        status: 'missing_price' as const,
        message: t(
          'purchase.splitPendingMissingPriceMsg',
          '请填写全部采购项的采购单价（CNY）后自动汇总金额。',
        ),
      };
    }
    let sum = 0n;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line.productName.trim()) {
        return {
          totalCents: null,
          status: 'missing_name' as const,
          message: t(
            'purchase.splitPendingMissingNameMsg',
            '第 {index} 项须填写采购项名称。',
            { index: i + 1 },
          ),
        };
      }
      const lineEval = evaluatePurchaseLine(line);
      if (!lineEval.ok) {
        return {
          totalCents: null,
          status: 'invalid' as const,
          message: t(
            'purchase.splitPendingInvalidItemMsg',
            '请检查采购明细的数量与单价格式后自动汇总金额。',
          ),
        };
      }
      sum += lineEval.amountCents;
    }
    if (sum <= 0n) {
      return {
        totalCents: null,
        status: 'invalid' as const,
        message: t('purchase.validationTotalPositive', '采购总额必须大于 0'),
      };
    }
    return {
      totalCents: sum,
      status: 'ready' as const,
      message: '',
    };
  }, [lines, t]);

  const totalCents = itemsSummary.totalCents;

  // 实时拆账与行内提示状态（严格对应原型 preview() 的全部状态机分支）
  const paymentPreview = useMemo(() => {
    if (totalCents == null) {
      return {
        kind: 'pending_items' as const,
        advanceCents: null as bigint | null,
        directCents: null as bigint | null,
        depositCents: null as bigint | null,
        balanceCents: null as bigint | null,
        advanceError: '',
        depositError: '',
        empPct: 0,
        compPct: 0,
      };
    }

    if (advanceMode === 'PARTIAL' && !partialAdvanceRaw.trim()) {
      return {
        kind: 'pending_advance' as const,
        advanceCents: null as bigint | null,
        directCents: null as bigint | null,
        depositCents: null as bigint | null,
        balanceCents: null as bigint | null,
        advanceError: '',
        depositError: '',
        empPct: 0,
        compPct: 0,
      };
    }

    const baseSplit = calcPurchaseSplit({
      totalCents,
      advanceMode,
      partialAdvanceRaw,
      paymentTerm,
      depositRaw,
    });

    if (advanceMode === 'PARTIAL') {
      const advRes = parseAmountResult(partialAdvanceRaw, { positive: true });
      if (
        advRes.value == null ||
        baseSplit.advanceCents == null ||
        baseSplit.advanceCents <= 0n ||
        baseSplit.advanceCents >= totalCents
      ) {
        return {
          kind: 'error_advance' as const,
          advanceCents: null as bigint | null,
          directCents: null as bigint | null,
          depositCents: null as bigint | null,
          balanceCents: null as bigint | null,
          advanceError: t(
            'purchase.validationAdvanceAmountInvalid',
            '部分垫付金额须大于 0 且严格小于采购总额',
          ),
          depositError: '',
          empPct: 0,
          compPct: 0,
        };
      }
    }

    const advanceCents = baseSplit.advanceCents ?? 0n;
    const directCents = totalCents - advanceCents;
    let depositError = '';
    if (
      advanceMode !== 'FULL' &&
      paymentTerm === 'SPLIT' &&
      depositRaw.trim()
    ) {
      const depRes = parseAmountResult(depositRaw, { positive: true });
      if (
        depRes.value == null ||
        baseSplit.depositCents == null ||
        baseSplit.depositCents <= 0n ||
        baseSplit.depositCents >= directCents
      ) {
        depositError = t(
          'purchase.validationDepositInvalid',
          '订金金额须大于 0 且严格小于公司直付金额',
        );
      }
    }

    const empPct =
      totalCents > 0n ? Number((advanceCents * 1000n) / totalCents) / 10 : 0;
    const compPct = Math.max(0, Number((100 - empPct).toFixed(1)));

    return {
      kind: depositError ? ('error_deposit' as const) : ('ok' as const),
      advanceCents,
      directCents,
      depositCents: depositError ? null : baseSplit.depositCents,
      balanceCents: depositError ? null : baseSplit.balanceCents,
      advanceError: '',
      depositError,
      empPct,
      compPct,
    };
  }, [advanceMode, depositRaw, partialAdvanceRaw, paymentTerm, t, totalCents]);

  // C4 变更实时检查已实付保护
  const paidViolations = useMemo(() => {
    if (mode !== 'change' || !baseRev || !order) return [];
    if (
      paymentPreview.advanceCents == null ||
      paymentPreview.directCents == null
    ) {
      return [];
    }
    return validateChangePaidProtection({
      currentRevision: baseRev,
      payments: order.payments ?? [],
      nextSupplierId: supplierId || baseRev.supplierId,
      nextAdvanceCents: paymentPreview.advanceCents,
      nextDirectCents: paymentPreview.directCents,
      nextEmployeeId: advanceMode === 'NONE' ? null : employeeId || null,
      nextPaymentTerm: advanceMode === 'FULL' ? null : paymentTerm,
      nextDepositCents:
        advanceMode === 'FULL'
          ? 0n
          : paymentTerm === 'SPLIT'
            ? paymentPreview.depositCents
            : 0n,
      nextBalanceCents:
        advanceMode === 'FULL'
          ? 0n
          : paymentTerm === 'SPLIT'
            ? paymentPreview.balanceCents
            : 0n,
    });
  }, [
    advanceMode,
    baseRev,
    employeeId,
    mode,
    order,
    paymentPreview.advanceCents,
    paymentPreview.balanceCents,
    paymentPreview.depositCents,
    paymentPreview.directCents,
    paymentTerm,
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
    if (lines.length === 0) {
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
      const lineEval = evaluatePurchaseLine(line);
      if (!lineEval.ok) {
        if (lineEval.reason === 'qty_scale') {
          setError(
            t(
              'purchase.validationItemQtyScale',
              '第 {index} 行数量最多允许 {scale} 位小数，禁止自动舍入',
              {
                index: idx,
                scale: lineEval.maxScale,
              },
            ),
          );
        } else if (lineEval.reason === 'qty_invalid') {
          setError(
            t(
              'purchase.validationItemQtyInvalid',
              '第 {index} 行数量必须大于 0',
              { index: idx },
            ),
          );
        } else {
          setError(
            t(
              'purchase.validationItemPriceInvalid',
              '第 {index} 行采购单价须为不小于 0 且最多 2 位小数的金额',
              { index: idx },
            ),
          );
        }
        return null;
      }
      computedTotal += lineEval.amountCents;
      builtItems.push({
        orderItemId: line.orderItemId ?? null,
        snapshotId: line.snapshotId ?? null,
        productName: line.productName.trim(),
        specification: cleanInput(line.specification) ?? null,
        unitName: cleanInput(line.unitName) ?? null,
        quantityScale: line.quantityScale ?? null,
        quantity: lineEval.quantity,
        unitPrice: lineEval.unitPrice,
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
        paymentPreview.advanceCents == null ||
        paymentPreview.advanceCents <= 0n ||
        paymentPreview.advanceCents >= computedTotal
      ) {
        setError(
          t(
            'purchase.validationAdvanceAmountInvalid',
            '部分垫付金额须大于 0 且严格小于采购总额',
          ),
        );
        return null;
      }
      advanceCentsVal = paymentPreview.advanceCents;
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
          paymentPreview.depositCents == null ||
          paymentPreview.depositCents <= 0n ||
          paymentPreview.depositCents >= directCentsVal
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

  const advanceVoucherReady = uploadsReady(advanceFiles);

  const paymentTermLabel =
    paymentTerm === 'PREPAID'
      ? t('purchase.termPrepaid', '先付款后收货')
      : paymentTerm === 'ON_ACCEPTANCE'
        ? t('purchase.termOnAcceptance', '验收后付款')
        : t('purchase.termSplit', '订金＋尾款');

  const depositSummaryText =
    advanceMode !== 'FULL' &&
    paymentTerm === 'SPLIT' &&
    paymentPreview.depositCents != null &&
    paymentPreview.balanceCents != null
      ? t(
          'purchase.splitSummaryDirectDepositHint',
          '含订金 {deposit} + 尾款 {balance}',
          {
            deposit: cny(centsText(paymentPreview.depositCents)),
            balance: cny(centsText(paymentPreview.balanceCents)),
          },
        )
      : '';

  const companyReadout =
    paymentPreview.kind === 'error_advance'
      ? {
          text: t('purchase.directNeedCheck', '待核对'),
          empty: true,
        }
      : paymentPreview.directCents != null
        ? {
            text: cny(centsText(paymentPreview.directCents)),
            empty: false,
          }
        : {
            text: t('purchase.directWaitingCalc', '待计算'),
            empty: true,
          };

  const balanceReadout =
    paymentPreview.kind === 'pending_items' ||
    paymentPreview.kind === 'pending_advance'
      ? t('purchase.directWaitingCalc', '待计算')
      : paymentPreview.kind === 'error_advance'
        ? t('purchase.directNeedCheck', '待核对')
        : paymentPreview.depositError
          ? t('purchase.depositAmountError', '金额有误')
          : paymentPreview.balanceCents != null
            ? cny(centsText(paymentPreview.balanceCents))
            : t('purchase.depositWaitingInput', '待填写订金');

  const depositHintText = paymentPreview.depositError
    ? paymentPreview.depositError
    : paymentPreview.depositCents != null && paymentPreview.balanceCents != null
      ? t(
          'purchase.depositScheduleHint',
          '审批后付订金 {deposit}，验收后付尾款 {balance}',
          {
            deposit: cny(centsText(paymentPreview.depositCents)),
            balance: cny(centsText(paymentPreview.balanceCents)),
          },
        )
      : paymentPreview.directCents != null
        ? t(
            'purchase.depositRangeHint',
            '须大于 0 且小于 {amount}，审批通过后生成订金付款单',
            { amount: cny(centsText(paymentPreview.directCents)) },
          )
        : t(
            'purchase.depositHint',
            '须大于 0 且小于公司直付额，审批通过后生成',
          );

  const employeeAmountHint = paymentPreview.advanceError
    ? paymentPreview.advanceError
    : advanceMode === 'FULL'
      ? t(
          'purchase.advanceFullReadonlyHint',
          '全额垫付自动等于采购总额，审批后生成全额报销单',
        )
      : totalCents == null
        ? t('purchase.advancePartialHint', '审批通过后按此金额锁定报销')
        : paymentPreview.kind === 'pending_advance'
          ? t(
              'purchase.advancePartialRangeHint',
              '请输入大于 0 且小于 {total} 的已垫付金额',
              { total: cny(centsText(totalCents)) },
            )
          : paymentPreview.directCents != null
            ? t(
                'purchase.advancePartialRemainHint',
                '剩余 {amount} 将由公司直接支付供应商',
                { amount: cny(centsText(paymentPreview.directCents)) },
              )
            : t('purchase.advancePartialHint', '审批通过后按此金额锁定报销');

  // 底部实时摘要（对齐原型场景 A / B / C）
  let footerSummaryNode: ReactNode;
  if (paymentPreview.kind === 'pending_items') {
    footerSummaryNode = <span>{itemsSummary.message}</span>;
  } else if (paymentPreview.kind === 'pending_advance' && totalCents != null) {
    footerSummaryNode = (
      <>
        <strong>
          {t('purchase.footerTotalShort', '总额 {total}', {
            total: cny(centsText(totalCents)),
          })}
        </strong>
        <span>{t('purchase.footerWaitingAdvance', '待填写员工垫付金额')}</span>
      </>
    );
  } else if (paymentPreview.kind === 'error_advance' && totalCents != null) {
    footerSummaryNode = (
      <>
        <strong>
          {t('purchase.footerTotalShort', '总额 {total}', {
            total: cny(centsText(totalCents)),
          })}
        </strong>
        <span className={styles.footerErr}>{paymentPreview.advanceError}</span>
      </>
    );
  } else if (paymentPreview.kind === 'error_deposit' && totalCents != null) {
    footerSummaryNode = (
      <>
        <strong>
          {t('purchase.footerTotalShort', '总额 {total}', {
            total: cny(centsText(totalCents)),
          })}
        </strong>
        <span className={styles.footerErr}>{paymentPreview.depositError}</span>
      </>
    );
  } else if (
    totalCents != null &&
    paymentPreview.advanceCents != null &&
    paymentPreview.directCents != null
  ) {
    footerSummaryNode = (
      <>
        <strong>
          {t('purchase.footerTotalFull', '采购总额 {total}', {
            total: cny(centsText(totalCents)),
          })}
        </strong>
        <span className={styles.footerSep} aria-hidden="true">
          ·
        </span>
        <span>
          {t('purchase.footerEmployeePart', '员工垫付 {amount}', {
            amount: cny(centsText(paymentPreview.advanceCents)),
          })}
        </span>
        <span className={styles.footerSep} aria-hidden="true">
          +
        </span>
        <span>
          {t('purchase.footerDirectPart', '公司直付 {amount}', {
            amount: cny(centsText(paymentPreview.directCents)),
          })}
          {depositSummaryText ? `（${depositSummaryText}）` : ''}
        </span>
      </>
    );
  }

  return (
    <>
      <Modal
        open
        centered
        destroyOnHidden
        keyboard={!pickingOrder}
        width="min(1280px, calc(100vw - 48px))"
        classNames={{
          mask: styles.modalMask,
          root: styles.modalRoot,
          container: styles.modalContainer,
          header: styles.modalHeader,
          body: styles.modalBody,
          footer: styles.modalFooter,
          close: styles.modalClose,
        }}
        title={
          <div className={styles.modalHeadCopy}>
            <h2 className={styles.modalTitleText}>{modalTitle}</h2>
            <p className={styles.modalSubtitleText}>
              {mode === 'change'
                ? t(
                    'purchase.formSubtitleChange',
                    '调整审批已生效的采购明细、金额或付款约定，提交后需重新审批。',
                  )
                : t(
                    'purchase.formSubtitleCreate',
                    '业务审批只在采购单完成一次；审批通过后明细与拆分自动锁定。',
                  )}
            </p>
          </div>
        }
        onCancel={close}
        footer={
          <>
            {error && (
              <div className={styles.modalErrorBar} role="alert">
                {error}
              </div>
            )}
            <div className={styles.modalFooterRow}>
              <div className={styles.footerSummary} aria-live="polite">
                {footerSummaryNode}
              </div>
              <div className={styles.footerActions}>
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
                    submitMutation.mutate(
                      mode === 'change' ? 'change' : 'submit',
                    )
                  }
                >
                  {mode === 'change'
                    ? t('purchase.submitChange', '提交变更审批')
                    : t('purchase.submitApproval', '提交采购审批')}
                </Button>
              </div>
            </div>
          </>
        }
      >
        <div className={styles.formStack} inert={busy}>
          {/* C4 变更说明卡 */}
          {mode === 'change' && (
            <section
              className={cx(styles.card, styles.changeCard)}
              aria-labelledby="po-change-title"
            >
              <header className={styles.cardHead}>
                <div className={styles.cardTitleWrap}>
                  <span
                    className={cx(styles.stepBadge, styles.stepBadgeWarn)}
                    aria-hidden="true"
                  >
                    {t('purchase.changeStepBadge', '变')}
                  </span>
                  <div>
                    <h3 id="po-change-title" className={styles.cardTitle}>
                      {t('purchase.changeSectionTitle', '采购变更说明')}
                    </h3>
                    <p className={styles.cardSubtitle}>
                      {t(
                        'purchase.changeSectionSubtitle',
                        '原采购单 {number}（原总额 {amount}）。变更审批通过前将暂停下游执行，已实付金额与记录保持不变。',
                        {
                          number:
                            order?.purchaseNumber ||
                            t('purchase.unnumberedDraft', '未编号草稿'),
                          amount: cny(baseRev?.totalAmount),
                        },
                      )}
                    </p>
                  </div>
                </div>
              </header>
              <div className={styles.cardBody}>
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
              </div>
            </section>
          )}

          {/* 卡片 1：基本信息 */}
          <PurchaseOrderBasicFields
            mode={mode}
            orderNumber={order?.purchaseNumber ?? undefined}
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
          <section className={styles.card} aria-labelledby="po-payment-title">
            <header className={styles.cardHead}>
              <div className={styles.cardTitleWrap}>
                <span className={styles.stepBadge} aria-hidden="true">
                  3
                </span>
                <div>
                  <h3 id="po-payment-title" className={styles.cardTitle}>
                    {t('purchase.paymentPlanCard', '付款安排')}
                  </h3>
                  <p className={styles.cardSubtitle}>
                    {t(
                      'purchase.paymentPlanSubtitle',
                      '先确认员工垫付方式，再安排公司付款条件；审批后自动锁定，下游不重复业务审批',
                    )}
                  </p>
                </div>
              </div>
            </header>

            <div className={cx(styles.cardBody, styles.paymentBody)}>
              {/* 1. 员工垫付方式三态单选卡片 */}
              <fieldset className={styles.choiceGroup}>
                <legend>
                  {t('purchase.advanceModeLabel', '员工垫付方式')}
                  <span className={styles.requiredMark} aria-hidden="true">
                    *
                  </span>
                </legend>
                <div className={styles.choiceGrid}>
                  {(
                    [
                      {
                        value: 'NONE' as const,
                        title: t('purchase.advanceNone', '不垫付'),
                        desc: t(
                          'purchase.advanceNoneDesc',
                          '公司全额直付供应商',
                        ),
                      },
                      {
                        value: 'PARTIAL' as const,
                        title: t('purchase.advancePartial', '部分垫付'),
                        desc: t(
                          'purchase.advancePartialDesc',
                          '员工先付部分，余款公司直付',
                        ),
                      },
                      {
                        value: 'FULL' as const,
                        title: t('purchase.advanceFull', '全额垫付'),
                        desc: t(
                          'purchase.advanceFullDesc',
                          '员工已全额支付，审批后报销',
                        ),
                      },
                    ] as const
                  ).map((opt) => {
                    const checked = advanceMode === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={cx(
                          styles.choiceCard,
                          checked && styles.choiceCardChecked,
                        )}
                      >
                        <input
                          type="radio"
                          name="purchaseAdvanceMode"
                          value={opt.value}
                          checked={checked}
                          onChange={() => {
                            setAdvanceMode(opt.value);
                            setDirty(true);
                          }}
                        />
                        <span
                          className={cx(
                            styles.choiceRadio,
                            checked && styles.choiceRadioChecked,
                          )}
                          aria-hidden="true"
                        />
                        <span className={styles.choiceCopy}>
                          <strong
                            className={
                              checked ? styles.choiceTitleChecked : undefined
                            }
                          >
                            {opt.title}
                          </strong>
                          <small>{opt.desc}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* 2. 员工垫付子卡（部分/全额显示，切换保留草稿） */}
              {advanceMode !== 'NONE' && (
                <section
                  className={styles.subcard}
                  aria-labelledby="po-employee-title"
                >
                  <header className={styles.subhead}>
                    <div>
                      <h4 id="po-employee-title">
                        {t('purchase.employeeAdvanceCard', '员工垫付信息')}
                      </h4>
                      <p>
                        {t(
                          'purchase.employeeAdvanceSubtitle',
                          '登记员工已实际支付的金额、时间与凭证，审批后自动生成报销单',
                        )}
                      </p>
                    </div>
                    <span className={styles.softBadge}>
                      {advanceMode === 'FULL'
                        ? t(
                            'purchase.employeeAdvanceBadgeFull',
                            '自动等于采购总额',
                          )
                        : t(
                            'purchase.employeeAdvanceBadge',
                            '审批后自动生成报销单',
                          )}
                    </span>
                  </header>

                  <div className={styles.empGrid}>
                    <div className={styles.fieldBlock}>
                      <Field
                        label={t(
                          'purchase.employeeAdvanceAmount',
                          '员工实际垫付金额（CNY）',
                        )}
                        required
                      >
                        {(id) => (
                          <div
                            className={styles.moneyEntry}
                            data-readonly={advanceMode === 'FULL'}
                            data-invalid={Boolean(paymentPreview.advanceError)}
                          >
                            <span
                              className={styles.moneyPrefix}
                              aria-hidden="true"
                            >
                              {currencySymbol('CNY')}
                            </span>
                            <Input
                              id={id}
                              variant="borderless"
                              inputMode="decimal"
                              readOnly={advanceMode === 'FULL'}
                              placeholder={t(
                                'purchase.employeeAdvanceAmountPlaceholder',
                                '输入已实际垫付金额',
                              )}
                              value={
                                advanceMode === 'FULL'
                                  ? totalCents != null
                                    ? centsText(totalCents)
                                    : ''
                                  : partialAdvanceRaw
                              }
                              onChange={(e) => {
                                if (advanceMode === 'PARTIAL') {
                                  setPartialAdvanceRaw(e.target.value);
                                  setDirty(true);
                                }
                              }}
                            />
                          </div>
                        )}
                      </Field>
                      <p
                        className={cx(
                          styles.fieldHint,
                          paymentPreview.advanceError && styles.fieldHintErr,
                        )}
                      >
                        {employeeAmountHint}
                      </p>
                    </div>

                    <Field
                      label={t('purchase.advanceEmployee', '实际垫付员工')}
                      required
                    >
                      {(id) => (
                        <Select
                          id={id}
                          showSearch={{ optionFilterProp: 'label' }}
                          placeholder={t(
                            'purchase.advanceEmployeePlaceholder',
                            '请选择实际垫付员工',
                          )}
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
                          placeholder={t(
                            'purchase.advanceTimePlaceholder',
                            '请选择实际垫付时间',
                          )}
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

                  <div
                    className={cx(
                      styles.proofCard,
                      advanceVoucherReady && styles.proofCardReady,
                    )}
                  >
                    <div className={styles.proofLead}>
                      <span
                        className={cx(
                          styles.proofIcon,
                          advanceVoucherReady && styles.proofIconReady,
                        )}
                        aria-hidden="true"
                      >
                        {advanceVoucherReady ? (
                          <CheckOutlined />
                        ) : (
                          <PaperClipOutlined />
                        )}
                      </span>
                      <div className={styles.proofCopy}>
                        <strong>
                          {t('purchase.advanceVoucher', '员工垫付凭证')}
                          <span
                            className={styles.requiredMark}
                            aria-hidden="true"
                          >
                            *
                          </span>
                        </strong>
                        <p
                          className={
                            advanceVoucherReady
                              ? styles.proofTextReady
                              : undefined
                          }
                        >
                          {advanceVoucherReady
                            ? t(
                                'purchase.vouchersUploadedSummary',
                                '已上传 {count} 份员工垫付凭证',
                                { count: advanceFiles.length },
                              )
                            : t(
                                'purchase.advanceVoucherEmpty',
                                '尚未添加员工实际付款凭证',
                              )}
                        </p>
                        <small>
                          {t(
                            'purchase.advanceVoucherHint',
                            '支持图片或 PDF 文件；审批后用于财务报销核对。',
                          )}
                        </small>
                      </div>
                    </div>
                    <div className={styles.proofUploadWrap}>
                      <VoucherUpload
                        model={PURCHASE_VOUCHER_MODEL}
                        files={advanceFiles}
                        onChange={(files) => {
                          setAdvanceFiles(files);
                          setDirty(true);
                        }}
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* 3. 公司直付供应商子卡（不垫付/部分垫付显示） */}
              {advanceMode !== 'FULL' && (
                <section
                  className={styles.subcard}
                  aria-labelledby="po-company-title"
                >
                  <header className={cx(styles.subhead, styles.companyHead)}>
                    <div>
                      <h4 id="po-company-title">
                        {t('purchase.companyDirectCard', '公司直付供应商')}
                      </h4>
                      <p>
                        {t(
                          'purchase.companyDirectSubtitle',
                          '剩余款项（采购总额 − 员工垫付）由公司按约定条件直接支付给供应商',
                        )}
                      </p>
                    </div>
                    <div className={styles.readout}>
                      <span className={styles.readoutLabel}>
                        {t(
                          'purchase.companyDirectAmountLabelAuto',
                          '公司直付金额（CNY） · 自动计算',
                        )}
                      </span>
                      <strong
                        className={cx(
                          styles.readoutValue,
                          companyReadout.empty && styles.readoutValueEmpty,
                        )}
                      >
                        {companyReadout.text}
                      </strong>
                    </div>
                  </header>

                  <fieldset className={styles.choiceGroup}>
                    <legend>
                      {t('purchase.supplierPaymentTerm', '供应商付款约定')}
                      <span className={styles.requiredMark} aria-hidden="true">
                        *
                      </span>
                    </legend>
                    <div className={styles.choiceGrid}>
                      {(
                        [
                          {
                            value: 'PREPAID' as const,
                            title: t('purchase.termPrepaid', '先付款后收货'),
                            hint: t(
                              'purchase.termPrepaidShortHint',
                              '审批通过后生成全款',
                            ),
                          },
                          {
                            value: 'ON_ACCEPTANCE' as const,
                            title: t('purchase.termOnAcceptance', '验收后付款'),
                            hint: t(
                              'purchase.termOnAcceptanceShortHint',
                              '验收通过后生成全款',
                            ),
                          },
                          {
                            value: 'SPLIT' as const,
                            title: t('purchase.termSplit', '订金＋尾款'),
                            hint: t(
                              'purchase.termSplitShortHint',
                              '审批付订金 · 验收付尾款',
                            ),
                          },
                        ] as const
                      ).map((opt) => {
                        const checked = paymentTerm === opt.value;
                        return (
                          <label
                            key={opt.value}
                            className={cx(
                              styles.choiceCard,
                              checked && styles.choiceCardChecked,
                            )}
                          >
                            <input
                              type="radio"
                              name="purchasePaymentTerm"
                              value={opt.value}
                              checked={checked}
                              onChange={() => {
                                setPaymentTerm(opt.value);
                                setDirty(true);
                              }}
                            />
                            <span
                              className={cx(
                                styles.choiceRadio,
                                checked && styles.choiceRadioChecked,
                              )}
                              aria-hidden="true"
                            />
                            <span className={styles.choiceCopy}>
                              <strong
                                className={
                                  checked
                                    ? styles.choiceTitleChecked
                                    : undefined
                                }
                              >
                                {opt.title}
                              </strong>
                              <small>{opt.hint}</small>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  {paymentTerm === 'SPLIT' && (
                    <div className={styles.depositBox}>
                      <div className={styles.fieldBlock}>
                        <Field
                          label={t('purchase.depositAmount', '订金金额（CNY）')}
                          required
                        >
                          {(id) => (
                            <div
                              className={styles.moneyEntry}
                              data-invalid={Boolean(
                                paymentPreview.depositError,
                              )}
                            >
                              <span
                                className={styles.moneyPrefix}
                                aria-hidden="true"
                              >
                                {currencySymbol('CNY')}
                              </span>
                              <Input
                                id={id}
                                variant="borderless"
                                inputMode="decimal"
                                placeholder={t(
                                  'purchase.depositAmountPlaceholder',
                                  '输入订金金额',
                                )}
                                value={depositRaw}
                                onChange={(e) => {
                                  setDepositRaw(e.target.value);
                                  setDirty(true);
                                }}
                              />
                            </div>
                          )}
                        </Field>
                        <p
                          className={cx(
                            styles.fieldHint,
                            paymentPreview.depositError && styles.fieldHintErr,
                          )}
                        >
                          {depositHintText}
                        </p>
                      </div>

                      <span className={styles.depositOp} aria-hidden="true">
                        +
                      </span>

                      <div className={styles.calcPill}>
                        <span>
                          {t(
                            'purchase.balanceAmountAuto',
                            '尾款金额（CNY · 验收后生成）',
                          )}
                        </span>
                        <strong>{balanceReadout}</strong>
                      </div>

                      <span className={styles.depositOp} aria-hidden="true">
                        =
                      </span>

                      <div
                        className={cx(styles.calcPill, styles.calcPillTotal)}
                      >
                        <span>
                          {t(
                            'purchase.directTotalLabel',
                            '公司直付总额（CNY）',
                          )}
                        </span>
                        <strong>{companyReadout.text}</strong>
                      </div>
                    </div>
                  )}

                  <label
                    htmlFor={invoiceCheckId}
                    className={cx(
                      styles.checkCard,
                      invoiceRequired && styles.checkCardChecked,
                    )}
                  >
                    <Checkbox
                      id={invoiceCheckId}
                      checked={invoiceRequired}
                      onChange={(e) => {
                        setInvoiceRequired(e.target.checked);
                        setDirty(true);
                      }}
                    />
                    <span className={styles.checkCopy}>
                      <strong>
                        {paymentTerm === 'SPLIT'
                          ? t(
                              'purchase.invoiceRequiredSplitLabel',
                              '尾款须票后付款（订金不等票）',
                            )
                          : t('purchase.invoiceRequiredLabel', '须票后付款')}
                      </strong>
                      <small>
                        {paymentTerm === 'SPLIT'
                          ? t(
                              'purchase.invoiceRequiredSplitHint',
                              '订金在审批通过后即可支付；勾选后，尾款须验收通过且核对发票一致后才生成。',
                            )
                          : t(
                              'purchase.invoiceRequiredHint',
                              '未勾选时发票可后补，不阻断已满足条件的付款。',
                            )}
                      </small>
                    </span>
                  </label>
                </section>
              )}

              {/* 4. 拆分比例与实时汇总卡 */}
              <div
                className={cx(
                  styles.splitCard,
                  paymentPreview.kind === 'ok' && styles.splitCardOk,
                  (paymentPreview.kind === 'error_advance' ||
                    paymentPreview.kind === 'error_deposit') &&
                    styles.splitCardError,
                )}
                role="status"
                aria-live="polite"
              >
                {paymentPreview.kind === 'pending_items' ? (
                  <div className={styles.splitMsg}>
                    <strong>
                      {t('purchase.splitPendingTitle', '待完善采购明细')}
                    </strong>
                    <span>{itemsSummary.message}</span>
                  </div>
                ) : paymentPreview.kind === 'pending_advance' &&
                  totalCents != null ? (
                  <div className={styles.splitMsg}>
                    <strong>
                      {t(
                        'purchase.splitPendingAdvanceTitle',
                        '采购总额 {total}',
                        {
                          total: cny(centsText(totalCents)),
                        },
                      )}
                    </strong>
                    <span>
                      {t(
                        'purchase.splitPendingAdvanceMsg',
                        '请先填写员工实际垫付金额，系统将自动计算公司直付供应商金额。',
                      )}
                    </span>
                  </div>
                ) : paymentPreview.kind === 'error_advance' ? (
                  <div className={cx(styles.splitMsg, styles.splitMsgError)}>
                    <strong>
                      {t(
                        'purchase.splitErrorAdvanceTitle',
                        '垫付拆分校验未通过',
                      )}
                    </strong>
                    <span>{paymentPreview.advanceError}</span>
                  </div>
                ) : (
                  totalCents != null &&
                  paymentPreview.advanceCents != null &&
                  paymentPreview.directCents != null && (
                    <>
                      <div className={styles.splitBar} aria-hidden="true">
                        {paymentPreview.empPct > 0 && (
                          <span
                            className={styles.splitBarEmp}
                            style={{ width: `${paymentPreview.empPct}%` }}
                          />
                        )}
                        {paymentPreview.compPct > 0 && (
                          <span
                            className={styles.splitBarComp}
                            style={{ width: `${paymentPreview.compPct}%` }}
                          />
                        )}
                      </div>
                      <div className={styles.splitMetrics}>
                        <div className={styles.splitMetric}>
                          <span>
                            {t('purchase.splitSummaryTotal', '采购总额（CNY）')}
                          </span>
                          <strong>{cny(centsText(totalCents))}</strong>
                          <small>
                            {t(
                              'purchase.splitTotalHint',
                              '审批后总额与拆分锁定',
                            )}
                          </small>
                        </div>
                        <div className={styles.splitMetric}>
                          <span>
                            <i
                              className={cx(styles.dot, styles.dotEmp)}
                              aria-hidden="true"
                            />
                            {t(
                              'purchase.splitSummaryEmployee',
                              '员工垫付（CNY）',
                            )}
                          </span>
                          <strong>
                            {cny(centsText(paymentPreview.advanceCents))}
                          </strong>
                          <small>
                            {paymentPreview.advanceCents > 0n
                              ? t(
                                  'purchase.splitSummaryEmployeeRatioHint',
                                  '占比 {percent}% · 审批后报销',
                                  { percent: paymentPreview.empPct },
                                )
                              : t(
                                  'purchase.splitSummaryEmployeeNoneHint',
                                  '无员工垫付',
                                )}
                          </small>
                        </div>
                        <div className={styles.splitMetric}>
                          <span>
                            <i
                              className={cx(styles.dot, styles.dotComp)}
                              aria-hidden="true"
                            />
                            {t(
                              'purchase.splitSummaryDirect',
                              '公司直付供应商（CNY）',
                            )}
                          </span>
                          <strong>
                            {cny(centsText(paymentPreview.directCents))}
                          </strong>
                          <small>
                            {paymentPreview.directCents > 0n ? (
                              paymentPreview.depositError ? (
                                <span className={styles.inlineErr}>
                                  {paymentPreview.depositError}
                                </span>
                              ) : depositSummaryText ? (
                                depositSummaryText
                              ) : (
                                t(
                                  'purchase.splitSummaryDirectRatioHint',
                                  '占比 {percent}% · {term}',
                                  {
                                    percent: paymentPreview.compPct,
                                    term: paymentTermLabel,
                                  },
                                )
                              )
                            ) : (
                              t(
                                'purchase.splitSummaryDirectNoneHint',
                                '无需公司直付',
                              )
                            )}
                          </small>
                        </div>
                      </div>
                    </>
                  )
                )}
              </div>
            </div>
          </section>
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
            if (
              linkedOrderId != null &&
              String(selected.id) === String(linkedOrderId)
            ) {
              return;
            }
            const label = `${selected.orderNumber}${selected.customerName ? ` · ${selected.customerName}` : ''}`;
            confirmAndImportOrder(selected.id, label);
          }}
        />
      )}
    </>
  );
}
