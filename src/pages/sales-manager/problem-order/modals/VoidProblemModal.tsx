import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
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

export function VoidProblemModal({
  problem,
  onCancel,
  onSaved,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
}) {
  const t = useI18n();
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
      message.success(t('problem.msgVoided', '问题单已作废'));
      allowNavigation();
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'problem.valVersionConflict',
              '数据已被其他操作更新，请先重新加载最新数据核对后再提交（已保留当前输入）。',
            )
          : errorMessage(
              cause,
              t('problem.actionFailed', '操作失败，请稍后重试'),
            ),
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
      setError(t('problem.valVoidReasonRequired', '请填写作废原因'));
      return;
    }
    const core = {
      id: problem.id,
      version: problem.version,
      reason: reason.trim(),
    };
    const sub = nextSubmissionSafely(submissionRef.current, core);
    if (!sub) {
      setError(
        t(
          'problem.valRandomUnavailable',
          '当前浏览器不支持安全随机生成，无法创建幂等请求键',
        ),
      );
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
      title={t('problem.voidModalTitle', '作废问题单')}
      onCancel={close}
      onOk={handleVoid}
      okText={t('problem.voidConfirmBtn', '确认作废')}
      cancelText={t('problem.cancel', '取消')}
      confirmLoading={mutation.isPending}
      okButtonProps={{ danger: true, disabled: problem.canVoid === false }}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="warning"
          title={t(
            'problem.voidModalWarning',
            '作废后问题单将永久变为只读终态，退出有效经营计损并作废全部未执行赔付付款单；若已发生过任何真实赔付或存在待核对交易，则永久禁止作废。',
          )}
        />
        {problem.voidBlockReason && (
          <Alert showIcon type="error" title={problem.voidBlockReason} />
        )}
        <Field label={t('problem.voidReasonLabel', '作废原因')} required>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={1024}
              placeholder={t(
                'problem.voidReasonPlaceholder',
                '请填写作废原因（必填）',
              )}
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
