import { useMutation, useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Radio, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  absAmount,
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import {
  usePurchaseText,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  errorMessage,
  Field,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import { listCompanyAccountOptions } from '@/services/finance/companyAccount';
import {
  confirmUnknownPaymentOrderFailed,
  confirmUnknownPaymentOrderSuccess,
  getPaymentOrder,
} from '@/services/finance/paymentOrder';
import { FUND_TRANSACTION_VOUCHER_MODEL } from '@/services/system/attachment';
import { clearPendingExecution } from './pendingExecution';

export default function UnknownResolveModal({
  paymentId,
  onCancel,
  onSaved,
}: {
  paymentId: Finance.Id;
  onCancel: () => void;
  onSaved: (updated: Finance.PaymentOrder) => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const scopeKey = useFinanceScopeKey();

  const paymentQuery = useQuery({
    queryKey: ['payment-order-unknown', scopeKey, paymentId],
    queryFn: () => getPaymentOrder(paymentId),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const [choice, setChoice] = useState<'SUCCESS' | 'FAILED'>('SUCCESS');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [failedReason, setFailedReason] = useState('');
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const resolveLockRef = useRef(false);

  const payment = paymentQuery.data;
  const unknownTxn = (payment?.transactions ?? []).find(
    (t) => t.status === 'UNKNOWN',
  );
  const existingAttachments = unknownTxn?.attachments ?? [];
  const existingIds = existingAttachments.map((a) => String(a.id));
  const canReadAccounts =
    hasPermission('finance-manager:company-account:query') ||
    hasPermission('finance-manager:company-account:balance-query') ||
    hasPermission('finance-manager:company-account:reconciliation') ||
    hasPermission('finance-manager:fund-transaction:query');
  const accountsQuery = useQuery({
    queryKey: ['company-account-options', 'PAYMENT', scopeKey],
    queryFn: () => listCompanyAccountOptions('PAYMENT'),
    enabled: canReadAccounts && Boolean(unknownTxn?.accountId),
    retry: false,
  });
  const resolvedAccount = (accountsQuery.data ?? []).find(
    (account) => String(account.id) === String(unknownTxn?.accountId),
  );
  const accountLabel =
    unknownTxn?.accountTitle ||
    (resolvedAccount
      ? `${resolvedAccount.title}（${resolvedAccount.bankName}）`
      : unknownTxn?.accountId != null
        ? String(unknownTxn.accountId)
        : '—');
  const personnel =
    payment?.sourceType === 'PAYROLL' || payment?.sourceType === 'COMMISSION';
  const compensation = payment?.sourceType === 'COMPENSATION';

  const successMutation = useMutation({
    mutationFn: () => {
      if (!payment || !unknownTxn) throw new Error(p('actionFailed'));
      if (personnel && payment.sourceVersion == null) {
        throw new Error(p('payPayoutSourceVersionMissing'));
      }
      const newIds = uploadedIds(files);
      const hasAnyReceipt =
        (files.length > 0 && uploadsReady(files)) ||
        (files.length === 0 && existingIds.length > 0);
      if (!hasAnyReceipt) {
        throw new Error(p('executePayReceiptRequired'));
      }
      const corePayload = {
        paymentId: payment.id,
        version: payment.version,
        ...((personnel || compensation) && payment.sourceVersion != null
          ? { sourceVersion: Number(payment.sourceVersion) }
          : {}),
        transactionId: unknownTxn.id,
        transactionVersion: Number(unknownTxn.version ?? 0),
        attachmentIds: newIds.length > 0 ? newIds : undefined,
      };
      const submission = nextSubmissionSafely(
        submissionRef.current,
        corePayload,
      );
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      return confirmUnknownPaymentOrderSuccess({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      resolveLockRef.current = false;
      clearPendingExecution(paymentId, scopeKey);
      message.success(p('resolveSuccessDone'));
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(updated);
    },
    onError: (cause) => {
      resolveLockRef.current = false;
      if (isVersionConflict(cause)) {
        setError(p('versionConflict'));
        void paymentQuery.refetch();
      } else {
        setError(errorMessage(cause, p('actionFailed')));
      }
    },
  });

  const failedMutation = useMutation({
    mutationFn: () => {
      if (!payment || !unknownTxn) throw new Error(p('actionFailed'));
      if (personnel && payment.sourceVersion == null) {
        throw new Error(p('payPayoutSourceVersionMissing'));
      }
      if (!failedReason.trim()) {
        throw new Error(p('resolveFailedReasonRequired'));
      }
      const corePayload = {
        paymentId: payment.id,
        version: payment.version,
        ...((personnel || compensation) && payment.sourceVersion != null
          ? { sourceVersion: Number(payment.sourceVersion) }
          : {}),
        transactionId: unknownTxn.id,
        transactionVersion: Number(unknownTxn.version ?? 0),
        reason: failedReason.trim(),
      };
      const submission = nextSubmissionSafely(
        submissionRef.current,
        corePayload,
      );
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      return confirmUnknownPaymentOrderFailed({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      resolveLockRef.current = false;
      clearPendingExecution(paymentId, scopeKey);
      message.success(p('resolveFailedDone'));
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(updated);
    },
    onError: (cause) => {
      resolveLockRef.current = false;
      if (isVersionConflict(cause)) {
        setError(p('versionConflict'));
        void paymentQuery.refetch();
      } else {
        setError(errorMessage(cause, p('actionFailed')));
      }
    },
  });

  const busy = successMutation.isPending || failedMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);
  const handleResolve = () => {
    if (busy || resolveLockRef.current) return;
    setError(undefined);
    resolveLockRef.current = true;
    if (choice === 'SUCCESS') {
      successMutation.mutate();
    } else {
      failedMutation.mutate();
    }
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={680}
      title={p('resolveUnknownTitle')}
      onCancel={close}
      footer={
        payment && unknownTxn ? (
          <div className="flex justify-end gap-2">
            <Button onClick={close} disabled={busy}>
              {p('cancel')}
            </Button>
            {choice === 'SUCCESS' ? (
              <Button
                type="primary"
                loading={successMutation.isPending}
                onClick={handleResolve}
              >
                {p('resolveSuccessBtn')}
              </Button>
            ) : (
              <Button
                type="primary"
                danger
                loading={failedMutation.isPending}
                onClick={handleResolve}
              >
                {p('resolveFailedBtn')}
              </Button>
            )}
          </div>
        ) : (
          <Button onClick={onCancel}>{p('close')}</Button>
        )
      }
    >
      {paymentQuery.isPending || paymentQuery.error || !payment ? (
        <QueryStatus
          pending={paymentQuery.isPending}
          error={paymentQuery.error}
          retry={() => paymentQuery.refetch()}
        />
      ) : !unknownTxn ? (
        <Alert showIcon type="info" title={p('empty')} />
      ) : (
        <div className={styles.stack} inert={busy}>
          <Alert showIcon type="warning" title={p('resolveUnknownHint')} />

          <dl className="grid gap-2 rounded border border-[var(--ant-color-warning-border)] bg-[var(--ant-color-warning-bg)] p-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('resolvePaymentNo')}
              </dt>
              <dd className="m-0 font-semibold">{payment.paymentNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('resolveOriginalTxnNo')}
              </dt>
              <dd className="m-0 font-semibold">
                {unknownTxn.ledgerNumber || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('resolveOriginalAccount')}
              </dt>
              <dd className="m-0">{accountLabel}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('colTxnAmount')}
              </dt>
              <dd className="m-0 font-semibold">
                {cny(absAmount(unknownTxn.amount))}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayTime')}
              </dt>
              <dd className="m-0">
                {unknownTxn.occurredAt ? dateText(unknownTxn.occurredAt) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayReceipt')}
              </dt>
              <dd className="m-0">
                <VoucherPreviewTrigger attachments={existingAttachments} />
              </dd>
            </div>
            {unknownTxn.reason && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('recordUnknownReason')}
                </dt>
                <dd className="m-0">{unknownTxn.reason}</dd>
              </div>
            )}
          </dl>

          <Radio.Group
            value={choice}
            onChange={(e) => {
              setChoice(e.target.value);
              setDirty(true);
              setError(undefined);
            }}
            className="grid gap-2"
          >
            <Radio value="SUCCESS">{p('resolveOptionSuccess')}</Radio>
            <Radio value="FAILED">{p('resolveOptionFailed')}</Radio>
          </Radio.Group>

          {choice === 'SUCCESS' ? (
            <div className="grid gap-3 rounded border border-[var(--ant-color-border-secondary)] p-3">
              <Alert showIcon type="info" title={p('resolveOriginalLocked')} />
              <Field
                label={p('executePayReceipt')}
                required={existingIds.length === 0}
              >
                {() => (
                  <VoucherUpload
                    model={FUND_TRANSACTION_VOUCHER_MODEL}
                    files={
                      files.length
                        ? files
                        : existingAttachments.length
                          ? toUploadFiles(existingAttachments)
                          : []
                    }
                    onChange={(nextFiles) => {
                      setFiles(nextFiles);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </div>
          ) : (
            <Field label={p('resolveFailedReason')} required>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={3}
                  maxLength={1024}
                  value={failedReason}
                  onChange={(e) => {
                    setFailedReason(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          )}

          {error && <Alert showIcon type="error" title={error} />}
        </div>
      )}
    </Modal>
  );
}
