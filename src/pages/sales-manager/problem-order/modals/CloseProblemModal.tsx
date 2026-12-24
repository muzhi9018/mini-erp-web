import { useMutation } from '@tanstack/react-query';
import { Alert, App, Modal, Tag } from 'antd';
import { useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import problemZh from '@/locales/zh-CN/problem';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { closeProblem } from '@/services/sales/salesOrderProblem';
import { errorMessage } from '@/utils/error';
import { buildCloseChecks } from '../shared';

export function CloseProblemModal({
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
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const checks = buildCloseChecks(problem);
  const allPassed = checks.every((c) => c.passed) && problem.canClose !== false;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemActionInput) => closeProblem(payload),
    onSuccess: (updated) => {
      message.success(t('problem.msgClosed', '问题单已关闭'));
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

  const handleClose = () => {
    setError(undefined);
    const core = { id: problem.id, version: problem.version };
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
      width={620}
      className={styles.problemModal}
      title={t('problem.closeModalTitle', '关闭问题单')}
      onCancel={onCancel}
      onOk={handleClose}
      okText={t('problem.closeConfirmBtn', '确认关闭')}
      confirmLoading={mutation.isPending}
      okButtonProps={{ disabled: !allPassed }}
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="info"
          title={t(
            'problem.closeModalHint',
            '人工关闭问题单前须同时满足以下全部 6 项条件；赔付结清不会自动关闭问题单。',
          )}
        />
        <div className="grid gap-2">
          {checks.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between rounded border border-[var(--ant-color-border-secondary)] px-3 py-2 text-sm"
            >
              <span>
                {t(
                  `problem.${item.labelKey}`,
                  (problemZh as Record<string, string>)[item.labelKey],
                )}
              </span>
              <Tag color={item.passed ? 'green' : 'red'}>
                {item.passed
                  ? t('problem.closeCheckPassed', '满足')
                  : t('problem.closeCheckBlocked', '未满足')}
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
