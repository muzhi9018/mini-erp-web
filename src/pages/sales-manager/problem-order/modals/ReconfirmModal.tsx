import { useMutation } from '@tanstack/react-query';
import { Link } from '@umijs/max';
import { Alert, App, Button, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  centsText,
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
  toCents,
} from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { reconfirmProblem } from '@/services/sales/salesOrderProblem';
import { errorMessage } from '@/utils/error';
import { useOrderLossSources } from '../lossSources';
import {
  computeRevisionDiff,
  isReloadableProblemError,
  ProblemDiffTable,
  problemDetailPath,
} from '../shared';

export function ReconfirmModal({
  problem,
  onCancel,
  onSaved,
  onReload,
  onEditChange,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
  onReload?: () => void;
  onEditChange?: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();
  const [error, setError] = useState<string>();
  const [reloadableError, setReloadableError] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const lossSources = useOrderLossSources({
    orderId: problem.orderId,
    currentProblemId: problem.id,
    confirmedRevision: problem.confirmedRevision,
    includeNonProblemSources: false,
  });

  const diffs = computeRevisionDiff(
    problem.confirmedRevision,
    problem.draftRevision,
  );
  const protectedItems = [...lossSources.analysis.protectedOwnItems.values()];

  const oldCompCents =
    toCents(problem.confirmedRevision?.compensationAmount ?? 0) ?? 0n;
  const newCompCents =
    toCents(problem.draftRevision?.compensationAmount ?? 0) ?? 0n;
  const paidCents = toCents(problem.paidCompensationAmount ?? 0) ?? 0n;
  const unexecutedCents = toCents(problem.unexecutedScheduledAmount ?? 0) ?? 0n;
  const excessScheduledCents =
    newCompCents < oldCompCents && paidCents + unexecutedCents > newCompCents
      ? paidCents + unexecutedCents - newCompCents
      : 0n;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemActionInput) =>
      reconfirmProblem(payload),
    onSuccess: (updated) => {
      message.success(t('problem.msgReconfirmed', '已重新确认财务变更并生效'));
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      if (isVersionConflict(cause)) {
        setReloadableError(true);
        setError(
          t(
            'problem.valVersionConflict',
            '数据已被其他操作更新，请先重新加载最新数据核对后再提交（已保留当前输入）。',
          ),
        );
      } else {
        setReloadableError(isReloadableProblemError(cause));
        setError(
          errorMessage(
            cause,
            t('problem.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      }
    },
  });

  const handleConfirm = () => {
    setError(undefined);
    setReloadableError(false);
    const core = {
      id: problem.id,
      version: problem.version,
      draftRevisionId: problem.draftRevision?.id ?? null,
      draftRevisionVersion: problem.draftRevision?.version ?? null,
      confirmedRevisionVersion: problem.confirmedRevision?.version ?? null,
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
      width={720}
      className={styles.problemModal}
      title={t('problem.reconfirmModalTitle', '重新确认财务变更方案')}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {reloadableError && onReload && (
              <Button
                size="small"
                onClick={() => {
                  void lossSources.refetchAll();
                  onReload();
                }}
              >
                {t('problem.reloadLatest', '重新加载最新数据')}
              </Button>
            )}
            {error && onEditChange && (
              <Button size="small" onClick={onEditChange}>
                {t('problem.reconfirmBackToEdit', '返回修改变更方案')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel} disabled={mutation.isPending}>
              {t('problem.cancel', '取消')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              onClick={handleConfirm}
            >
              {t('problem.reconfirmConfirmBtn', '确认生效新版本')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="warning"
          title={t(
            'problem.reconfirmModalHint',
            '重新确认后将由待确认版本替代当前生效版本并刷新经营结果；若新确认赔付总额低于现有未执行付款单合计，系统将自动作废无实付的未执行付款单并留痕。',
          )}
        />
        {problem.draftRevision?.changeReason && (
          <div className="rounded bg-[var(--ant-color-fill-quaternary)] p-3 text-xs">
            <span className="text-[var(--ant-color-text-secondary)]">
              {t('problem.detailPendingChangeReason', '变更原因')}：
            </span>
            <strong>{problem.draftRevision.changeReason}</strong>
          </div>
        )}
        {protectedItems.length > 0 && (
          <Alert
            showIcon
            type="info"
            title={t(
              'problem.reconfirmProtectedHint',
              '以下被其他有效问题单引用的损失明细将在重新确认后自动重绑定至新版本，旧版本继续保留只读历史：',
            )}
            description={
              <div className="grid gap-1 text-xs">
                {protectedItems.map((prot) => (
                  <div
                    key={prot.itemId}
                    className="flex flex-wrap items-center gap-1"
                  >
                    <span>
                      「{prot.description}」（
                      {t('problem.lossReferencedByLabel', '引用问题单')}：
                    </span>
                    {prot.referencingProblems.map((ref, idx) => (
                      <span key={String(ref.id)}>
                        {idx > 0 ? '、' : ''}
                        <Link
                          to={problemDetailPath(ref.id)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {ref.problemNumber}
                        </Link>
                        <span> ({cny(centsText(ref.amountCents))})</span>
                      </span>
                    ))}
                    <span>）</span>
                  </div>
                ))}
              </div>
            }
          />
        )}
        {excessScheduledCents > 0n && (
          <Alert
            showIcon
            type="info"
            title={t(
              'problem.reconfirmReductionPreview',
              '本次降额至 {newComp}（当前已付 {paid}、新剩余待付 {remaining}），超额未执行占用 {excess} 将在重新确认时自动作废无实付付款单或按规则缩减唯一部分已付付款单。',
              {
                newComp: cny(centsText(newCompCents)),
                paid: cny(centsText(paidCents)),
                remaining: cny(centsText(newCompCents - paidCents)),
                excess: cny(centsText(excessScheduledCents)),
              },
            )}
          />
        )}
        <ProblemDiffTable rows={diffs} />
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
