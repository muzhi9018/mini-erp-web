import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Checkbox, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import {
  InvoiceStatusTag,
  usePurchaseText,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import {
  approveReimbursement,
  rejectReimbursement,
} from '@/services/finance/reimbursementOrder';
import { errorMessage } from '@/utils/error';

export default function ReimbursementOrderReviewModal({
  reimbursement,
  onCancel,
  onSaved,
  restoreFocusTrigger,
}: {
  reimbursement: Finance.ReimbursementOrder;
  onCancel: () => void;
  onSaved: (updated: Finance.ReimbursementOrder) => void;
  restoreFocusTrigger?: HTMLElement | null;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus(
    () =>
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main button:not(:disabled)',
      ) ??
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main input:not(:disabled)',
      ),
    restoreFocusTrigger,
  );

  const [check1, setCheck1] = useState(false);
  const [check2, setCheck2] = useState(false);
  const [check3, setCheck3] = useState(false);
  const initialAccountName =
    reimbursement.accountName || reimbursement.employeeName || '';
  const initialBankName = reimbursement.bankName ?? '';
  const initialAccountNo = reimbursement.accountNo ?? '';
  const [accountName, setAccountName] = useState(initialAccountName);
  const [bankName, setBankName] = useState(initialBankName);
  const [accountNo, setAccountNo] = useState(initialAccountNo);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const approveMutation = useMutation({
    mutationFn: () => {
      if (!check1 || !check2 || !check3) {
        throw new Error(p('reimbChecksRequired'));
      }
      if (!accountName.trim()) throw new Error(p('accountNameRequired'));
      if (!bankName.trim()) throw new Error(p('bankNameRequired'));
      if (!accountNo.trim()) throw new Error(p('accountNoRequired'));
      const corePayload = {
        id: reimbursement.id,
        version: reimbursement.version,
        accountName: accountName.trim(),
        bankName: bankName.trim(),
        // 严格保留原始账号文本与前导零
        accountNo: accountNo.trim(),
      };
      const submission = nextSubmissionSafely(
        submissionRef.current,
        corePayload,
      );
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      return approveReimbursement({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      message.success(p('reimbApprovedSuccess'));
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
    mutationFn: () => {
      if (!comment.trim()) throw new Error(p('rejectReasonRequired'));
      return rejectReimbursement({
        id: reimbursement.id,
        version: reimbursement.version,
        rejectReason: comment.trim(),
      });
    },
    onSuccess: (updated) => {
      message.success(p('reimbRejectedSuccess'));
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
  const dirty =
    check1 ||
    check2 ||
    check3 ||
    accountName !== initialAccountName ||
    bankName !== initialBankName ||
    accountNo !== initialAccountNo ||
    comment.trim() !== '';
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  return (
    <Modal
      open
      destroyOnHidden
      width="min(880px, calc(100vw - 32px))"
      title={`${p('reimbReviewTitle')} · ${reimbursement.reimbursementNumber || reimbursement.id}`}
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
            onClick={() => {
              if (busy) return;
              setError(undefined);
              rejectMutation.mutate();
            }}
          >
            {p('reimbRejectBtn')}
          </Button>
          <Button
            type="primary"
            loading={approveMutation.isPending}
            disabled={busy}
            onClick={() => {
              if (busy) return;
              setError(undefined);
              approveMutation.mutate();
            }}
          >
            {p('reimbApproveBtn')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={busy}>
        <dl className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('reimbColDoc')}
            </dt>
            <dd className="m-0 font-semibold">
              {reimbursement.reimbursementNumber} ·{' '}
              {reimbursement.purchaseNumber}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('reimbColAmount')}
            </dt>
            <dd className="m-0 font-semibold text-[var(--ant-color-success)]">
              {cny(reimbursement.amount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('advanceEmployee')}
            </dt>
            <dd className="m-0">{reimbursement.employeeName || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('progressInvoice')}
            </dt>
            <dd className="m-0 flex flex-wrap items-center gap-1.5">
              <InvoiceStatusTag status={reimbursement.invoiceStatus} />
              <span className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('reimbInvoiceNotice')}
              </span>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('advanceVoucher')}
            </dt>
            <dd className="m-0 flex flex-wrap gap-3">
              <VoucherPreviewTrigger
                attachments={reimbursement.advanceAttachments}
              />
              {reimbursement.supplementAttachments?.length ? (
                <VoucherPreviewTrigger
                  attachments={reimbursement.supplementAttachments}
                  label={`${p('reimbActionSupplement')} (${reimbursement.supplementAttachments.length})`}
                />
              ) : null}
            </dd>
          </div>
        </dl>

        <div className={`${styles.groupHint} !mb-0`} role="note">
          {p('reimbReviewNotice')}
        </div>

        <div className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3">
          <Checkbox
            checked={check1}
            onChange={(e) => setCheck1(e.target.checked)}
          >
            {p('reimbCheck1')}
          </Checkbox>
          <Checkbox
            checked={check2}
            onChange={(e) => setCheck2(e.target.checked)}
          >
            {p('reimbCheck2')}
          </Checkbox>
          <Checkbox
            checked={check3}
            onChange={(e) => setCheck3(e.target.checked)}
          >
            {p('reimbCheck3')}
          </Checkbox>
        </div>

        <div className="grid gap-3 rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
          <div className="text-xs font-semibold text-[var(--ant-color-primary-text)]">
            {p('reimbPayeeSection')}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={p('accountName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                />
              )}
            </Field>
            <Field label={p('bankName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              )}
            </Field>
            <Field label={p('accountNo')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={64}
                  className="font-mono"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                />
              )}
            </Field>
          </div>
        </div>

        <Field label={p('reimbReviewComment')}>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={2}
              maxLength={1024}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          )}
        </Field>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
