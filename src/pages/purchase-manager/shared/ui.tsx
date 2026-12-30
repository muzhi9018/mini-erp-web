import { Button, Dropdown, Empty, Modal, Tag, Timeline, Tooltip } from 'antd';
import { useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import type zh from '@/locales/zh-CN/purchase';
import purchaseZh from '@/locales/zh-CN/purchase';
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

export function SupplierStatusTag({ status }: { status: Purchase.Status }) {
  const t = useI18n();
  return (
    <Tag color={status === 'ENABLED' ? 'green' : 'red'}>
      {status === 'ENABLED'
        ? t('purchase.enabled', '启用')
        : t('purchase.disabled', '停用')}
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
  const t = useI18n();
  if (order.cancelled)
    return <Tag color="red">{t('purchase.revCancelled', '已取消')}</Tag>;
  if (order.hasPendingChange) {
    return (
      <Tag color="orange">{t('purchase.revPendingChange', '变更待审批')}</Tag>
    );
  }
  const status = order.currentRevision?.status;
  if (status === 'APPROVED') {
    if (order.receiptStatus === 'ACCEPTED') {
      return <Tag color="green">{t('purchase.revFulfilled', '履约完成')}</Tag>;
    }
    return <Tag color="green">{t('purchase.revApproved', '已通过')}</Tag>;
  }
  if (status === 'REJECTED')
    return <Tag color="red">{t('purchase.revRejected', '已驳回')}</Tag>;
  if (status === 'PENDING')
    return <Tag color="orange">{t('purchase.revPending', '待审批')}</Tag>;
  if (status === 'VOIDED')
    return <Tag color="red">{t('purchase.revVoided', '已作废')}</Tag>;
  if (status === 'SUPERSEDED') {
    return <Tag color="default">{t('purchase.revSuperseded', '已替代')}</Tag>;
  }
  return <Tag color="orange">{t('purchase.revDraft', '草稿')}</Tag>;
}

export function WriteoffStatusTag({
  status,
  mode = 'purchase',
}: {
  status?: Purchase.WriteoffStatus | null;
  mode?: 'purchase' | 'payable';
}) {
  const t = useI18n();
  if (!status) return <Tag color="default">—</Tag>;
  if (status === 'SETTLED') {
    return (
      <Tag color="green">
        {mode === 'payable'
          ? t('purchase.writeoffPayableSettled', '已结清')
          : t('purchase.writeoffSettled', '已付清')}
      </Tag>
    );
  }
  if (status === 'VOIDED') {
    return <Tag color="red">{t('purchase.writeoffVoided', '已作废')}</Tag>;
  }
  if (status === 'PARTIAL') {
    return (
      <Tag color="orange">
        {mode === 'payable'
          ? t('purchase.writeoffPayablePartial', '部分核销')
          : t('purchase.writeoffPartial', '部分付款')}
      </Tag>
    );
  }
  return (
    <Tag color="orange">
      {mode === 'payable'
        ? t('purchase.writeoffPayableUnpaid', '未核销')
        : t('purchase.writeoffUnpaid', '未付款')}
    </Tag>
  );
}

export function ReceiptStatusTag({
  status,
}: {
  status?: Purchase.ReceiptStatus | null;
}) {
  const t = useI18n();
  if (!status || status === 'PENDING') {
    return <Tag color="orange">{t('purchase.receiptPending', '待收货')}</Tag>;
  }
  if (status === 'EXCEPTION') {
    return <Tag color="red">{t('purchase.receiptException', '验收异常')}</Tag>;
  }
  return <Tag color="green">{t('purchase.receiptAccepted', '验收通过')}</Tag>;
}

export function InvoiceStatusTag({
  status,
}: {
  status?: Purchase.InvoiceStatus | null;
}) {
  const t = useI18n();
  if (!status || status === 'MISSING') {
    return <Tag color="orange">{t('purchase.invoiceMissing', '待补票')}</Tag>;
  }
  if (status === 'MATCHED') {
    return <Tag color="green">{t('purchase.invoiceMatched', '核对完成')}</Tag>;
  }
  if (status === 'MISMATCH') {
    return <Tag color="red">{t('purchase.invoiceMismatch', '差异待处理')}</Tag>;
  }
  if (status === 'WAIT_RECEIPT') {
    return (
      <Tag color="orange">
        {t('purchase.invoiceWaitReceipt', '已到票待匹配')}
      </Tag>
    );
  }
  return (
    <Tag color="orange">{t('purchase.invoicePending', '已登记待核票')}</Tag>
  );
}

export function ReimbursementStatusTag({
  status,
}: {
  status: Finance.ReimbursementStatus;
}) {
  const t = useI18n();
  if (status === 'APPROVED')
    return <Tag color="green">{t('purchase.reimbApproved', '已核对通过')}</Tag>;
  if (status === 'REJECTED')
    return <Tag color="red">{t('purchase.reimbRejected', '已驳回')}</Tag>;
  if (status === 'VOIDED')
    return <Tag color="red">{t('purchase.reimbVoided', '已作废')}</Tag>;
  return <Tag color="orange">{t('purchase.reimbPending', '待报销核对')}</Tag>;
}

export function PaymentExecutionStatusTag({
  status,
}: {
  status?: Finance.PaymentExecutionStatus | null;
}) {
  const t = useI18n();
  if (!status) return <Tag color="default">—</Tag>;
  if (status === 'PAID')
    return <Tag color="green">{t('purchase.payPaid', '已支付')}</Tag>;
  if (status === 'VOIDED')
    return <Tag color="red">{t('purchase.payVoided', '已作废')}</Tag>;
  if (status === 'PARTIAL')
    return <Tag color="orange">{t('purchase.payPartial', '部分已支付')}</Tag>;
  if (status === 'UNKNOWN')
    return <Tag color="orange">{t('purchase.payUnknown', '结果待核对')}</Tag>;
  if (status === 'PAUSED')
    return <Tag color="orange">{t('purchase.payPaused', '采购变更暂停')}</Tag>;
  return <Tag color="orange">{t('purchase.payPending', '待执行')}</Tag>;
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
  t: TranslateFn,
) {
  if (v.code === 'ADVANCE_LOWER') {
    return t(
      'purchase.paidProtectionAdvanceLower',
      '新员工垫付额（{next}）不能低于员工已实付净额（{paid}），请先按原付款处理真实退回',
      {
        next: cny(v.next),
        paid: cny(v.paid),
      },
    );
  }
  if (v.code === 'DIRECT_LOWER') {
    return t(
      'purchase.paidProtectionDirectLower',
      '新公司直付额（{next}）不能低于供应商已实付净额（{paid}），请先按原付款处理真实退回',
      {
        next: cny(v.next),
        paid: cny(v.paid),
      },
    );
  }
  if (v.code === 'EMPLOYEE_CHANGED')
    return t(
      'purchase.paidProtectionEmployeeChanged',
      '员工报销已有实付，不能变更实际垫付员工',
    );
  if (v.code === 'SUPPLIER_CHANGED')
    return t(
      'purchase.paidProtectionSupplierChanged',
      '本采购已有公司实付，不能变更供应商',
    );
  if (v.code === 'TERM_CHANGED')
    return t(
      'purchase.paidProtectionTermChanged',
      '供应商付款已有实付，不能切换付款方式，请保留原阶段顺序',
    );
  return t(
    'purchase.paidProtectionStageLower',
    '阶段「{stage}」新额度（{next}）不能低于该阶段已实付净额（{paid}）',
    {
      stage: t(
        `purchase.${stageLabelKey(v.stage)}`,
        (purchaseZh as Record<string, string>)[stageLabelKey(v.stage)],
      ),
      next: cny(v.next),
      paid: cny(v.paid),
    },
  );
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
  const t = useI18n();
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
            {t('purchase.more', '更多')}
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
  emptyLabel,
  previewTitle,
}: {
  attachments?: Purchase.Attachment[] | null;
  label?: string;
  emptyLabel?: string;
  previewTitle?: string;
}) {
  const t = useI18n();
  const [open, setOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const files = attachments ?? [];
  if (!files.length) {
    return (
      <span className="text-[var(--ant-color-text-tertiary)]">
        {emptyLabel ?? t('purchase.noVouchers', '暂无凭证')}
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
        {label ??
          t('purchase.vouchersCount', '{count} 份凭证', {
            count: files.length,
          })}
      </Button>
      <Modal
        open={open}
        destroyOnHidden
        width={680}
        title={previewTitle ?? t('purchase.viewVouchers', '查看凭证')}
        onCancel={() => setOpen(false)}
        footer={
          <Button onClick={() => setOpen(false)}>
            {t('purchase.close', '关闭')}
          </Button>
        }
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
  CHANGE_SUBMIT: 'changeActionSubmitChange',
  CHANGE_APPROVE: 'changeActionApproveChange',
  CHANGE_REJECT: 'changeActionRejectChange',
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
  revisions,
}: {
  changes?: Purchase.PurchaseChange[];
  revisions?: Purchase.PurchaseOrderRevision[];
}) {
  const t = useI18n();
  if (!changes?.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('purchase.empty', '暂无数据')}
      />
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
        const revision = revisions?.find(
          (rev) => String(rev.id) === String(entry.targetId),
        );
        const reviewComment =
          entry.action === 'APPROVE' || entry.action === 'CHANGE_APPROVE'
            ? (entry.afterData?.reviewComment ?? revision?.reviewComment)
            : undefined;
        const actionKey = CHANGE_ACTION_KEYS[entry.action];
        const targetKey = CHANGE_TARGET_KEYS[entry.targetType];
        return {
          key: String(entry.id),
          content: (
            <div className="grid gap-0.5 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <strong>
                  {actionKey
                    ? t(
                        `purchase.${actionKey}`,
                        (purchaseZh as Record<string, string>)[actionKey],
                      )
                    : entry.action}
                </strong>
                <Tag>
                  {targetKey
                    ? t(
                        `purchase.${targetKey}`,
                        (purchaseZh as Record<string, string>)[targetKey],
                      )
                    : entry.targetType}
                </Tag>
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
              {reviewComment && (
                <div className="whitespace-pre-wrap break-words text-xs">
                  {t('purchase.approvalComment', '审批意见')} · {reviewComment}
                </div>
              )}
              {entry.action === 'CHANGE_REJECT' &&
                revision?.rejectReason &&
                revision.rejectReason !== reason && (
                  <div className="whitespace-pre-wrap break-words text-xs">
                    {t('order.rejectReasonLabel', '驳回原因')} ·{' '}
                    {revision.rejectReason}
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
