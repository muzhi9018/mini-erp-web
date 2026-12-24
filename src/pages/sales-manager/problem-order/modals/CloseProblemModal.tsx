import { useMutation } from '@tanstack/react-query';
import { Alert, App, Modal, Tag } from 'antd';
import { useRef, useState } from 'react';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { closeProblem } from '@/services/sales/salesOrderProblem';
import { errorMessage } from '@/utils/error';
import { buildCloseChecks, useProblemText } from '../shared';

export function CloseProblemModal({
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
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const checks = buildCloseChecks(problem);
  const allPassed = checks.every((c) => c.passed) && problem.canClose !== false;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemActionInput) => closeProblem(payload),
    onSuccess: (updated) => {
      message.success(t('msgClosed'));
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

  const handleClose = () => {
    setError(undefined);
    const core = { id: problem.id, version: problem.version };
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
      width={620}
      className={styles.problemModal}
      title={t('closeModalTitle')}
      onCancel={onCancel}
      onOk={handleClose}
      okText={t('closeConfirmBtn')}
      confirmLoading={mutation.isPending}
      okButtonProps={{ disabled: !allPassed }}
    >
      <div className={styles.stack}>
        <Alert showIcon type="info" title={t('closeModalHint')} />
        <div className="grid gap-2">
          {checks.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between rounded border border-[var(--ant-color-border-secondary)] px-3 py-2 text-sm"
            >
              <span>{t(item.labelKey)}</span>
              <Tag color={item.passed ? 'green' : 'red'}>
                {t(item.passed ? 'closeCheckPassed' : 'closeCheckBlocked')}
              </Tag>
            </div>
          ))}
        </div>
        {problem.closeBlockReasons && problem.closeBlockReasons.length > 0 && (
          <Alert
            showIcon
            type="warning"
            title={problem.closeBlockReasons.join('；')}
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
