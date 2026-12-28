import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Checkbox, Input, Modal, Spin } from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { QueryStatus } from '@/components/QueryStatus';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  businessMonthText,
  centsText,
  cny,
  type IdempotentSubmission,
  isUncertainError,
  isVersionConflict,
  nextSubmissionSafely,
  normalizeBusinessMonth,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import {
  listAgentCommissions,
  listSalesCommissions,
} from '@/services/finance/commissions';
import {
  getAgentPayout,
  getSalesPayroll,
  listAgentPayouts,
  listSalesPayrolls,
  supplementAgentPayout,
  supplementSalesPayroll,
} from '@/services/finance/payouts';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
import type { PayoutKind } from './path';

type PayoutData = Finance.SalesPayroll | Finance.AgentPayout;

type SourceRow = {
  key: string;
  origin: 'DIFF' | 'MISSED';
  completionId: Finance.Id;
  originalItemId?: Finance.Id | null;
  orderNumber: string;
  customerName?: string | null;
  completionMonth?: string | null;
  entitledAmount: number;
  allocatedAmount?: number | null;
  remainingAmount?: number | null;
};

export default function SupplementModal({
  kind,
  payout,
  onClose,
  onDone,
}: {
  kind: PayoutKind;
  payout: PayoutData;
  onClose: () => void;
  onDone: (created: PayoutData) => void;
}) {
  const t = useI18n();
  const { message } = App.useApp();
  const { hasPermission } = useAccess();
  const scopeKey = useFinanceScopeKey();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();

  const originalId = String(payout.id);
  const payeeId =
    'salespersonId' in payout ? payout.salespersonId : payout.agentId;
  const completionMonth = normalizeBusinessMonth(payout.completionMonth) ?? '';
  const payoutMonth = normalizeBusinessMonth(payout.payoutMonth);
  const canReadCommission = hasPermission(
    kind === 'PAYROLL'
      ? 'finance-manager:sales-commission:query'
      : 'finance-manager:agent-commission:query',
  );

  const originalItems = useMemo(
    () =>
      (payout.items ?? []).filter(
        (item) =>
          !item.originalItemId &&
          item.entitledAmount != null &&
          toCents(item.entitledAmount) != null,
      ),
    [payout.items],
  );

  const supplementsQuery = useQuery({
    queryKey: [
      kind === 'PAYROLL'
        ? 'sales-payroll-supplements'
        : 'agent-payout-supplements',
      scopeKey,
      originalId,
    ],
    queryFn: async () => {
      const query = {
        ...(kind === 'PAYROLL'
          ? { salespersonId: payeeId }
          : { agentId: payeeId }),
        payoutMonth,
        pageNum: 1,
        pageSize: 100,
      };
      const page =
        kind === 'PAYROLL'
          ? await listSalesPayrolls(query)
          : await listAgentPayouts(query);
      const related = page.records.filter((row) =>
        kind === 'PAYROLL'
          ? (row as Finance.SalesPayroll).originalPayrollId != null &&
            String((row as Finance.SalesPayroll).originalPayrollId) ===
              originalId
          : (row as Finance.AgentPayout).originalPayoutId != null &&
            String((row as Finance.AgentPayout).originalPayoutId) ===
              originalId,
      );
      const details = await Promise.all(
        related.map((row) =>
          kind === 'PAYROLL' ? getSalesPayroll(row.id) : getAgentPayout(row.id),
        ),
      );
      const allocated: Record<string, string> = {};
      for (const detail of details) {
        for (const item of detail.items ?? []) {
          if (!item.originalItemId) continue;
          const key = String(item.originalItemId);
          const previous = toCents(allocated[key]) ?? 0n;
          const current = toCents(item.amount) ?? 0n;
          allocated[key] = centsText(previous + current);
        }
      }
      return {
        allocated,
        incomplete: page.total > page.records.length,
      };
    },
    enabled: Boolean(payoutMonth && payeeId),
    retry: false,
  });

  const missedQuery = useQuery({
    queryKey: [
      'payout-supplement-missed',
      kind,
      scopeKey,
      payeeId,
      completionMonth,
    ],
    queryFn: async () => {
      const query = {
        ...(kind === 'PAYROLL'
          ? { salespersonId: payeeId }
          : { agentId: payeeId }),
        completionMonth,
        pageNum: 1,
        pageSize: 100,
      };
      const page =
        kind === 'PAYROLL'
          ? await listSalesCommissions(query)
          : await listAgentCommissions(query);
      return {
        rows: page.records.filter((row) => {
          if (row.payoutStatus !== 'PENDING') return false;
          const amount =
            kind === 'PAYROLL'
              ? (row as Finance.SalesCommission).salespersonAmount
              : (row as Finance.AgentCommission).agentAmount;
          return amount != null && Number(amount) > 0;
        }),
        incomplete: page.total > page.records.length,
      };
    },
    enabled: canReadCommission && Boolean(payeeId && completionMonth),
    retry: false,
  });

  const sources: SourceRow[] = useMemo(() => {
    const allocatedMap = supplementsQuery.data?.allocated ?? {};
    const diffRows: SourceRow[] = [];
    for (const item of originalItems) {
      const entitled = toCents(item.entitledAmount) ?? 0n;
      const original = toCents(item.amount) ?? 0n;
      const supplement = toCents(allocatedMap[String(item.id)]) ?? 0n;
      const remaining = entitled - original - supplement;
      if (remaining <= 0n) continue;
      diffRows.push({
        key: `DIFF-${String(item.id)}`,
        origin: 'DIFF',
        completionId: item.completionId,
        originalItemId: item.id,
        orderNumber: item.orderNumber || '—',
        customerName: item.customerName,
        completionMonth: item.completionMonth,
        entitledAmount: Number(centsText(entitled)),
        allocatedAmount: Number(centsText(original + supplement)),
        remainingAmount: Number(centsText(remaining)),
      });
    }
    const missedRows: SourceRow[] = (missedQuery.data?.rows ?? []).map(
      (row) => {
        const amount =
          kind === 'PAYROLL'
            ? (row as Finance.SalesCommission).salespersonAmount
            : (row as Finance.AgentCommission).agentAmount;
        return {
          key: `MISSED-${String(row.completionId)}`,
          origin: 'MISSED',
          completionId: row.completionId,
          originalItemId: null,
          orderNumber: row.orderNumber,
          customerName: row.customerName,
          completionMonth: row.completionMonth,
          entitledAmount: Number(amount ?? 0),
          remainingAmount: Number(amount ?? 0),
        };
      },
    );
    return [...diffRows, ...missedRows];
  }, [
    kind,
    missedQuery.data?.rows,
    originalItems,
    supplementsQuery.data?.allocated,
  ]);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (supplementsQuery.isPending) return;
    setAmounts((previous) => {
      let changed = false;
      const next = { ...previous };
      for (const source of sources) {
        if (source.origin === 'DIFF' && next[source.key] == null) {
          next[source.key] = centsText(toCents(source.remainingAmount) ?? 0n);
          changed = true;
        }
      }
      return changed ? next : previous;
    });
  }, [sources, supplementsQuery.isPending]);

  const { allowNavigation, close } = useDirtyClose(dirty, busy, onClose);

  const sourcesLoading =
    supplementsQuery.isPending ||
    (canReadCommission && payeeId && completionMonth
      ? missedQuery.isPending
      : false);
  const sourcesError =
    supplementsQuery.error ||
    (canReadCommission ? missedQuery.error : undefined);
  const incomplete =
    Boolean(supplementsQuery.data?.incomplete) ||
    Boolean(missedQuery.data?.incomplete);

  const refetchSources = () => {
    void supplementsQuery.refetch();
    if (canReadCommission) void missedQuery.refetch();
  };

  const handleSubmit = async () => {
    if (busy || submitLockRef.current) return;
    setError(undefined);
    if (!reason.trim()) {
      setError(
        t('finance.payoutSupplementReasonRequired', '请填写补发原因及依据'),
      );
      return;
    }
    const chosen = sources.filter((source) => selected[source.key]);
    if (!chosen.length) {
      setError(
        t('finance.payoutSupplementItemsRequired', '请至少选择一项补发来源'),
      );
      return;
    }
    const items: Finance.PersonnelPayoutSupplementItemInput[] = [];
    for (const source of chosen) {
      if (source.origin === 'MISSED') {
        items.push({
          completionId: source.completionId,
          originalItemId: null,
          amount: source.entitledAmount,
        });
        continue;
      }
      const parsed = parseAmountResult(amounts[source.key] ?? '', {
        positive: true,
      });
      if (parsed.value == null) {
        setError(
          source.origin === 'DIFF' && parsed.reason === 'precision'
            ? t(
                'finance.amountPrecisionUnsafe',
                '金额超出前端可精确传输范围，请缩小金额后再提交。',
              )
            : t(
                'finance.payoutSupplementAmountInvalid',
                '补发金额必须大于 0 且最多两位小数',
              ),
        );
        return;
      }
      const remaining = toCents(source.remainingAmount);
      const entered = toCents(parsed.value);
      if (remaining != null && entered != null && entered > remaining) {
        setError(
          t('finance.payoutSupplementExceeds', '补发金额不能超过可补金额'),
        );
        return;
      }
      items.push({
        completionId: source.completionId,
        originalItemId: source.originalItemId ?? null,
        amount: parsed.value,
      });
    }
    items.sort((a, b) => {
      const left = `${String(a.completionId)}-${String(a.originalItemId ?? '')}`;
      const right = `${String(b.completionId)}-${String(b.originalItemId ?? '')}`;
      return left.localeCompare(right);
    });
    const core = {
      originalId,
      reason: reason.trim(),
      items: items.map((item) => ({
        completionId: String(item.completionId),
        originalItemId:
          item.originalItemId != null ? String(item.originalItemId) : null,
        amount: item.amount,
      })),
    };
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
    setBusy(true);
    try {
      const created =
        kind === 'PAYROLL'
          ? await supplementSalesPayroll({
              originalId,
              reason: reason.trim(),
              items,
              requestId: submission.requestId,
            })
          : await supplementAgentPayout({
              originalId,
              reason: reason.trim(),
              items,
              requestId: submission.requestId,
            });
      const number =
        'payrollNumber' in created
          ? created.payrollNumber
          : created.payoutNumber;
      message.success(
        t(
          'finance.payoutSupplementSuccess',
          '已生成补发单 {number}，仍需核对、复核后整单发放',
          { number },
        ),
      );
      allowNavigation();
      onDone(created);
      refreshFinance(['account', 'ledger', 'purchase']);
    } catch (cause) {
      if (isUncertainError(cause)) {
        setError(
          t(
            'finance.payoutUncertain',
            '提交结果不确定，已保留输入；请刷新详情核对，确认未生效后可用相同内容重试（沿用原请求标识）',
          ),
        );
      } else {
        setError(
          errorMessage(
            cause,
            t('finance.payoutActionFailed', '操作失败，请重试'),
          ),
        );
      }
      if (
        isVersionConflict(cause) ||
        /supplement-(exceeds|already-collected|amount-not-provable|source-invalid)/.test(
          String(
            (cause as { info?: { code?: string } } | undefined)?.info?.code ??
              '',
          ),
        )
      ) {
        refetchSources();
      }
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  const renderSourceRow = (source: SourceRow) => {
    const isMissed = source.origin === 'MISSED';
    return (
      <div
        key={source.key}
        className="grid min-w-0 gap-2 border-b border-[var(--ant-color-border-secondary)] px-3 py-2 text-sm last:border-b-0"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Checkbox
            checked={Boolean(selected[source.key])}
            onChange={(event) => {
              setSelected({
                ...selected,
                [source.key]: event.target.checked,
              });
              setDirty(true);
            }}
          >
            <span className="font-medium">{source.orderNumber}</span>
          </Checkbox>
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {source.customerName || '—'} ·{' '}
            {businessMonthText(source.completionMonth)}
          </span>
          <span className="ml-auto text-xs">
            <span className="text-[var(--ant-color-text-secondary)]">
              {t('finance.payoutEntitledAmount', '冻结应得（CNY）')}：
            </span>
            {cny(source.entitledAmount)}
          </span>
        </div>
        {isMissed ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ant-color-text-secondary)]">
            <span>
              {t(
                'finance.payoutSupplementFullAmount',
                '金额为冻结应得，漏计补发须全额',
              )}
            </span>
            <span className="ml-auto font-medium text-[var(--ant-color-text)]">
              {cny(source.entitledAmount)}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('finance.payoutSupplementAllocated', '已补发累计（CNY）')}：
              {cny(source.allocatedAmount)}
              {' · '}
              {t('finance.payoutSupplementRemaining', '剩余可补（CNY）')}：
              {cny(source.remainingAmount)}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <span className="text-xs">
                {t('finance.payoutSupplementAmount', '补发金额（CNY）')}
              </span>
              <Input
                aria-label={`${t('finance.payoutSupplementAmount', '补发金额（CNY）')}-${source.orderNumber}`}
                prefix={currencySymbol('CNY')}
                inputMode="decimal"
                className="w-[150px]"
                value={amounts[source.key] ?? ''}
                onChange={(event) => {
                  setAmounts({
                    ...amounts,
                    [source.key]: event.target.value,
                  });
                  setDirty(true);
                }}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  const diffSources = sources.filter((source) => source.origin === 'DIFF');
  const missedSources = sources.filter((source) => source.origin === 'MISSED');

  return (
    <Modal
      open
      destroyOnHidden
      width={860}
      title={t('finance.payoutActionSupplement', '正向补发')}
      onCancel={close}
      onOk={() => void handleSubmit()}
      okText={t('finance.payoutSupplementSubmit', '提交补发单')}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={busy}
      okButtonProps={{ disabled: busy || sourcesLoading }}
      cancelButtonProps={{ disabled: busy }}
    >
      <div className="grid min-w-0 gap-3" inert={busy}>
        {incomplete && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.payoutSupplementRemainingUnknown',
              '已有补发记录未完整读取，请以服务端校验为准',
            )}
          />
        )}
        {!canReadCommission && (
          <Alert
            showIcon
            type="info"
            title={
              kind === 'PAYROLL'
                ? t(
                    'finance.payoutSupplementNoSourcesPermission',
                    '缺少提成查询权限，无法读取漏计来源；仍可按原单明细核对差额。',
                  )
                : t(
                    'finance.payoutSupplementNoAgentSourcesPermission',
                    '缺少代理佣金查询权限，无法读取漏计来源；仍可按原单明细核对差额。',
                  )
            }
          />
        )}
        {sourcesError ? (
          <QueryStatus error={sourcesError} retry={refetchSources} />
        ) : sourcesLoading ? (
          <div className="flex justify-center py-6">
            <Spin />
          </div>
        ) : (
          <>
            <section>
              <h3 className="mb-2 text-sm font-semibold">
                {t('finance.payoutSupplementOriginalItems', '原单差额明细')}
              </h3>
              {diffSources.length ? (
                <div className="rounded border border-[var(--ant-color-border-secondary)]">
                  {diffSources.map(renderSourceRow)}
                </div>
              ) : (
                <p className="text-sm text-[var(--ant-color-text-secondary)]">
                  {t(
                    'finance.payoutSupplementOriginalEmpty',
                    '原单没有可差额补发的明细',
                  )}
                </p>
              )}
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold">
                {kind === 'PAYROLL'
                  ? t(
                      'finance.payoutSupplementMissed',
                      '漏计来源（待纳入提成）',
                    )
                  : t(
                      'finance.payoutSupplementMissedAgent',
                      '漏计来源（待纳入佣金）',
                    )}
              </h3>
              {missedSources.length ? (
                <div className="rounded border border-[var(--ant-color-border-secondary)]">
                  {missedSources.map(renderSourceRow)}
                </div>
              ) : (
                <p className="text-sm text-[var(--ant-color-text-secondary)]">
                  {t(
                    'finance.payoutSupplementMissedEmpty',
                    '没有待纳入的漏计来源',
                  )}
                </p>
              )}
            </section>
          </>
        )}
        <Field
          label={t('finance.payoutSupplementReasonLabel', '补发原因及依据')}
          required
        >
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
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
