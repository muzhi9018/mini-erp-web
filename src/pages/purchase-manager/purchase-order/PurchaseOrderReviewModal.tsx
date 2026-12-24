import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Checkbox, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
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
import { formatPaidProtectionViolation, usePurchaseText } from '../shared/ui';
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
  const p = usePurchaseText();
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
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      return approvePurchaseOrder({
        id: order.id,
        revisionId: targetRev.id,
        revisionVersion: targetRev.version,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      message.success(p('approvedSuccess'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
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
      message.success(p('rejectedSuccess'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
      );
    },
  });

  const busy = approveMutation.isPending || rejectMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  const handleApprove = () => {
    if (busy) return;
    if (!confirmed) {
      setError(p('reviewConfirmRequired'));
      return;
    }
    if (paidViolations.length > 0) {
      setError(formatPaidProtectionViolation(paidViolations[0], p));
      return;
    }
    setError(undefined);
    approveMutation.mutate();
  };

  const handleReject = () => {
    if (busy) return;
    if (!comment.trim()) {
      setError(p('rejectReasonRequired'));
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
      title={isChange ? p('reviewChangeModalTitle') : p('reviewModalTitle')}
      onCancel={close}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={close} disabled={busy}>
            {p('cancel')}
          </Button>
          <Button
            danger
            loading={rejectMutation.isPending}
            disabled={busy}
            onClick={handleReject}
          >
            {p('rejectBtn')}
          </Button>
          <Button
            type="primary"
            loading={approveMutation.isPending}
            disabled={busy || paidViolations.length > 0}
            onClick={handleApprove}
          >
            {isChange ? p('approveChangeBtn') : p('approveBtn')}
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
            title={p('paidProtectionTitle')}
            description={
              <ul className="m-0 pl-4">
                {paidViolations.map((v) => (
                  <li
                    key={
                      v.code === 'STAGE_LOWER' ? `${v.code}-${v.stage}` : v.code
                    }
                  >
                    {formatPaidProtectionViolation(v, p)}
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
          {p('reviewConfirmCheck')}
        </Checkbox>

        <Field label={p('reviewComment')}>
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
