import { Alert, App, Button, Checkbox, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  cny,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
  toCents,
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
  t: TranslateFn,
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
      ? t(
          'finance.payoutGenerateWithSkipped',
          '{summary} 另有 {skipped} 人未执行。',
          { summary, skipped },
        )
      : summary;

  if (executed === 0) {
    return {
      level: 'info',
      text: t(
        'finance.payoutGenerateSummaryNoExecuted',
        '本次未执行任何生成操作。',
      ),
      hasSubmittedOutcome: false,
    };
  }
  if (unknown > 0) {
    const details = [
      t('finance.payoutGenerateCountSuccess', '已成功 {count} 人', {
        count: success,
      }),
      ...(existing > 0
        ? [
            t('finance.payoutGenerateCountExisting', '已有 {count} 份', {
              count: existing,
            }),
          ]
        : []),
      ...(failed > 0
        ? [
            t('finance.payoutGenerateCountFailed', '失败 {count} 人', {
              count: failed,
            }),
          ]
        : []),
      t('finance.payoutGenerateCountUnknown', '待确认 {count} 人', {
        count: unknown,
      }),
      t('finance.payoutGenerateCountSkipped', '未执行 {count} 人', {
        count: skipped,
      }),
    ];
    return {
      level: 'warning',
      text: t(
        'finance.payoutGenerateSummaryUnknown',
        '部分提交结果待确认（{details}），请先核对原提交结果，避免重复生成。',
        {
          details: details.join(' · '),
        },
      ),
      hasSubmittedOutcome: true,
    };
  }
  if (failed > 0 && success === 0 && existing === 0) {
    return {
      level: 'error',
      text: withSkipped(
        t(
          'finance.payoutGenerateSummaryAllFailed',
          '本次生成失败，共 {failed} 人，请查看失败原因。',
          { failed },
        ),
      ),
      hasSubmittedOutcome: false,
    };
  }
  if (failed > 0) {
    const base =
      success > 0 && existing > 0
        ? t(
            'finance.payoutGenerateSummaryMixedFailed',
            '新生成 {success} 份，已有 {existing} 份，{failed} 份生成失败，请查看失败原因。',
            { success, existing, failed },
          )
        : success > 0
          ? t(
              'finance.payoutGenerateSummaryPartialFailed',
              '已生成 {success} 份，{failed} 份生成失败，请查看失败原因。',
              { success, failed },
            )
          : t(
              'finance.payoutGenerateSummaryExistingAndFailed',
              '已有 {existing} 份未重复生成，{failed} 份生成失败，请查看失败原因。',
              { existing, failed },
            );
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
        isPayroll
          ? t(
              'finance.payoutGenerateSummaryAllExisting',
              '对应工资单均已存在，本次未重复生成。',
            )
          : t(
              'finance.payoutGenerateCommissionSummaryAllExisting',
              '对应代理佣金单均已存在，本次未重复生成。',
            ),
      ),
      hasSubmittedOutcome: true,
    };
  }
  if (success > 0 && existing > 0) {
    return {
      level: 'success',
      text: withSkipped(
        t(
          'finance.payoutGenerateSummarySuccessAndExisting',
          '新生成 {success} 份，已有 {existing} 份，未重复生成。',
          { success, existing },
        ),
      ),
      hasSubmittedOutcome: true,
    };
  }
  return {
    level: 'success',
    text: withSkipped(
      isPayroll
        ? t(
            'finance.payoutGenerateSummaryAllSuccess',
            '已成功生成 {count} 份工资单。',
            { count: success },
          )
        : t(
            'finance.payoutGenerateCommissionSummaryAllSuccess',
            '已成功生成 {count} 份代理佣金单。',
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
  const t = useI18n();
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
        title: isPayroll
          ? t(
              'finance.payoutGenerateStale',
              '月度结果已变化，请重新读取后再生成',
            )
          : t(
              'finance.payoutGenerateCommissionStale',
              '月度预览已变化，请重新读取后再生成',
            ),
      });
      return;
    }
    if (payoutMonth > currentTaipeiMonth()) {
      setAlertNotice({
        type: 'error',
        title: isPayroll
          ? t(
              'finance.payoutGenerateFutureBlocked',
              '所选发放月尚未到达，不能提前生成工资。',
            )
          : t(
              'finance.payoutGenerateCommissionFutureBlocked',
              '所选发放月尚未到达，不能提前生成代理佣金单。',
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
          message: t(
            'finance.secureRandomUnavailable',
            '当前环境缺少安全随机数能力，无法生成提交标识；请使用 HTTPS 或支持安全随机数的浏览器后重试。',
          ),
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
            ? isPayroll
              ? t(
                  'finance.payoutGenerateExistingMismatch',
                  '{name}：已存在发放单 {number}；已生成单据金额 {generated}，当前预览金额 {preview}，未覆盖原单，差额请按正向补发处理',
                  {
                    name: target.name,
                    number,
                    generated: cny(savedAmount),
                    preview: cny(target.amount),
                  },
                )
              : t(
                  'finance.payoutGenerateCommissionExistingMismatch',
                  '{name}：已存在佣金单 {number}；已生成单据金额 {generated}，当前预览金额 {preview}，未覆盖原单，差额请按正向补发处理',
                  {
                    name: target.name,
                    number,
                    generated: cny(savedAmount),
                    preview: cny(target.amount),
                  },
                )
            : existing
              ? isPayroll
                ? t(
                    'finance.payoutGenerateExisting',
                    '{name}：已存在发放单 {number}，返回原单',
                    { name: target.name, number },
                  )
                : t(
                    'finance.payoutGenerateCommissionExisting',
                    '{name}：已存在佣金单 {number}，返回原单，不覆盖已生成金额',
                    { name: target.name, number },
                  )
              : isPayroll
                ? t(
                    'finance.payoutGenerateSuccess',
                    '{name}：已生成发放单 {number}',
                    { name: target.name, number },
                  )
                : t(
                    'finance.payoutGenerateCommissionSuccess',
                    '{name}：已生成佣金单 {number}',
                    { name: target.name, number },
                  ),
        });
      } catch (cause) {
        if (isUncertainError(cause)) {
          nextResults.push({
            id: target.id,
            name: target.name,
            status: 'UNKNOWN',
            message: isPayroll
              ? t(
                  'finance.payoutGenerateTimeout',
                  '{name}：结果未确认，已重新读取月度结果，请勿重复提交；确认未生成后可用原请求重试',
                  { name: target.name },
                )
              : t(
                  'finance.payoutGenerateCommissionTimeout',
                  '{name}：结果未确认，已重新读取月度预览，请勿重复提交；确认未生成后可用原请求重试',
                  { name: target.name },
                ),
          });
          for (const rest of eligible.slice(index + 1)) {
            nextResults.push({
              id: rest.id,
              name: rest.name,
              status: 'SKIPPED',
              message: t(
                'finance.payoutGenerateSkipped',
                '未处理（前一项结果待确认，请重新读取后再继续）',
              ),
            });
          }
          break;
        }
        nextResults.push({
          id: target.id,
          name: target.name,
          status: 'FAILED',
          message: t('finance.payoutGenerateFailed', '{name}：{reason}', {
            name: target.name,
            reason: errorMessage(
              cause,
              t('finance.payoutActionFailed', '操作失败，请重试'),
            ),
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
    const summary = summarizeGenerateResults(nextResults, isPayroll, t);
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
      const reason = errorMessage(
        refreshError,
        t('finance.payoutActionFailed', '操作失败，请重试'),
      );
      setAlertNotice({
        type: summary.hasSubmittedOutcome ? 'warning' : 'error',
        title: summary.hasSubmittedOutcome
          ? t(
              'finance.payoutGenerateRefreshErrorDetail',
              '刷新最新数据失败（{reason}），请手动刷新页面核对，切勿重复提交。',
              { reason },
            )
          : t(
              'finance.payoutGenerateRefreshErrorDetailFailed',
              '刷新最新数据失败（{reason}），请稍后手动刷新页面。',
              { reason },
            ),
      });
      if (summary.hasSubmittedOutcome) {
        message.warning(
          t(
            'finance.payoutGenerateRefreshFailedAfterAction',
            '{summary} 刷新最新数据失败，请手动刷新核对，切勿重复提交。',
            {
              summary: summary.text,
            },
          ),
        );
      } else {
        message.error(
          t(
            'finance.payoutGenerateRefreshFailedAfterFailure',
            '{summary} 刷新最新数据失败，请稍后手动刷新。',
            {
              summary: summary.text,
            },
          ),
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
      title={
        isPayroll
          ? t('finance.payoutGenerateTitle', '手动生成工资')
          : t('finance.payoutGenerateCommissionTitle', '生成代理佣金单')
      }
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={running}>
            {ran
              ? t('finance.payoutGenerateClose', '关闭')
              : t('finance.cancel', '取消')}
          </Button>
          {!ran && (
            <Button
              type="primary"
              loading={running}
              disabled={running || !confirmed || !eligible.length}
              onClick={() => void handleConfirm()}
            >
              {running
                ? t('finance.payoutGenerateRunning', '正在生成…')
                : t('finance.payoutGenerateConfirm', '确认生成')}
            </Button>
          )}
        </div>
      }
    >
      <div className="grid min-w-0 gap-3" inert={running}>
        <Alert
          showIcon
          type="warning"
          title={
            isPayroll
              ? t(
                  'finance.payoutGenerateHint',
                  '仅补所选发放月份未生成的缺失工资单，不覆盖已生成单据，不重复计入基本工资和销售提成；生成不出账。二次确认月份：{month}。',
                  { month: payoutMonth },
                )
              : t(
                  'finance.payoutGenerateCommissionHint',
                  '按所选发放月份汇总上月完结且已入账的代理佣金，已生成的佣金单不重复生成，生成后需复核并整单发放。二次确认月份：{month}。',
                  { month: payoutMonth },
                )
          }
        />
        {hint && <Alert showIcon type="info" title={hint} />}
        <div className="text-sm">
          {isPayroll
            ? t(
                'finance.payoutGeneratePersonHint',
                '将为 {count} 位缺失人员逐人生成，每人独立请求，结果按人反馈。',
                { count: eligible.length },
              )
            : t(
                'finance.payoutGenerateCommissionPersonHint',
                '将为 {count} 位未生成代理逐人调用生成接口，每人独立请求，结果按人反馈。',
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
            {isPayroll
              ? t(
                  'finance.payoutGenerateCheckConfirm',
                  '我已确认发放月 {month}，仅补未生成人员，不重复计入基本工资或提成',
                  { month: payoutMonth },
                )
              : t(
                  'finance.payoutGenerateCommissionCheckConfirm',
                  '我已确认发放月份及代理佣金金额，仅生成尚未生成的佣金单。',
                  { month: payoutMonth },
                )}
          </Checkbox>
        )}
        {results.length > 0 && (
          <section className="grid min-w-0 gap-1 rounded border border-[var(--ant-color-border-secondary)] p-3">
            <strong className="text-sm">
              {t('finance.payoutGenerateResultTitle', '生成结果（按人）')}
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
                  ? `${result.name}：${result.message || t('finance.payoutGenerateSkipped', '未处理（前一项结果待确认，请重新读取后再继续）')}`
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
