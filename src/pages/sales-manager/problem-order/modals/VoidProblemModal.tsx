import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { voidProblem } from '@/services/sales/salesOrderProblem';
import { errorMessage } from '@/utils/error';
import { useProblemText } from '../shared';

export function VoidProblemModal({
  problem,
  onCancel,
  onSaved,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemActionInput) => voidProblem(payload),
    onSuccess: (updated) => {
      message.success(t('msgVoided'));
      allowNavigation();
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t('valVersionConflict')
          : errorMessage(cause, t('actionFailed')),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    Boolean(reason.trim()),
    mutation.isPending,
    onCancel,
  );

  const handleVoid = () => {
    setError(undefined);
    if (!reason.trim()) {
      setError(t('valVoidReasonRequired'));
      return;
    }
    const core = {
      id: problem.id,
      version: problem.version,
      reason: reason.trim(),
    };
    const sub = nextSubmissionSafely(submissionRef.current, core);
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...core, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={600}
      className={styles.problemModal}
      title={t('voidModalTitle')}
      onCancel={close}
      onOk={handleVoid}
      okText={t('voidConfirmBtn')}
      cancelText={t('cancel')}
      confirmLoading={mutation.isPending}
      okButtonProps={{ danger: true, disabled: problem.canVoid === false }}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="warning" title={t('voidModalWarning')} />
        {problem.voidBlockReason && (
          <Alert showIcon type="error" title={problem.voidBlockReason} />
        )}
        <Field label={t('voidReasonLabel')} required>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={1024}
              placeholder={t('voidReasonPlaceholder')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
