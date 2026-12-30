import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Checkbox, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
  toCents,
} from '@/pages/finance-manager/shared';
import {
  approvePurchaseOrder,
  rejectPurchaseOrder,
} from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';
import { validateChangePaidProtection } from '../shared/model';
import { formatPaidProtectionViolation } from '../shared/ui';
import { PurchaseReviewSummary } from './PurchaseReviewSummary';
import { usePurchaseFormModalStyles } from './purchaseFormModal.style';

export default function PurchaseOrderReviewModal({
  order,
  onCancel,
  onSaved,
}: {
  order: Purchase.PurchaseOrder;
  onCancel: () => void;
  onSaved: (updated: Purchase.PurchaseOrder) => void;
}) {
  const t = useI18n();
  const { styles } = usePurchaseFormModalStyles();
  const { message } = App.useApp();
  useRestoreFocus();

  const isChange = order.hasPendingChange;
  const targetRev = order.openRevision;
  const prevRev = isChange ? order.currentRevision : null;

  const [confirmed, setConfirmed] = useState(false);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const inFlightRef = useRef(false);

  const paidViolations =
    isChange && prevRev && targetRev
      ? validateChangePaidProtection({
          currentRevision: prevRev,
          payments: order.payments ?? [],
          nextSupplierId: targetRev.supplierId,
          nextAdvanceCents: toCents(targetRev.advanceAmount) ?? 0n,
          nextDirectCents: toCents(targetRev.directAmount) ?? 0n,
          nextEmployeeId: targetRev.employeeId,
          nextPaymentTerm: targetRev.paymentTerm,
          nextDepositCents: toCents(targetRev.depositAmount ?? 0) ?? 0n,
          nextBalanceCents: toCents(targetRev.balanceAmount ?? 0) ?? 0n,
        })
      : [];

  const onReviewError = (cause: unknown) => {
    inFlightRef.current = false;
    setError(
      isVersionConflict(cause)
        ? t(
            'purchase.reviewUnavailable',
            '采购状态已变更，请关闭后刷新列表再核对。',
          )
        : errorMessage(
            cause,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
    );
  };

  const approveMutation = useMutation({
    mutationFn: (reference: Purchase.ReviewReference) => {
      const payload = {
        ...reference,
        reviewComment: comment.trim() || undefined,
      };
      const submission = nextSubmissionSafely(submissionRef.current, payload);
      if (!submission)
        throw new Error(
          t(
            'purchase.randomUnavailable',
            '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
          ),
        );
      submissionRef.current = submission;
      return approvePurchaseOrder({
        ...payload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      inFlightRef.current = false;
      message.success(
        isChange
          ? t(
              'purchase.changeApprovedSuccess',
              '采购变更审批已通过，下游单据额度已同步更新',
            )
          : t('purchase.approvedSuccess', '采购审批已通过，已刷新最新单据版本'),
      );
      allowNavigation();
      onSaved(updated);
    },
    onError: onReviewError,
  });

  const rejectMutation = useMutation({
    mutationFn: (reference: Purchase.ReviewReference) =>
      rejectPurchaseOrder({ ...reference, rejectReason: comment.trim() }),
    onSuccess: (updated) => {
      inFlightRef.current = false;
      message.success(
        isChange
          ? t(
              'purchase.changeRejectedSuccess',
              '已驳回采购变更，原批准内容保持不变',
            )
          : t('purchase.rejectedSuccess', '已驳回采购审批'),
      );
      allowNavigation();
      onSaved(updated);
    },
    onError: onReviewError,
  });

  const busy = approveMutation.isPending || rejectMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  if (
    targetRev?.status !== 'PENDING' ||
    (isChange && prevRev?.status !== 'APPROVED') ||
    order.cancelled ||
    order.orderStatus === 'COMPLETED'
  ) {
    return (
      <Modal
        open
        title={t('purchase.reviewModalTitle', '采购业务审批')}
        onCancel={onCancel}
        footer={null}
      >
        {t(
          'purchase.reviewUnavailable',
          '采购状态已变更，请关闭后刷新列表再核对。',
        )}
      </Modal>
    );
  }

  const reference: Purchase.ReviewReference = {
    id: order.id,
    orderId: order.orderId ?? undefined,
    revisionId: targetRev.id,
    revisionVersion: targetRev.version,
  };

  const validateComment = () => {
    if (Array.from(comment).length > 1024 || comment.includes('\0')) {
      setError(
        t(
          'purchase.reviewCommentInvalid',
          '审批意见或驳回原因最多 1024 个字符，不能包含空字符',
        ),
      );
      return false;
    }
    return true;
  };

  const handleApprove = () => {
    if (busy || inFlightRef.current || !validateComment()) return;
    if (!confirmed) {
      setError(
        t('purchase.reviewConfirmRequired', '通过审批前请先勾选核对确认项'),
      );
      return;
    }
    if (paidViolations.length > 0) {
      setError(formatPaidProtectionViolation(paidViolations[0], t));
      return;
    }
    setError(undefined);
    inFlightRef.current = true;
    approveMutation.mutate(reference);
  };

  const handleReject = () => {
    if (busy || inFlightRef.current || !validateComment()) return;
    if (!comment.trim()) {
      setError(t('purchase.rejectReasonRequired', '驳回时必须填写驳回原因'));
      return;
    }
    setError(undefined);
    inFlightRef.current = true;
    rejectMutation.mutate(reference);
  };

  const poLabel =
    order.purchaseNumber || t('purchase.unnumberedDraft', '未编号草稿');
  const subtitle = [
    poLabel,
    targetRev.supplierName,
    order.orderNumber
      ? `${t('purchase.payLockedRelatedOrder', '关联订单')} ${order.orderNumber}`
      : t('purchase.standaloneShort', '独立采购'),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Modal
      open
      destroyOnHidden
      width="min(880px, calc(100vw - 32px))"
      rootClassName={styles.modalRoot}
      classNames={{
        mask: styles.modalMask,
        container: styles.modalContainer,
        header: styles.modalHeader,
        body: styles.modalBody,
        footer: styles.modalFooter,
      }}
      title={
        <div className={styles.modalHeadCopy}>
          <h2 className={styles.modalTitleText}>
            {isChange
              ? t('purchase.reviewChangeModalTitle', '采购变更审批')
              : t('purchase.reviewModalTitle', '采购业务审批')}
          </h2>
          <p className={styles.modalSubtitleText}>{subtitle}</p>
        </div>
      }
      onCancel={close}
      footer={
        <div>
          {error && (
            <div className={styles.modalErrorBar} role="alert">
              {error}
            </div>
          )}
          <div className={styles.modalFooterRow}>
            <div className={styles.footerSummary}>
              <strong className="font-mono">{poLabel}</strong>
              <span className={styles.footerSep} aria-hidden="true">
                ·
              </span>
              <span>{targetRev.supplierName}</span>
            </div>
            <div className={styles.footerActions}>
              <Button onClick={close} disabled={busy}>
                {t('purchase.cancel', '取消')}
              </Button>
              <Button
                danger
                loading={rejectMutation.isPending}
                disabled={busy}
                onClick={handleReject}
              >
                {t('purchase.rejectBtn', '驳回')}
              </Button>
              <Button
                type="primary"
                loading={approveMutation.isPending}
                disabled={busy || paidViolations.length > 0}
                onClick={handleApprove}
              >
                {isChange
                  ? t('purchase.approveChangeBtn', '通过变更审批')
                  : t('purchase.approveBtn', '通过采购审批')}
              </Button>
            </div>
          </div>
        </div>
      }
    >
      <div className={styles.formStack} inert={busy}>
        <PurchaseReviewSummary
          order={order}
          isChange={isChange}
          targetRev={targetRev}
          prevRev={prevRev}
        />

        {paidViolations.length > 0 && (
          <Alert
            showIcon
            type="error"
            title={t('purchase.paidProtectionTitle', '已实付保护校验')}
            description={
              <ul className="m-0 pl-4">
                {paidViolations.map((v) => (
                  <li
                    key={
                      v.code === 'STAGE_LOWER' ? `${v.code}-${v.stage}` : v.code
                    }
                  >
                    {formatPaidProtectionViolation(v, t)}
                  </li>
                ))}
              </ul>
            }
          />
        )}

        <section
          className={styles.card}
          aria-label={t('purchase.reviewDecisionTitle', '审批决定')}
        >
          <header className={styles.cardHead}>
            <div className={styles.cardTitleWrap}>
              <div>
                <h3 className={styles.cardTitle}>
                  {t('purchase.reviewDecisionTitle', '审批决定')}
                </h3>
                <p className={styles.cardSubtitle}>
                  {t(
                    'purchase.reviewDecisionSubtitle',
                    '审批通过仅锁定采购资料并触发适用下游，不代表已完成付款、收货验收或核票',
                  )}
                </p>
              </div>
            </div>
          </header>
          <div className={styles.cardBody}>
            <div className="grid gap-3">
              <Checkbox
                checked={confirmed}
                onChange={(e) => {
                  setConfirmed(e.target.checked);
                  setDirty(true);
                  setError(undefined);
                }}
              >
                {t(
                  'purchase.reviewConfirmCheck',
                  '已核对采购必要性、预算、供应商选择、价格合理性及金额权限',
                )}
              </Checkbox>

              <Field
                label={t(
                  'purchase.reviewCommentLabel',
                  '审批意见 / 驳回原因（驳回时必填）',
                )}
              >
                {(id) => (
                  <Input.TextArea
                    id={id}
                    rows={3}
                    placeholder={t(
                      'purchase.reviewCommentPlaceholder',
                      '通过时可选填备注；驳回时必须说明具体原因…',
                    )}
                    value={comment}
                    onChange={(e) => {
                      setComment(e.target.value);
                      setDirty(true);
                      setError(undefined);
                    }}
                  />
                )}
              </Field>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
