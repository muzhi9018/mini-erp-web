import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Checkbox, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import {
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
  toCents,
} from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  Field,
  GridTable,
} from '@/pages/sales-manager/shared/ui';
import {
  approvePurchaseOrder,
  rejectPurchaseOrder,
} from '@/services/purchase/purchaseOrder';
import { validateChangePaidProtection } from '../shared/model';
import {
  stageLabelKey,
  termLabelKey,
  usePurchaseText,
  VoucherPreviewTrigger,
} from '../shared/ui';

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

  const termText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) return '—';
    const base = p(termLabelKey(rev.paymentTerm));
    if (rev.paymentTerm === 'SPLIT') {
      return `${base}：${p('stageDeposit')} ${cny(rev.depositAmount)} + ${p('stageBalance')} ${cny(rev.balanceAmount)}`;
    }
    return base;
  };

  const invoiceConditionText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) return '—';
    if (!rev.invoiceRequired) return p('invoiceNotRequired');
    return p(
      rev.paymentTerm === 'SPLIT'
        ? 'invoiceRequiredSplitLabel'
        : 'invoiceRequiredLabel',
    );
  };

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
      setError(formatViolation(paidViolations[0]));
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
      width={isChange ? 820 : 680}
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
        {isChange && targetRev.changeReason && (
          <Alert
            showIcon
            type="warning"
            title={`${p('changeReason')}：${targetRev.changeReason}`}
          />
        )}

        {isChange && prevRev ? (
          <GridTable
            minimum={560}
            headers={[p('diffField'), p('diffBefore'), p('diffAfter')]}
          >
            <tr>
              <td>{p('colSupplier')}</td>
              <td>{prevRev.supplierName}</td>
              <td
                className={
                  prevRev.supplierId !== targetRev.supplierId
                    ? 'font-semibold text-[var(--ant-color-primary-text)]'
                    : ''
                }
              >
                {targetRev.supplierName}
              </td>
            </tr>
            <tr>
              <td>{p('colTotalAmount')}</td>
              <td>{cny(prevRev.totalAmount)}</td>
              <td
                className={
                  prevRev.totalAmount !== targetRev.totalAmount
                    ? 'font-semibold text-[var(--ant-color-primary-text)]'
                    : ''
                }
              >
                {cny(targetRev.totalAmount)}
              </td>
            </tr>
            <tr>
              <td>{p('colEmployeeAdvance')}</td>
              <td>
                {cny(prevRev.advanceAmount)}
                {prevRev.employeeName ? ` · ${prevRev.employeeName}` : ''}
                {prevRev.advanceAttachments?.length ? (
                  <span className="ml-2">
                    <VoucherPreviewTrigger
                      attachments={prevRev.advanceAttachments}
                    />
                  </span>
                ) : null}
              </td>
              <td
                className={
                  prevRev.advanceAmount !== targetRev.advanceAmount ||
                  prevRev.employeeId !== targetRev.employeeId
                    ? 'font-semibold text-[var(--ant-color-primary-text)]'
                    : ''
                }
              >
                {cny(targetRev.advanceAmount)}
                {targetRev.employeeName ? ` · ${targetRev.employeeName}` : ''}
                {targetRev.advanceAttachments?.length ? (
                  <span className="ml-2">
                    <VoucherPreviewTrigger
                      attachments={targetRev.advanceAttachments}
                    />
                  </span>
                ) : null}
              </td>
            </tr>
            <tr>
              <td>{p('colCompanyDirect')}</td>
              <td>{cny(prevRev.directAmount)}</td>
              <td
                className={
                  prevRev.directAmount !== targetRev.directAmount
                    ? 'font-semibold text-[var(--ant-color-primary-text)]'
                    : ''
                }
              >
                {cny(targetRev.directAmount)}
              </td>
            </tr>
            {((prevRev.directAmount ?? 0) > 0 ||
              (targetRev.directAmount ?? 0) > 0) && (
              <>
                <tr>
                  <td>{p('supplierPaymentTerm')}</td>
                  <td>{termText(prevRev)}</td>
                  <td
                    className={
                      prevRev.paymentTerm !== targetRev.paymentTerm ||
                      prevRev.depositAmount !== targetRev.depositAmount
                        ? 'font-semibold text-[var(--ant-color-primary-text)]'
                        : ''
                    }
                  >
                    {termText(targetRev)}
                  </td>
                </tr>
                <tr>
                  <td>{p('invoiceRequiredLabel')}</td>
                  <td>{invoiceConditionText(prevRev)}</td>
                  <td>{invoiceConditionText(targetRev)}</td>
                </tr>
              </>
            )}
          </GridTable>
        ) : (
          <dl className="grid gap-3 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('filterPurchaseNumber')}
              </dt>
              <dd className="m-0 font-semibold">
                {order.purchaseNumber || p('unnumberedDraft')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('externalNumber')}
              </dt>
              <dd className="m-0 font-mono">
                {order.externalNumber || p('notFilled')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('colSupplier')}
              </dt>
              <dd className="m-0 font-semibold">{targetRev.supplierName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('colTotalAmount')}
              </dt>
              <dd className="m-0 font-semibold">
                {cny(targetRev.totalAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('colEmployeeAdvance')}
              </dt>
              <dd className="m-0">
                {cny(targetRev.advanceAmount)}
                {targetRev.employeeName ? ` · ${targetRev.employeeName}` : ''}
                {targetRev.advanceAttachments?.length ? (
                  <span className="ml-2">
                    <VoucherPreviewTrigger
                      attachments={targetRev.advanceAttachments}
                    />
                  </span>
                ) : null}
              </dd>
            </div>
            {(targetRev.directAmount ?? 0) > 0 && (
              <>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('colCompanyDirect')}
                  </dt>
                  <dd className="m-0">{cny(targetRev.directAmount)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('supplierPaymentTerm')}
                  </dt>
                  <dd className="m-0">{termText(targetRev)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('invoiceRequiredLabel')}
                  </dt>
                  <dd className="m-0">{invoiceConditionText(targetRev)}</dd>
                </div>
              </>
            )}
          </dl>
        )}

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
                    {formatViolation(v)}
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
