import { useMutation } from '@tanstack/react-query';
import { Link } from '@umijs/max';
import { Alert, App, Button, Modal } from 'antd';
import { useRef, useState } from 'react';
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
  useProblemText,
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
  const t = useProblemText();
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
      message.success(t('msgReconfirmed'));
      refreshFinance(['problem', 'ledger']);
      onSaved(updated);
    },
    onError: (cause) => {
      if (isVersionConflict(cause)) {
        setReloadableError(true);
        setError(t('valVersionConflict'));
      } else {
        setReloadableError(isReloadableProblemError(cause));
        setError(errorMessage(cause, t('actionFailed')));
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
      width={720}
      className={styles.problemModal}
      title={t('reconfirmModalTitle')}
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
                {t('reloadLatest')}
              </Button>
            )}
            {error && onEditChange && (
              <Button size="small" onClick={onEditChange}>
                {t('reconfirmBackToEdit')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel} disabled={mutation.isPending}>
              {t('cancel')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              onClick={handleConfirm}
            >
              {t('reconfirmConfirmBtn')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="warning" title={t('reconfirmModalHint')} />
        {problem.draftRevision?.changeReason && (
          <div className="rounded bg-[var(--ant-color-fill-quaternary)] p-3 text-xs">
            <span className="text-[var(--ant-color-text-secondary)]">
              {t('detailPendingChangeReason')}：
            </span>
            <strong>{problem.draftRevision.changeReason}</strong>
          </div>
        )}
        {protectedItems.length > 0 && (
          <Alert
            showIcon
            type="info"
            title={t('reconfirmProtectedHint')}
            description={
              <div className="grid gap-1 text-xs">
                {protectedItems.map((prot) => (
                  <div
                    key={prot.itemId}
                    className="flex flex-wrap items-center gap-1"
                  >
                    <span>
                      「{prot.description}」（{t('lossReferencedByLabel')}：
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
            title={t('reconfirmReductionPreview', {
              newComp: cny(centsText(newCompCents)),
              paid: cny(centsText(paidCents)),
              remaining: cny(centsText(newCompCents - paidCents)),
              excess: cny(centsText(excessScheduledCents)),
            })}
          />
        )}
        <ProblemDiffTable rows={diffs} />
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
