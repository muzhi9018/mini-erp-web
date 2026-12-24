import { useIntl } from '@umijs/max';
import { Button, Dropdown, Empty, Modal, Tag, Timeline, Tooltip } from 'antd';
import { useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import zh from '@/locales/zh-CN/purchase';
import Voucher from '@/pages/finance-manager/sales-order-payment/Voucher';
import { cny } from '@/pages/finance-manager/shared';
import { dateText } from '@/utils/date';
import { splitRowActions } from '@/utils/splitRowActions';
import type { PaidProtectionViolation } from './model';

export const purchasePath = '/purchase-manager/purchase-order';
export const supplierPath = '/purchase-manager/supplier';
export const reimbursementPath = '/finance-manager/reimbursement-order';
export const paymentPath = '/finance-manager/payment-order';
export const payablePath = '/finance-manager/payable';

export const purchaseDetailPath = (id: Purchase.Id) =>
  `${purchasePath}/${encodeURIComponent(id)}`;
export const reimbursementDetailPath = (id: Purchase.Id) =>
  `${reimbursementPath}/${encodeURIComponent(id)}`;
export const paymentDetailPath = (id: Purchase.Id) =>
  `${paymentPath}/${encodeURIComponent(id)}`;
export const payableDetailPath = (id: Purchase.Id) =>
  `${payablePath}/${encodeURIComponent(id)}`;

export type PurchaseTextKey = keyof typeof zh;

export function usePurchaseText() {
  const intl = useIntl();
  return (key: PurchaseTextKey, values?: Record<string, string | number>) =>
    intl.formatMessage(
      { id: `purchase.${key}`, defaultMessage: zh[key] },
      values,
    );
}

export function SupplierStatusTag({ status }: { status: Purchase.Status }) {
  const p = usePurchaseText();
  return (
    <Tag color={status === 'ENABLED' ? 'green' : 'red'}>
      {p(status === 'ENABLED' ? 'enabled' : 'disabled')}
    </Tag>
  );
}

export function PurchaseBusinessTag({
  order,
}: {
  order: Pick<
    Purchase.PurchaseOrder,
    'cancelled' | 'hasPendingChange' | 'currentRevision' | 'receiptStatus'
  >;
}) {
  const p = usePurchaseText();
  if (order.cancelled) return <Tag color="red">{p('revCancelled')}</Tag>;
  if (order.hasPendingChange) {
    return <Tag color="orange">{p('revPendingChange')}</Tag>;
  }
  const status = order.currentRevision?.status;
  if (status === 'APPROVED') {
    if (order.receiptStatus === 'ACCEPTED') {
      return <Tag color="green">{p('revFulfilled')}</Tag>;
    }
    return <Tag color="green">{p('revApproved')}</Tag>;
  }
  if (status === 'REJECTED') return <Tag color="red">{p('revRejected')}</Tag>;
  if (status === 'PENDING') return <Tag color="orange">{p('revPending')}</Tag>;
  if (status === 'VOIDED') return <Tag color="red">{p('revVoided')}</Tag>;
  if (status === 'SUPERSEDED') {
    return <Tag color="default">{p('revSuperseded')}</Tag>;
  }
  return <Tag color="orange">{p('revDraft')}</Tag>;
}

export function WriteoffStatusTag({
  status,
  mode = 'purchase',
}: {
  status?: Purchase.WriteoffStatus | null;
  mode?: 'purchase' | 'payable';
}) {
  const p = usePurchaseText();
  if (!status) return <Tag color="default">—</Tag>;
  if (status === 'SETTLED') {
    return (
      <Tag color="green">
        {p(mode === 'payable' ? 'writeoffPayableSettled' : 'writeoffSettled')}
      </Tag>
    );
  }
  if (status === 'VOIDED') {
    return <Tag color="red">{p('writeoffVoided')}</Tag>;
  }
  if (status === 'PARTIAL') {
    return (
      <Tag color="orange">
        {p(mode === 'payable' ? 'writeoffPayablePartial' : 'writeoffPartial')}
      </Tag>
    );
  }
  return (
    <Tag color="orange">
      {p(mode === 'payable' ? 'writeoffPayableUnpaid' : 'writeoffUnpaid')}
    </Tag>
  );
}

export function ReceiptStatusTag({
  status,
}: {
  status?: Purchase.ReceiptStatus | null;
}) {
  const p = usePurchaseText();
  if (!status || status === 'PENDING') {
    return <Tag color="orange">{p('receiptPending')}</Tag>;
  }
  if (status === 'EXCEPTION') {
    return <Tag color="red">{p('receiptException')}</Tag>;
  }
  return <Tag color="green">{p('receiptAccepted')}</Tag>;
}

export function InvoiceStatusTag({
  status,
}: {
  status?: Purchase.InvoiceStatus | null;
}) {
  const p = usePurchaseText();
  if (!status || status === 'MISSING') {
    return <Tag color="orange">{p('invoiceMissing')}</Tag>;
  }
  if (status === 'MATCHED') {
    return <Tag color="green">{p('invoiceMatched')}</Tag>;
  }
  if (status === 'MISMATCH') {
    return <Tag color="red">{p('invoiceMismatch')}</Tag>;
  }
  if (status === 'WAIT_RECEIPT') {
    return <Tag color="orange">{p('invoiceWaitReceipt')}</Tag>;
  }
  return <Tag color="orange">{p('invoicePending')}</Tag>;
}

export function ReimbursementStatusTag({
  status,
}: {
  status: Finance.ReimbursementStatus;
}) {
  const p = usePurchaseText();
  if (status === 'APPROVED')
    return <Tag color="green">{p('reimbApproved')}</Tag>;
  if (status === 'REJECTED') return <Tag color="red">{p('reimbRejected')}</Tag>;
  if (status === 'VOIDED') return <Tag color="red">{p('reimbVoided')}</Tag>;
  return <Tag color="orange">{p('reimbPending')}</Tag>;
}

export function PaymentExecutionStatusTag({
  status,
}: {
  status?: Finance.PaymentExecutionStatus | null;
}) {
  const p = usePurchaseText();
  if (!status) return <Tag color="default">—</Tag>;
  if (status === 'PAID') return <Tag color="green">{p('payPaid')}</Tag>;
  if (status === 'VOIDED') return <Tag color="red">{p('payVoided')}</Tag>;
  if (status === 'PARTIAL') return <Tag color="orange">{p('payPartial')}</Tag>;
  if (status === 'UNKNOWN') return <Tag color="orange">{p('payUnknown')}</Tag>;
  if (status === 'PAUSED') return <Tag color="orange">{p('payPaused')}</Tag>;
  return <Tag color="orange">{p('payPending')}</Tag>;
}

export function stageLabelKey(
  stage?: Finance.PaymentStage | null,
): PurchaseTextKey {
  if (stage === 'DEPOSIT') return 'stageDeposit';
  if (stage === 'BALANCE') return 'stageBalance';
  return 'stageFull';
}

export function formatPaidProtectionViolation(
  v: PaidProtectionViolation,
  p: ReturnType<typeof usePurchaseText>,
) {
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
  if (v.code === 'EMPLOYEE_CHANGED') return p('paidProtectionEmployeeChanged');
  if (v.code === 'SUPPLIER_CHANGED') return p('paidProtectionSupplierChanged');
  if (v.code === 'TERM_CHANGED') return p('paidProtectionTermChanged');
  return p('paidProtectionStageLower', {
    stage: p(stageLabelKey(v.stage)),
    next: cny(v.next),
    paid: cny(v.paid),
  });
}

export function paymentTypeLabelKey(
  sourceType?: Finance.PaymentSourceType | null,
): PurchaseTextKey {
  if (sourceType === 'REIMBURSEMENT') return 'payTabEmployee';
  if (sourceType === 'PURCHASE') return 'payTabSupplier';
  if (sourceType === 'COMPENSATION') return 'payTabCompensation';
  if (sourceType === 'PAYROLL') return 'payTabPayroll';
  if (sourceType === 'COMMISSION') return 'payTabCommission';
  return 'payTypeUnknown';
}

/** 员工报销付款无阶段；供应商付款展示全款/订金/尾款阶段。 */
export function paymentKindLabelKey(
  payment: Pick<Finance.PaymentOrder, 'sourceType' | 'paymentStage'>,
): PurchaseTextKey {
  if (payment.sourceType === 'PURCHASE' && payment.paymentStage) {
    return stageLabelKey(payment.paymentStage);
  }
  return paymentTypeLabelKey(payment.sourceType);
}

export function termLabelKey(
  term?: Purchase.PaymentTerm | null,
): PurchaseTextKey {
  if (term === 'ON_ACCEPTANCE') return 'termOnAcceptance';
  if (term === 'SPLIT') return 'termSplit';
  return 'termPrepaid';
}

export type RowActionItem = {
  key: string;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onClick: () => void;
};

/** 列表操作列统一收纳：超过 3 项时仅直显前 2 项（详情 + 主操作），其余收纳入「更多」菜单；禁用高风险操作保留禁用态与 Tooltip。 */
export function ActionCell({ actions }: { actions: RowActionItem[] }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { visible, more } = splitRowActions(actions, 2);

  const renderBtn = (item: RowActionItem) => {
    const btn = (
      <Button
        key={item.key}
        type="link"
        size="small"
        danger={item.danger}
        disabled={item.disabled}
        onClick={item.onClick}
      >
        {item.label}
      </Button>
    );
    if (item.disabled && item.disabledReason) {
      return (
        <Tooltip key={item.key} title={item.disabledReason}>
          <span className="inline-block">{btn}</span>
        </Tooltip>
      );
    }
    return btn;
  };

  return (
    <div className={styles.rowActions}>
      {visible.map(renderBtn)}
      {more.length > 0 && (
        <Dropdown
          trigger={['click']}
          menu={{
            items: more.map((item) => ({
              key: item.key,
              label:
                item.disabled && item.disabledReason ? (
                  <Tooltip title={item.disabledReason}>
                    <span>{item.label}</span>
                  </Tooltip>
                ) : (
                  item.label
                ),
              danger: item.danger,
              disabled: item.disabled,
              onClick: () => {
                if (!item.disabled) item.onClick();
              },
            })),
          }}
        >
          <Button type="link" size="small">
            {p('more')}
          </Button>
        </Dropdown>
      )}
    </div>
  );
}

/** 通用凭证查看按钮 + 弹窗（复用 F1 的安全图片/PDF 预览组件）。 */
export function VoucherPreviewTrigger({
  attachments,
  label,
}: {
  attachments?: Purchase.Attachment[] | null;
  label?: string;
}) {
  const p = usePurchaseText();
  const [open, setOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const files = attachments ?? [];
  if (!files.length) {
    return (
      <span className="text-[var(--ant-color-text-tertiary)]">
        {p('noVouchers')}
      </span>
    );
  }
  return (
    <>
      <Button
        type="link"
        size="small"
        className="!p-0"
        onClick={() => setOpen(true)}
      >
        {label ?? p('vouchersCount', { count: files.length })}
      </Button>
      <Modal
        open={open}
        destroyOnHidden
        width={680}
        title={p('viewVouchers')}
        onCancel={() => setOpen(false)}
        footer={<Button onClick={() => setOpen(false)}>{p('close')}</Button>}
      >
        <div className="grid gap-3">
          {files.map((file) => (
            <Voucher
              key={`${file.id}-${retryKey}`}
              file={file}
              onStatus={() => {}}
              onRetry={() => setRetryKey((n) => n + 1)}
            />
          ))}
        </div>
      </Modal>
    </>
  );
}

const CHANGE_ACTION_KEYS: Record<string, PurchaseTextKey> = {
  CREATE_DRAFT: 'changeActionCreateDraft',
  UPDATE_DRAFT: 'changeActionUpdateDraft',
  SUBMIT: 'changeActionSubmit',
  APPROVE: 'changeActionApprove',
  REJECT: 'changeActionReject',
  SUBMIT_CHANGE: 'changeActionSubmitChange',
  APPROVE_CHANGE: 'changeActionApproveChange',
  REJECT_CHANGE: 'changeActionRejectChange',
  UPDATE_EXTERNAL_NUMBER: 'changeActionUpdateExternalNumber',
  RECORD_RECEIPT: 'changeActionRecordReceipt',
  UPDATE_RECEIPT: 'changeActionUpdateReceipt',
  REGISTER_INVOICE: 'changeActionRegisterInvoice',
  UPDATE_INVOICE: 'changeActionUpdateInvoice',
  CHECK_INVOICE: 'changeActionCheckInvoice',
  CANCEL: 'changeActionCancel',
  UNLINK_ORDER: 'changeActionUnlinkOrder',
  RECONCILE_COST: 'changeActionReconcileCost',
};

const CHANGE_TARGET_KEYS: Record<string, PurchaseTextKey> = {
  PURCHASE_ORDER: 'changeTargetPurchaseOrder',
  PURCHASE_ORDER_REVISION: 'changeTargetRevision',
  REVISION: 'changeTargetRevision',
  PURCHASE_ORDER_RECEIPT: 'changeTargetReceipt',
  RECEIPT: 'changeTargetReceipt',
  PURCHASE_ORDER_INVOICE: 'changeTargetInvoice',
  INVOICE: 'changeTargetInvoice',
  ORDER_COST: 'changeTargetCost',
};

export function ChangeTimeline({
  changes,
}: {
  changes?: Purchase.PurchaseChange[];
}) {
  const p = usePurchaseText();
  if (!changes?.length) {
    return (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={p('empty')} />
    );
  }
  return (
    <Timeline
      items={changes.map((entry) => {
        const beforeTotal = entry.beforeData?.totalAmount;
        const afterTotal = entry.afterData?.totalAmount;
        const reason =
          (entry.afterData?.reason as string | undefined) ||
          (entry.afterData?.changeReason as string | undefined) ||
          (entry.afterData?.rejectReason as string | undefined) ||
          (entry.afterData?.cancelReason as string | undefined) ||
          (entry.afterData?.remark as string | undefined) ||
          (entry.afterData?.differenceReason as string | undefined);
        const actionKey = CHANGE_ACTION_KEYS[entry.action];
        const targetKey = CHANGE_TARGET_KEYS[entry.targetType];
        return {
          key: String(entry.id),
          content: (
            <div className="grid gap-0.5 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{actionKey ? p(actionKey) : entry.action}</strong>
                <Tag>{targetKey ? p(targetKey) : entry.targetType}</Tag>
                <span className="text-xs text-[var(--ant-color-text-tertiary)]">
                  {entry.operatorName || '—'}
                  {entry.operatorRoleCode ? ` · ${entry.operatorRoleCode}` : ''}
                </span>
                <span className="text-xs text-[var(--ant-color-text-tertiary)]">
                  {dateText(entry.gmtCreate)}
                </span>
              </div>
              {beforeTotal != null &&
                afterTotal != null &&
                String(beforeTotal) !== String(afterTotal) && (
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {String(beforeTotal)} → {String(afterTotal)}
                  </div>
                )}
              {reason && (
                <div className="whitespace-pre-wrap text-xs text-[var(--ant-color-text-secondary)]">
                  {reason}
                </div>
              )}
            </div>
          ),
        };
      })}
    />
  );
}
