import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Checkbox, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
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
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus();

  const isChange = order.hasPendingChange && Boolean(order.openRevision);
  const targetRev = isChange
    ? (order.openRevision as Purchase.PurchaseOrderRevision)
    : (order.currentRevision as Purchase.PurchaseOrderRevision);
  const prevRev = isChange ? order.currentRevision : null;

  const [confirmed, setConfirmed] = useState(false);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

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

  const approveMutation = useMutation({
    mutationFn: () => {
      const submission = nextSubmissionSafely(submissionRef.current, {
        action: 'approve',
        id: order.id,
        revisionId: targetRev.id,
        revisionVersion: targetRev.version,
      });
      if (!submission)
        throw new Error(
          t(
            'purchase.randomUnavailable',
            '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
          ),
        );
      submissionRef.current = submission;
      return approvePurchaseOrder({
        id: order.id,
        revisionId: targetRev.id,
        revisionVersion: targetRev.version,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      message.success(
        t('purchase.approvedSuccess', '采购审批已通过，已刷新最新单据版本'),
      );
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () =>
      rejectPurchaseOrder({
        id: order.id,
        revisionId: targetRev.id,
        revisionVersion: targetRev.version,
        rejectReason: comment.trim(),
      }),
    onSuccess: (updated) => {
      message.success(t('purchase.rejectedSuccess', '已驳回采购审批'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
    },
  });

  const busy = approveMutation.isPending || rejectMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  const handleApprove = () => {
    if (busy) return;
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
    approveMutation.mutate();
  };

  const handleReject = () => {
    if (busy) return;
    if (!comment.trim()) {
      setError(t('purchase.rejectReasonRequired', '驳回时必须填写驳回原因'));
      return;
    }
    setError(undefined);
    rejectMutation.mutate();
  };

  if (!targetRev) return null;

  return (
    <Modal
      open
      destroyOnHidden
      width={
        isChange
          ? 'min(820px, calc(100vw - 32px))'
          : 'min(680px, calc(100vw - 32px))'
      }
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={
        isChange
          ? t('purchase.reviewChangeModalTitle', '采购变更审批')
          : t('purchase.reviewModalTitle', '采购业务审批')
      }
      onCancel={close}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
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
      }
    >
      <div className={styles.stack} inert={busy}>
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

        <Checkbox
          checked={confirmed}
          onChange={(e) => {
            setConfirmed(e.target.checked);
            setDirty(true);
          }}
        >
          {t(
            'purchase.reviewConfirmCheck',
            '已核对采购必要性、预算、供应商选择、价格合理性及金额权限',
          )}
        </Checkbox>

        <Field label={t('purchase.reviewComment', '审批意见 / 驳回原因')}>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={1024}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setDirty(true);
              }}
            />
          )}
        </Field>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
