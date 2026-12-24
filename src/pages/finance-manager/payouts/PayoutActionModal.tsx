import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  type IdempotentSubmission,
  isUncertainError,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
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
import { errorMessage } from '@/utils/error';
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
  const t = useI18n();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();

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
      if (action === 'receiver')
        message.success(t('finance.payoutReceiverSaved', '收款资料快照已保存'));
      else if (action === 'submit')
        message.success(t('finance.payoutReviewSubmitDone', '已提交复核'));
      else if (action === 'reject')
        message.success(t('finance.payoutRejectDone', '已退回该发放单'));
      else {
        message.success(
          t('finance.payoutApproveDone', '复核已通过，已生成付款单 {number}', {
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
        setError(
          t(
            'finance.payoutVersionConflict',
            '数据版本已更新，已重新读取最新详情，请核对后再提交',
          ),
        );
        onConflict();
        return;
      }
      if (isUncertainError(cause)) {
        setError(
          t(
            'finance.payoutUncertain',
            '提交结果不确定，已保留输入；请刷新详情核对，确认未生效后可用相同内容重试（沿用原请求标识）',
          ),
        );
        onConflict();
        return;
      }
      setError(
        errorMessage(
          cause,
          t('finance.payoutActionFailed', '操作失败，请重试'),
        ),
      );
    },
  });

  const busy = mutation.isPending;
  const closeDirty =
    action === 'receiver' || action === 'reject' ? dirty : false;
  const { allowNavigation, close } = useDirtyClose(closeDirty, busy, onClose);

  const validationError = () => {
    if (action === 'receiver') {
      if (!accountName.trim())
        return t('finance.payoutReceiverNameRequired', '请填写收款户名');
      if (!bankName.trim())
        return t('finance.payoutReceiverBankRequired', '请填写开户银行');
      if (!accountNo.trim())
        return t('finance.payoutReceiverAccountRequired', '请填写收款账号');
    }
    if (action === 'reject' && !reason.trim()) {
      return t('finance.payoutRejectReasonRequired', '请填写退回原因');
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
      setError(
        t(
          'finance.secureRandomUnavailable',
          '当前环境缺少安全随机数能力，无法生成提交标识；请使用 HTTPS 或支持安全随机数的浏览器后重试。',
        ),
      );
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
      title={t(
        `finance.${titleKey}`,
        (financeZh as Record<string, string>)[titleKey],
      )}
      onCancel={close}
      onOk={handleConfirm}
      okText={t(
        `finance.${confirmKey}`,
        (financeZh as Record<string, string>)[confirmKey],
      )}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={busy}
      okButtonProps={{ danger: action === 'reject', disabled: busy }}
      cancelButtonProps={{ disabled: busy }}
    >
      <div className="grid min-w-0 gap-3" inert={busy}>
        <Alert
          showIcon
          type="info"
          title={t(
            `finance.${hintKey}`,
            (financeZh as Record<string, string>)[hintKey],
            hintValues,
          )}
        />
        {action === 'receiver' && (
          <div className="grid min-w-0 gap-3">
            <Field
              label={t('finance.payoutReceiverNameLabel', '收款户名')}
              required
            >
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
            <Field
              label={t('finance.payoutReceiverBankLabel', '开户银行')}
              required
            >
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
            <Field
              label={t('finance.payoutReceiverAccountLabel', '收款账号')}
              required
            >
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
          <Field label={t('finance.payoutRejectReason', '退回原因')} required>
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
