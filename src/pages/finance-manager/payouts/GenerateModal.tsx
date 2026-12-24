import { Alert, App, Button, Checkbox, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  cny,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
  toCents,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import {
  generateAgentPayout,
  generateSalesPayroll,
} from '@/services/finance/payouts';
import { errorMessage } from '@/utils/error';
import type { PayoutKind } from './path';
import { currentTaipeiMonth } from './shared';

export type GenerateTarget = {
  id: Finance.Id;
  name: string;
  eligible: boolean;
  amount?: number;
  detail?: string;
  disabledReason?: string;
};

export type ResultStatus =
  | 'SUCCESS'
  | 'EXISTING'
  | 'FAILED'
  | 'UNKNOWN'
  | 'SKIPPED';

type TargetResult = {
  id: Finance.Id;
  name: string;
  status: ResultStatus;
  message: string;
};

type FeedbackLevel = 'success' | 'info' | 'warning' | 'error';

type GenerateSummary = {
  level: FeedbackLevel;
  text: string;
  hasSubmittedOutcome: boolean;
};

function findRefetchError(outcome: unknown): unknown {
  if (Array.isArray(outcome)) {
    for (const item of outcome) {
      const found = findRefetchError(item);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (outcome && typeof outcome === 'object') {
    const record = outcome as { isError?: boolean; error?: unknown };
    if (record.error != null) return record.error;
    if (record.isError) return new Error('refetch failed');
  }
  return undefined;
}

function summarizeGenerateResults(
  results: TargetResult[],
  isPayroll: boolean,
  f: ReturnType<typeof useFinanceText>,
): GenerateSummary {
  let success = 0;
  let existing = 0;
  let failed = 0;
  let unknown = 0;
  let skipped = 0;
  for (const item of results) {
    if (item.status === 'SUCCESS') success += 1;
    else if (item.status === 'EXISTING') existing += 1;
    else if (item.status === 'FAILED') failed += 1;
    else if (item.status === 'UNKNOWN') unknown += 1;
    else if (item.status === 'SKIPPED') skipped += 1;
  }
  const executed = success + existing + failed + unknown;
  const hasSubmittedOutcome = success > 0 || existing > 0 || unknown > 0;
  const withSkipped = (summary: string) =>
    skipped > 0
      ? f('payoutGenerateWithSkipped', { summary, skipped })
      : summary;

  if (executed === 0) {
    return {
      level: 'info',
      text: f('payoutGenerateSummaryNoExecuted'),
      hasSubmittedOutcome: false,
    };
  }
  if (unknown > 0) {
    const details = [
      f('payoutGenerateCountSuccess', { count: success }),
      ...(existing > 0
        ? [f('payoutGenerateCountExisting', { count: existing })]
        : []),
      ...(failed > 0
        ? [f('payoutGenerateCountFailed', { count: failed })]
        : []),
      f('payoutGenerateCountUnknown', { count: unknown }),
      f('payoutGenerateCountSkipped', { count: skipped }),
    ];
    return {
      level: 'warning',
      text: f('payoutGenerateSummaryUnknown', {
        details: details.join(' · '),
      }),
      hasSubmittedOutcome: true,
    };
  }
  if (failed > 0 && success === 0 && existing === 0) {
    return {
      level: 'error',
      text: withSkipped(f('payoutGenerateSummaryAllFailed', { failed })),
      hasSubmittedOutcome: false,
    };
  }
  if (failed > 0) {
    const base =
      success > 0 && existing > 0
        ? f('payoutGenerateSummaryMixedFailed', { success, existing, failed })
        : success > 0
          ? f('payoutGenerateSummaryPartialFailed', { success, failed })
          : f('payoutGenerateSummaryExistingAndFailed', { existing, failed });
    return {
      level: 'warning',
      text: withSkipped(base),
      hasSubmittedOutcome: true,
    };
  }
  if (success === 0 && existing > 0) {
    return {
      level: 'info',
      text: withSkipped(
        f(
          isPayroll
            ? 'payoutGenerateSummaryAllExisting'
            : 'payoutGenerateCommissionSummaryAllExisting',
        ),
      ),
      hasSubmittedOutcome: true,
    };
  }
  if (success > 0 && existing > 0) {
    return {
      level: 'success',
      text: withSkipped(
        f('payoutGenerateSummarySuccessAndExisting', { success, existing }),
      ),
      hasSubmittedOutcome: true,
    };
  }
  return {
    level: 'success',
    text: withSkipped(
      f(
        isPayroll
          ? 'payoutGenerateSummaryAllSuccess'
          : 'payoutGenerateCommissionSummaryAllSuccess',
        { count: success },
      ),
    ),
    hasSubmittedOutcome,
  };
}

export default function GenerateModal({
  kind,
  payoutMonth,
  targets,
  hint,
  onClose,
  onFinished,
}: {
  kind: PayoutKind;
  payoutMonth: string;
  targets: GenerateTarget[];
  hint?: string;
  onClose: () => void;
  onFinished: () => Promise<unknown> | unknown;
}) {
  const f = useFinanceText();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();
  const isPayroll = kind === 'PAYROLL';

  const [confirmed, setConfirmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [ran, setRan] = useState(false);
  const [alertNotice, setAlertNotice] = useState<{
    type: 'warning' | 'error';
    title: string;
  }>();
  const [results, setResults] = useState<TargetResult[]>([]);
  const runningRef = useRef(false);
  const submissionMapRef = useRef<
    Record<string, IdempotentSubmission | undefined>
  >({});

  const eligible = targets.filter((target) => target.eligible);
  const { allowNavigation, close } = useDirtyClose(
    confirmed && !ran,
    running,
    onClose,
  );

  const generateOne = (target: GenerateTarget, requestId: string) =>
    kind === 'PAYROLL'
      ? generateSalesPayroll({
          payoutMonth,
          payeeId: target.id,
          requestId,
        })
      : generateAgentPayout({
          payoutMonth,
          payeeId: target.id,
          requestId,
        });

  const handleConfirm = async () => {
    if (running || runningRef.current || ran || !confirmed) return;
    setAlertNotice(undefined);
    if (!eligible.length) {
      setAlertNotice({
        type: 'error',
        title: f(
          isPayroll ? 'payoutGenerateStale' : 'payoutGenerateCommissionStale',
        ),
      });
      return;
    }
    if (payoutMonth > currentTaipeiMonth()) {
      setAlertNotice({
        type: 'error',
        title: f(
          isPayroll
            ? 'payoutGenerateFutureBlocked'
            : 'payoutGenerateCommissionFutureBlocked',
        ),
      });
      return;
    }
    runningRef.current = true;
    setRunning(true);
    setRan(true);
    const startedAt = Date.now();
    const nextResults: TargetResult[] = targets
      .filter((target) => !target.eligible)
      .map((target) => ({
        id: target.id,
        name: target.name,
        status: 'SKIPPED',
        message: target.disabledReason || '',
      }));
    for (let index = 0; index < eligible.length; index += 1) {
      const target = eligible[index];
      const key = `${payoutMonth}:${target.id}`;
      const core = { payoutMonth, payeeId: target.id };
      const submission = nextSubmissionSafely(
        submissionMapRef.current[key],
        core,
      );
      if (!submission) {
        nextResults.push({
          id: target.id,
          name: target.name,
          status: 'FAILED',
          message: f('secureRandomUnavailable'),
        });
        continue;
      }
      submissionMapRef.current[key] = submission;
      try {
        const saved = await generateOne(target, submission.requestId);
        const number =
          'payrollNumber' in saved ? saved.payrollNumber : saved.payoutNumber;
        // shortcut: backend has no created/existing flag; audit time older than batch start marks existing.
        const existing =
          saved.gmtCreate != null &&
          Number.isFinite(Date.parse(saved.gmtCreate)) &&
          Date.parse(saved.gmtCreate) < startedAt - 2000;
        const savedAmount = 'amount' in saved ? saved.amount : undefined;
        const savedCents = toCents(savedAmount);
        const targetCents = toCents(target.amount);
        const mismatch =
          existing &&
          savedCents != null &&
          targetCents != null &&
          savedCents !== targetCents;
        nextResults.push({
          id: target.id,
          name: target.name,
          status: existing ? 'EXISTING' : 'SUCCESS',
          message: mismatch
            ? f(
                isPayroll
                  ? 'payoutGenerateExistingMismatch'
                  : 'payoutGenerateCommissionExistingMismatch',
                {
                  name: target.name,
                  number,
                  generated: cny(savedAmount),
                  preview: cny(target.amount),
                },
              )
            : f(
                existing
                  ? isPayroll
                    ? 'payoutGenerateExisting'
                    : 'payoutGenerateCommissionExisting'
                  : isPayroll
                    ? 'payoutGenerateSuccess'
                    : 'payoutGenerateCommissionSuccess',
                { name: target.name, number },
              ),
        });
      } catch (cause) {
        if (isUncertainError(cause)) {
          nextResults.push({
            id: target.id,
            name: target.name,
            status: 'UNKNOWN',
            message: f(
              isPayroll
                ? 'payoutGenerateTimeout'
                : 'payoutGenerateCommissionTimeout',
              { name: target.name },
            ),
          });
          for (const rest of eligible.slice(index + 1)) {
            nextResults.push({
              id: rest.id,
              name: rest.name,
              status: 'SKIPPED',
              message: f('payoutGenerateSkipped'),
            });
          }
          break;
        }
        nextResults.push({
          id: target.id,
          name: target.name,
          status: 'FAILED',
          message: f('payoutGenerateFailed', {
            name: target.name,
            reason: errorMessage(cause, f('payoutActionFailed')),
          }),
        });
      }
    }
    setResults(
      nextResults.sort((a, b) => {
        const order: Record<ResultStatus, number> = {
          SUCCESS: 0,
          EXISTING: 1,
          FAILED: 2,
          UNKNOWN: 3,
          SKIPPED: 4,
        };
        return order[a.status] - order[b.status];
      }),
    );
    const summary = summarizeGenerateResults(nextResults, isPayroll, f);
    let refreshError: unknown;
    try {
      const finishedOutcome = await onFinished();
      const detected = findRefetchError(finishedOutcome);
      if (detected !== undefined) throw detected;
    } catch (cause) {
      refreshError = cause;
    } finally {
      runningRef.current = false;
      setRunning(false);
      allowNavigation();
    }
    if (refreshError === undefined) {
      if (summary.hasSubmittedOutcome) {
        refreshFinance(['account', 'ledger', 'purchase']);
      }
      message[summary.level](summary.text);
    } else {
      const reason = errorMessage(refreshError, f('payoutActionFailed'));
      setAlertNotice({
        type: summary.hasSubmittedOutcome ? 'warning' : 'error',
        title: f(
          summary.hasSubmittedOutcome
            ? 'payoutGenerateRefreshErrorDetail'
            : 'payoutGenerateRefreshErrorDetailFailed',
          { reason },
        ),
      });
      if (summary.hasSubmittedOutcome) {
        message.warning(
          f('payoutGenerateRefreshFailedAfterAction', {
            summary: summary.text,
          }),
        );
      } else {
        message.error(
          f('payoutGenerateRefreshFailedAfterFailure', {
            summary: summary.text,
          }),
        );
      }
    }
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={620}
      mask={{ closable: !running }}
      closable={!running}
      title={f(
        isPayroll ? 'payoutGenerateTitle' : 'payoutGenerateCommissionTitle',
      )}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={running}>
            {f(ran ? 'payoutGenerateClose' : 'cancel')}
          </Button>
          {!ran && (
            <Button
              type="primary"
              loading={running}
              disabled={running || !confirmed || !eligible.length}
              onClick={() => void handleConfirm()}
            >
              {f(running ? 'payoutGenerateRunning' : 'payoutGenerateConfirm')}
            </Button>
          )}
        </div>
      }
    >
      <div className="grid min-w-0 gap-3" inert={running}>
        <Alert
          showIcon
          type="warning"
          title={f(
            isPayroll ? 'payoutGenerateHint' : 'payoutGenerateCommissionHint',
            { month: payoutMonth },
          )}
        />
        {hint && <Alert showIcon type="info" title={hint} />}
        <div className="text-sm">
          {f(
            isPayroll
              ? 'payoutGeneratePersonHint'
              : 'payoutGenerateCommissionPersonHint',
            { count: eligible.length },
          )}
        </div>
        <div className="max-h-[300px] overflow-auto rounded border border-[var(--ant-color-border-secondary)]">
          {targets.map((target) => (
            <div
              key={String(target.id)}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ant-color-border-secondary)] px-3 py-2 text-sm last:border-b-0"
            >
              <div className="min-w-0">
                <strong>{target.name}</strong>
                {target.detail && (
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {target.detail}
                  </div>
                )}
              </div>
              {!target.eligible && (
                <span className="text-xs text-[var(--ant-color-warning-text-active)]">
                  {target.disabledReason}
                </span>
              )}
            </div>
          ))}
        </div>
        {!ran && (
          <Checkbox
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          >
            {f(
              isPayroll
                ? 'payoutGenerateCheckConfirm'
                : 'payoutGenerateCommissionCheckConfirm',
              { month: payoutMonth },
            )}
          </Checkbox>
        )}
        {results.length > 0 && (
          <section className="grid min-w-0 gap-1 rounded border border-[var(--ant-color-border-secondary)] p-3">
            <strong className="text-sm">
              {f('payoutGenerateResultTitle')}
            </strong>
            {results.map((result) => (
              <div
                key={`${result.id}-${result.status}`}
                className="text-xs"
                style={{
                  color:
                    result.status === 'FAILED'
                      ? 'var(--ant-color-error)'
                      : result.status === 'UNKNOWN'
                        ? 'var(--ant-color-warning-text-active)'
                        : result.status === 'SKIPPED'
                          ? 'var(--ant-color-text-secondary)'
                          : undefined,
                }}
              >
                {result.status === 'SKIPPED'
                  ? `${result.name}：${result.message || f('payoutGenerateSkipped')}`
                  : result.message}
              </div>
            ))}
          </section>
        )}
        {alertNotice && (
          <Alert showIcon type={alertNotice.type} title={alertNotice.title} />
        )}
      </div>
    </Modal>
  );
}
