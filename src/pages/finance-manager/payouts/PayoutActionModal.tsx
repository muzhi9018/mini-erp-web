import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  type IdempotentSubmission,
  isUncertainError,
  isVersionConflict,
  nextSubmissionSafely,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import { errorMessage, Field } from '@/pages/sales-manager/shared/ui';
import {
  approveAgentPayout,
  approveSalesPayroll,
  rejectAgentPayout,
  rejectSalesPayroll,
  submitAgentPayout,
  submitSalesPayroll,
  updateAgentPayoutAccount,
  updateSalesPayrollAccount,
} from '@/services/finance/payouts';
import type { PayoutKind } from './path';

export type PayoutActionType = 'receiver' | 'submit' | 'approve' | 'reject';

type PayoutData = Finance.SalesPayroll | Finance.AgentPayout;

export default function PayoutActionModal({
  kind,
  action,
  payout,
  onClose,
  onDone,
  onConflict,
}: {
  kind: PayoutKind;
  action: PayoutActionType;
  payout: PayoutData;
  onClose: () => void;
  onDone: (updated: PayoutData) => void;
  onConflict: () => void;
}) {
  const f = useFinanceText();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();

  const [accountName, setAccountName] = useState(payout.accountName ?? '');
  const [bankName, setBankName] = useState(payout.bankName ?? '');
  const [accountNo, setAccountNo] = useState(payout.accountNo ?? '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const submitLockRef = useRef(false);

  const mutation = useMutation({
    mutationFn: async (submission: IdempotentSubmission) => {
      const base = {
        id: String(payout.id),
        version: Number(payout.version),
        requestId: submission.requestId,
      };
      if (action === 'receiver') {
        const payload: Finance.PersonnelPayoutAccountInput = {
          ...base,
          accountName: accountName.trim(),
          bankName: bankName.trim(),
          accountNo: accountNo.trim(),
        };
        return kind === 'PAYROLL'
          ? updateSalesPayrollAccount(payload)
          : updateAgentPayoutAccount(payload);
      }
      if (action === 'reject') {
        const payload: Finance.PersonnelPayoutRejectInput = {
          ...base,
          reason: reason.trim(),
        };
        return kind === 'PAYROLL'
          ? rejectSalesPayroll(payload)
          : rejectAgentPayout(payload);
      }
      if (action === 'submit') {
        return kind === 'PAYROLL'
          ? submitSalesPayroll(base)
          : submitAgentPayout(base);
      }
      return kind === 'PAYROLL'
        ? approveSalesPayroll(base)
        : approveAgentPayout(base);
    },
    onSuccess: (updated) => {
      const number =
        'payrollNumber' in updated
          ? updated.payrollNumber
          : updated.payoutNumber;
      if (action === 'receiver') message.success(f('payoutReceiverSaved'));
      else if (action === 'submit')
        message.success(f('payoutReviewSubmitDone'));
      else if (action === 'reject') message.success(f('payoutRejectDone'));
      else {
        message.success(
          f('payoutApproveDone', {
            number:
              updated.paymentNumber ||
              ('paymentNumber' in updated ? updated.paymentNumber : '') ||
              number,
          }),
        );
      }
      allowNavigation();
      onDone(updated);
      refreshFinance(['account', 'ledger', 'purchase']);
    },
    onError: (cause) => {
      submitLockRef.current = false;
      if (isVersionConflict(cause)) {
        setError(f('payoutVersionConflict'));
        onConflict();
        return;
      }
      if (isUncertainError(cause)) {
        setError(f('payoutUncertain'));
        onConflict();
        return;
      }
      setError(errorMessage(cause, f('payoutActionFailed')));
    },
  });

  const busy = mutation.isPending;
  const closeDirty =
    action === 'receiver' || action === 'reject' ? dirty : false;
  const { allowNavigation, close } = useDirtyClose(closeDirty, busy, onClose);

  const validationError = () => {
    if (action === 'receiver') {
      if (!accountName.trim()) return f('payoutReceiverNameRequired');
      if (!bankName.trim()) return f('payoutReceiverBankRequired');
      if (!accountNo.trim()) return f('payoutReceiverAccountRequired');
    }
    if (action === 'reject' && !reason.trim()) {
      return f('payoutRejectReasonRequired');
    }
    return undefined;
  };

  const handleConfirm = () => {
    if (busy || submitLockRef.current) return;
    setError(undefined);
    const invalid = validationError();
    if (invalid) {
      setError(invalid);
      return;
    }
    const core =
      action === 'receiver'
        ? {
            id: String(payout.id),
            version: Number(payout.version),
            accountName: accountName.trim(),
            bankName: bankName.trim(),
            accountNo: accountNo.trim(),
          }
        : action === 'reject'
          ? {
              id: String(payout.id),
              version: Number(payout.version),
              reason: reason.trim(),
            }
          : { id: String(payout.id), version: Number(payout.version) };
    const submission = nextSubmissionSafely(submissionRef.current, core);
    if (!submission) {
      setError(f('secureRandomUnavailable'));
      return;
    }
    submissionRef.current = submission;
    submitLockRef.current = true;
    mutation.mutate(submission);
  };

  const titleKey =
    action === 'receiver'
      ? 'payoutReceiverTitle'
      : action === 'submit'
        ? 'payoutReviewSubmitTitle'
        : action === 'approve'
          ? 'payoutApproveTitle'
          : 'payoutRejectTitle';
  const hintKey =
    action === 'receiver'
      ? 'payoutReceiverHint'
      : action === 'submit'
        ? 'payoutReviewSubmitHint'
        : action === 'approve'
          ? 'payoutApproveHint'
          : 'payoutRejectHint';
  const hintValues: Record<string, string> | undefined =
    action === 'submit'
      ? { version: String(payout.version) }
      : action === 'approve'
        ? {
            amount: payout.amount != null ? String(payout.amount) : '—',
            payee:
              'salespersonName' in payout
                ? payout.salespersonName
                : payout.agentName,
          }
        : undefined;
  const confirmKey =
    action === 'receiver'
      ? 'save'
      : action === 'submit'
        ? 'payoutActionSubmit'
        : action === 'approve'
          ? 'payoutActionApprove'
          : 'payoutActionReject';

  return (
    <Modal
      open
      destroyOnHidden
      width={560}
      title={f(titleKey)}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={busy}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            danger={action === 'reject'}
            loading={busy}
            disabled={busy}
            onClick={handleConfirm}
          >
            {f(confirmKey)}
          </Button>
        </div>
      }
    >
      <div className="grid min-w-0 gap-3" inert={busy}>
        <Alert showIcon type="info" title={f(hintKey, hintValues)} />
        {action === 'receiver' && (
          <div className="grid min-w-0 gap-3">
            <Field label={f('payoutReceiverNameLabel')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={accountName}
                  onChange={(event) => {
                    setAccountName(event.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={f('payoutReceiverBankLabel')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={bankName}
                  onChange={(event) => {
                    setBankName(event.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={f('payoutReceiverAccountLabel')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={64}
                  className="font-mono"
                  value={accountNo}
                  onChange={(event) => {
                    setAccountNo(event.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          </div>
        )}
        {action === 'reject' && (
          <Field label={f('payoutRejectReason')} required>
            {(id) => (
              <Input.TextArea
                id={id}
                rows={3}
                maxLength={1024}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
