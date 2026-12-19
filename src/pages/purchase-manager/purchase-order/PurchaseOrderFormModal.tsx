import {
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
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
  Tag,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import {
  centsText,
  cleanInput,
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
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  Field,
  GridTable,
} from '@/pages/sales-manager/shared/ui';
import {
  listPurchaseOrderSourceItems,
  savePurchaseDraft,
  submitPurchaseChange,
  submitPurchaseOrder,
} from '@/services/purchase/purchaseOrder';
import { listSupplierOptions } from '@/services/purchase/supplier';
import { PURCHASE_VOUCHER_MODEL } from '@/services/system/attachment';
import { findUsersByPage } from '@/services/user/user';
import {
  type AdvanceMode,
  calcLineAmountCents,
  calcPurchaseSplit,
  centsToNumber,
  detectAdvanceMode,
  validateChangePaidProtection,
  validateQuantity,
} from '../shared/model';
import { stageLabelKey, usePurchaseText } from '../shared/ui';
import OrderPickerModal from './OrderPickerModal';

type DraftLine = {
  key: string;
  orderItemId?: Purchase.Id | null;
  snapshotId?: Purchase.Id | null;
  productName: string;
  specification: string;
  unitName: string;
  quantityScale?: number | null;
  quantity: string;
  unitPrice: string;
  remark: string;
};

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
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;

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
    queryKey: ['supplier-options'],
    queryFn: listSupplierOptions,
    retry: false,
  });

  const usersQuery = useQuery({
    queryKey: ['purchase-employee-options'],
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
        message.error(errorMessage(cause, p('actionFailed')));
      })
      .finally(() => setImportingItems(false));
  }, [message, mode, p, presetOrder?.id]);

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
        label: `${baseRev.supplierName}${p('supplierDisabledRetain')}`,
      });
    }
    return list;
  }, [baseRev?.supplierId, baseRev?.supplierName, p, suppliersQuery.data]);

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

  const formatViolation = (
    v: ReturnType<typeof validateChangePaidProtection>[number],
  ) => {
    if (v.code === 'ADVANCE_LOWER') {
      return p('paidProtectionAdvanceLower', {
        next: cny(v.next),
        paid: cny(v.paid),
      });
    }
    if (v.code === 'DIRECT_LOWER') {
      return p('paidProtectionDirectLower', {
        next: cny(v.next),
        paid: cny(v.paid),
      });
    }
    if (v.code === 'EMPLOYEE_CHANGED')
      return p('paidProtectionEmployeeChanged');
    if (v.code === 'SUPPLIER_CHANGED')
      return p('paidProtectionSupplierChanged');
    if (v.code === 'TERM_CHANGED') return p('paidProtectionTermChanged');
    return p('paidProtectionStageLower', {
      stage: p(stageLabelKey(v.stage)),
      next: cny(v.next),
      paid: cny(v.paid),
    });
  };

  const runImportFromOrder = async (orderId: Purchase.Id, label?: string) => {
    setImportingItems(true);
    try {
      const sourceItems = await listPurchaseOrderSourceItems(orderId);
      setLinkedOrderId(orderId);
      if (label !== undefined) setLinkedOrderLabel(label);
      setLines(fromOrderSourceItems(sourceItems));
      setDirty(true);
    } catch (cause) {
      message.error(errorMessage(cause, p('actionFailed')));
    } finally {
      setImportingItems(false);
    }
  };

  const confirmAndImportOrder = (orderId: Purchase.Id, label?: string) => {
    const hasContent = lines.some(
      (line) =>
        line.productName.trim() ||
        line.quantity.trim() ||
        line.unitPrice.trim(),
    );
    if (!hasContent) {
      void runImportFromOrder(orderId, label);
      return;
    }
    modal.confirm({
      title: p('overwriteItemsTitle'),
      content: p('overwriteItemsHint'),
      okText: p('confirm'),
      cancelText: p('cancel'),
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
      setError(p('changeReasonRequired'));
      return null;
    }
    if (!supplierId) {
      setError(p('validationSupplierRequired'));
      return null;
    }
    if (!businessDate) {
      setError(p('validationBusinessDateRequired'));
      return null;
    }
    if (!lines.length) {
      setError(p('validationItemsRequired'));
      return null;
    }

    const builtItems: Purchase.PurchaseOrderItem[] = [];
    let computedTotal = 0n;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const idx = i + 1;
      if (!line.productName.trim()) {
        setError(p('validationItemNameRequired', { index: idx }));
        return null;
      }
      const maxScale =
        line.orderItemId && line.quantityScale != null ? line.quantityScale : 2;
      const qtyCheck = validateQuantity(line.quantity, maxScale);
      if (!qtyCheck.ok) {
        setError(
          qtyCheck.reason === 'scale'
            ? p('validationItemQtyScale', {
                index: idx,
                scale: qtyCheck.maxScale,
              })
            : p('validationItemQtyInvalid', { index: idx }),
        );
        return null;
      }
      const priceRes = parseAmountResult(line.unitPrice, { allowZero: true });
      if (priceRes.value == null) {
        setError(p('validationItemPriceInvalid', { index: idx }));
        return null;
      }
      const lineCents = calcLineAmountCents(line.quantity, line.unitPrice);
      if (lineCents == null) {
        setError(p('validationItemPriceInvalid', { index: idx }));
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
      setError(p('validationTotalPositive'));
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
        setError(p('validationAdvanceAmountInvalid'));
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
        setError(p('validationEmployeeRequired'));
        return null;
      }
      if (!advancedAt || advancedAt.isAfter(dayjs())) {
        setError(p('validationAdvancedAtRequired'));
        return null;
      }
      if (!uploadsReady(advanceFiles)) {
        setError(p('validationAdvanceVoucherRequired'));
        return null;
      }
    }

    let finalTerm: Purchase.PaymentTerm | null = null;
    let finalDeposit: number | null = null;
    let finalInvoiceRequired: boolean | null = false;

    if (hasDirect) {
      if (!paymentTerm) {
        setError(p('validationPaymentTermRequired'));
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
          setError(p('validationDepositInvalid'));
          return null;
        }
        finalDeposit = depRes.value;
      }
    }

    if (action === 'change' && paidViolations.length > 0) {
      setError(formatViolation(paidViolations[0]));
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
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      const body = { ...payload, requestId: submission.requestId };
      if (action === 'draft') return savePurchaseDraft(body);
      if (action === 'change') return submitPurchaseChange(body);
      return submitPurchaseOrder(body);
    },
    onSuccess: (saved, action) => {
      message.success(
        action === 'draft'
          ? p('draftSaved')
          : action === 'change'
            ? p('changeSubmittedSuccess')
            : p('submittedSuccess'),
      );
      allowNavigation();
      onSaved(saved);
    },
    onError: (cause) => {
      if (cause instanceof Error && cause.message === '__VALIDATION__') return;
      if (isVersionConflict(cause)) {
        setError(p('versionConflict'));
      } else if (isUncertainError(cause)) {
        setError(p('uncertainResult'));
      } else {
        setError(errorMessage(cause, p('actionFailed')));
      }
    },
  });

  const busy = submitMutation.isPending || importingItems;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  const modalTitle =
    mode === 'change'
      ? p('changePurchase')
      : mode === 'edit'
        ? p('editPurchase')
        : p('newPurchase');

  const purchaserLabel =
    order?.purchaserName ||
    currentUser?.realName ||
    currentUser?.username ||
    '—';

  const summaryFooterText = useMemo(() => {
    const parts = [`${p('colTotalAmount')}: ${cny(centsText(totalCents))}`];
    if (split.advanceCents != null) {
      parts.push(
        `${p('splitSummaryEmployee')}: ${cny(centsText(split.advanceCents))}`,
      );
    }
    if (split.directCents != null) {
      parts.push(
        `${p('splitSummaryDirect')}: ${cny(centsText(split.directCents))}`,
      );
    }
    if (
      advanceMode !== 'FULL' &&
      paymentTerm === 'SPLIT' &&
      split.depositCents != null &&
      split.balanceCents != null
    ) {
      parts.push(
        `${p('stageDeposit')} ${cny(centsText(split.depositCents))} + ${p('stageBalance')} ${cny(centsText(split.balanceCents))}`,
      );
    }
    return parts.join(' · ');
  }, [advanceMode, p, paymentTerm, split, totalCents]);

  return (
    <>
      <Modal
        open
        destroyOnHidden
        width={1140}
        title={modalTitle}
        onCancel={close}
        styles={{
          body: {
            background: 'var(--ant-color-bg-layout)',
            padding: 16,
            maxHeight: '72vh',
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
                {p('cancel')}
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
                  {p('saveDraft')}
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
                {mode === 'change' ? p('submitChange') : p('submitApproval')}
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
                  {p('changeSectionTitle')}
                </h3>
                <span className={styles.muted}>
                  {order?.purchaseNumber} · {cny(baseRev?.totalAmount)}
                </span>
              </div>
              <Alert
                showIcon
                type="warning"
                className="mb-3"
                title={p('changeSectionHint')}
              />
              {paidViolations.length > 0 && (
                <Alert
                  showIcon
                  type="error"
                  className="mb-3"
                  title={p('paidProtectionTitle')}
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
                          {formatViolation(v)}
                        </li>
                      ))}
                    </ul>
                  }
                />
              )}
              <Field label={p('changeReason')} required>
                {(id) => (
                  <Input.TextArea
                    id={id}
                    rows={2}
                    maxLength={1024}
                    placeholder={p('changeReasonPlaceholder')}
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
          <section className={`${styles.panel} ${styles.padded}`}>
            <h3 className="m-0 mb-3 text-base font-semibold">
              {p('basicInfoCard')}
            </h3>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              <Field label={p('linkedOrder')}>
                {() => (
                  <div className="flex gap-1.5">
                    <Button
                      ref={orderTriggerRef}
                      className="flex-1 justify-start overflow-hidden text-ellipsis"
                      icon={<SearchOutlined aria-hidden="true" />}
                      disabled={mode !== 'create'}
                      onClick={() => setPickingOrder(true)}
                    >
                      {linkedOrderLabel || p('selectOrderPlaceholder')}
                    </Button>
                    {mode === 'create' && linkedOrderId && (
                      <Button
                        onClick={() => {
                          setLinkedOrderId(null);
                          setLinkedOrderLabel('');
                          setDirty(true);
                        }}
                      >
                        {p('clearLinkedOrder')}
                      </Button>
                    )}
                  </div>
                )}
              </Field>

              <Field label={p('colSupplier')} required>
                {(id) => (
                  <Select
                    id={id}
                    showSearch={{ optionFilterProp: 'label' }}
                    placeholder={p('colSupplier')}
                    value={supplierId || undefined}
                    options={supplierOptions}
                    onChange={(val) => {
                      setSupplierId(val);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>

              <Field label={p('purchaser')}>
                {(id) => <Input id={id} disabled value={purchaserLabel} />}
              </Field>

              <Field label={p('businessDate')} required>
                {(id) => (
                  <DatePicker
                    id={id}
                    className="w-full"
                    format="YYYY-MM-DD"
                    value={businessDate}
                    onChange={(val) => {
                      if (val) {
                        setBusinessDate(val);
                        setDirty(true);
                      }
                    }}
                  />
                )}
              </Field>

              <Field label={p('externalNumber')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={128}
                    value={externalNumber}
                    onChange={(e) => {
                      setExternalNumber(e.target.value);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>

              <Field label={p('purchaseRemark')}>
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
            </div>
          </section>

          {/* 卡片 2：采购明细 */}
          <section className={`${styles.panel} ${styles.padded}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="m-0 text-base font-semibold">
                  {p('itemsCard')}
                </h3>
                <Tag>{p('itemsCount', { count: lines.length })}</Tag>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  icon={<ReloadOutlined aria-hidden="true" />}
                  disabled={!linkedOrderId || importingItems}
                  loading={importingItems}
                  onClick={() =>
                    linkedOrderId && confirmAndImportOrder(linkedOrderId)
                  }
                >
                  {p('reimportOrderItems')}
                </Button>
                <Button
                  type="dashed"
                  icon={<PlusOutlined aria-hidden="true" />}
                  onClick={addLine}
                >
                  {p('addPurchaseItem')}
                </Button>
              </div>
            </div>

            {lines.length ? (
              <>
                <GridTable
                  minimum={980}
                  alignRight={[5]}
                  headers={[
                    '#',
                    `${p('itemName')} *`,
                    p('itemSpec'),
                    `${p('itemQtyUnit')} *`,
                    `${p('itemUnitPrice')} *`,
                    p('itemSubtotal'),
                    p('itemRemark'),
                    '',
                  ]}
                >
                  {lines.map((line, idx) => {
                    const lineCents = calcLineAmountCents(
                      line.quantity,
                      line.unitPrice,
                    );
                    const scaleHint =
                      line.orderItemId && line.quantityScale != null
                        ? line.quantityScale
                        : 2;
                    return (
                      <tr key={line.key}>
                        <td className="whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--ant-color-text-secondary)]">
                            {idx + 1}
                            {line.orderItemId && (
                              <span
                                className="inline-block h-2 w-2 rounded-full bg-blue-500"
                                title={p('itemSourceOrder')}
                              />
                            )}
                          </span>
                        </td>
                        <td>
                          <Input
                            maxLength={256}
                            value={line.productName}
                            placeholder={p('itemName')}
                            onChange={(e) =>
                              updateLine(line.key, {
                                productName: e.target.value,
                              })
                            }
                          />
                        </td>
                        <td>
                          <Input
                            maxLength={256}
                            value={line.specification}
                            placeholder={p('itemSpec')}
                            onChange={(e) =>
                              updateLine(line.key, {
                                specification: e.target.value,
                              })
                            }
                          />
                        </td>
                        <td>
                          <div className="flex gap-1">
                            <Input
                              className="w-[96px]"
                              inputMode="decimal"
                              value={line.quantity}
                              placeholder={`≤${scaleHint}位`}
                              onChange={(e) =>
                                updateLine(line.key, {
                                  quantity: e.target.value,
                                })
                              }
                            />
                            <Input
                              className="w-[82px]"
                              maxLength={64}
                              value={line.unitName}
                              placeholder={p('itemUnitPlaceholder')}
                              onChange={(e) =>
                                updateLine(line.key, {
                                  unitName: e.target.value,
                                })
                              }
                            />
                          </div>
                        </td>
                        <td>
                          <Input
                            inputMode="decimal"
                            prefix="¥"
                            allowClear
                            value={line.unitPrice}
                            placeholder={p('waitingUnitPrice')}
                            onChange={(e) =>
                              updateLine(line.key, {
                                unitPrice: e.target.value,
                              })
                            }
                          />
                        </td>
                        <td className="quote-right whitespace-nowrap align-middle">
                          {line.unitPrice.trim() && lineCents != null ? (
                            <strong>{cny(centsText(lineCents))}</strong>
                          ) : (
                            <span className={styles.muted}>
                              {p('waitingUnitPrice')}
                            </span>
                          )}
                        </td>
                        <td>
                          <Input
                            maxLength={1024}
                            value={line.remark}
                            onChange={(e) =>
                              updateLine(line.key, { remark: e.target.value })
                            }
                          />
                        </td>
                        <td className="text-right">
                          <Button
                            type="text"
                            danger
                            aria-label={p('cancel')}
                            icon={<DeleteOutlined aria-hidden="true" />}
                            onClick={() => removeLine(line.key)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </GridTable>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      size="small"
                      type="link"
                      icon={<PlusOutlined aria-hidden="true" />}
                      onClick={addLine}
                    >
                      {p('addAnotherItem')}
                    </Button>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                      <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
                      {p('orderImportedLegend')}
                    </span>
                  </div>
                  <div className="text-sm font-semibold">
                    {p('itemsTotalLabel')}：
                    <span className="text-base text-[var(--ant-color-primary)]">
                      {cny(centsText(totalCents))}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid justify-items-center gap-3 rounded border border-dashed border-[var(--ant-color-border-secondary)] px-4 py-8 text-center">
                <p className="m-0 max-w-lg text-sm text-[var(--ant-color-text-secondary)]">
                  {p('emptyItemsHint')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {mode === 'create' && (
                    <Button onClick={() => setPickingOrder(true)}>
                      {p('selectOrderAction')}
                    </Button>
                  )}
                  <Button type="primary" onClick={addLine}>
                    {p('addFirstItem')}
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* 卡片 3：付款安排 */}
          <section className={`${styles.panel} ${styles.padded}`}>
            <h3 className="m-0 mb-3 text-base font-semibold">
              {p('paymentPlanCard')}
            </h3>

            {/* 1. 员工垫付方式三态卡片 */}
            <div className="mb-2 text-xs font-medium text-[var(--ant-color-text)]">
              {p('advanceModeLabel')}
            </div>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    value: 'NONE' as const,
                    title: p('advanceNone'),
                    desc: p('advanceNoneDesc'),
                  },
                  {
                    value: 'PARTIAL' as const,
                    title: p('advancePartial'),
                    desc: p('advancePartialDesc'),
                  },
                  {
                    value: 'FULL' as const,
                    title: p('advanceFull'),
                    desc: p('advanceFullDesc'),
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
                <div className="mb-3 font-semibold text-[var(--ant-color-success-text-active)]">
                  {p('employeeAdvanceCard')}
                </div>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  <Field label={p('employeeAdvanceAmount')} required>
                    {(id) => (
                      <div>
                        <Input
                          id={id}
                          prefix="¥"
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
                            ? p('advanceFullReadonlyHint')
                            : p('advancePartialHint')}
                        </div>
                      </div>
                    )}
                  </Field>

                  <Field label={p('advanceEmployee')} required>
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

                  <Field label={p('advanceTime')} required>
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
                  <Field label={p('advanceVoucher')} required>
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
                  <span className="font-semibold text-[var(--ant-color-primary-text)]">
                    {p('companyDirectCard')}
                  </span>
                  <span className="text-sm font-semibold text-[var(--ant-color-primary-text)]">
                    {p('companyDirectAmountLabel')}：
                    {split.directCents != null
                      ? cny(centsText(split.directCents))
                      : p('directWaitingCalc')}
                  </span>
                </div>

                <div className="mb-2 text-xs font-medium text-[var(--ant-color-text)]">
                  {p('supplierPaymentTerm')}
                </div>
                <div className="mb-3 grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        value: 'PREPAID' as const,
                        title: p('termPrepaid'),
                        hint: p('termPrepaidHint'),
                      },
                      {
                        value: 'ON_ACCEPTANCE' as const,
                        title: p('termOnAcceptance'),
                        hint: p('termOnAcceptanceHint'),
                      },
                      {
                        value: 'SPLIT' as const,
                        title: p('termSplit'),
                        hint: p('termSplitHint'),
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
                    <Field label={p('depositAmount')} required>
                      {(id) => (
                        <Input
                          id={id}
                          prefix="¥"
                          inputMode="decimal"
                          value={depositRaw}
                          onChange={(e) => {
                            setDepositRaw(e.target.value);
                            setDirty(true);
                          }}
                        />
                      )}
                    </Field>
                    <span className="hidden pb-2 text-center font-semibold text-[var(--ant-color-text-tertiary)] lg:block">
                      +
                    </span>
                    <div className="rounded border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-3 py-2">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {p('balanceAmountAuto')}
                      </div>
                      <div className="font-semibold tabular-nums">
                        {split.balanceCents != null
                          ? cny(centsText(split.balanceCents))
                          : p('directWaitingCalc')}
                      </div>
                    </div>
                    <span className="hidden pb-2 text-center font-semibold text-[var(--ant-color-text-tertiary)] lg:block">
                      =
                    </span>
                    <div className="rounded border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-3 py-2">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {p('directTotalLabel')}
                      </div>
                      <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                        {split.directCents != null
                          ? cny(centsText(split.directCents))
                          : p('directWaitingCalc')}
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
                        ? p('invoiceRequiredSplitLabel')
                        : p('invoiceRequiredLabel')}
                    </span>
                  </Checkbox>
                  <div className="mt-1 pl-6 text-xs text-[var(--ant-color-text-secondary)]">
                    {p('invoiceRequiredHint')}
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
              <div className="flex flex-wrap justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                  {p('splitSummaryEmployee')}：
                  <strong>
                    {split.advanceCents != null
                      ? cny(centsText(split.advanceCents))
                      : p('directWaitingCalc')}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
                  {p('splitSummaryDirect')}：
                  <strong>
                    {split.directCents != null
                      ? cny(centsText(split.directCents))
                      : p('directWaitingCalc')}
                  </strong>
                </span>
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
