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
import { formatPaidProtectionViolation, usePurchaseText } from '../shared/ui';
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
  const p = usePurchaseText();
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
      message.error(errorMessage(cause, p('actionFailed')));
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
      setError(formatPaidProtectionViolation(paidViolations[0], p));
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
                          {formatPaidProtectionViolation(v, p)}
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
                  {p('paymentPlanCard')}
                </h3>
                <div className={`${styles.muted} mt-1`}>
                  {p('paymentPlanSubtitle')}
                </div>
              </div>
            </div>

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
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ant-color-success-text-active)]">
                    {p('employeeAdvanceCard')}
                  </span>
                  <span className="text-xs font-medium text-[var(--ant-color-success-text-active)]">
                    {p('employeeAdvanceBadge')}
                  </span>
                </div>
                <p className={`${styles.muted} mb-3`}>
                  {p('employeeAdvanceSubtitle')}
                </p>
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
                  <div>
                    <span className="font-semibold text-[var(--ant-color-primary-text)]">
                      {p('companyDirectCard')}
                    </span>
                    <p className={`${styles.muted} mt-1`}>
                      {p('companyDirectSubtitle')}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[var(--ant-color-primary-text)]">
                    {p('companyDirectAmountLabelAuto')}：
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
                    <div>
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
                      <div className={`${styles.muted} mt-1`}>
                        {p('depositHint')}
                      </div>
                    </div>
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
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('splitSummaryTotal')}
                  </div>
                  <div className="font-semibold tabular-nums">
                    {cny(centsText(totalCents))}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('splitTotalHint')} · {split.advancePercent}% /{' '}
                    {split.directPercent}%
                  </div>
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                    <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                    {p('splitSummaryEmployee')}
                  </div>
                  <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
                    {split.advanceCents != null
                      ? cny(centsText(split.advanceCents))
                      : p('directWaitingCalc')}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('splitSummaryEmployeeHint')}
                  </div>
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                    <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
                    {p('splitSummaryDirect')}
                  </div>
                  <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                    {split.directCents != null
                      ? cny(centsText(split.directCents))
                      : p('directWaitingCalc')}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('splitSummaryDirectHint')}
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
