import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link, useIntl } from '@umijs/max';
import { Alert, Button, Empty, Input, Progress } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import {
  businessDateText,
  businessMonthText,
  cny,
  toCents,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  paymentDetailPath,
  paymentTypeLabelKey,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';
import { payoutDetailPath, payoutListPath } from '../../payouts/path';
import {
  emptyPaymentFilter,
  type PaymentTabFilter,
  validSourceId,
} from '../paymentOrderFilters';
import {
  PaymentFilterButtons,
  PaymentOrderActions,
  PaymentStatusSelect,
} from './PaymentOrderParts';

export type PersonnelSourceQuery =
  | UseQueryResult<Finance.SalesPayroll>
  | UseQueryResult<Finance.AgentPayout>;

export function PersonnelPaymentsTab({
  tabKey,
  query,
  rows,
  draft,
  applied,
  onDraftChange,
  onAppliedChange,
  sourceQueries,
  permissions,
  onExecute,
  onResolve,
}: {
  tabKey: 'PAYROLL' | 'COMMISSION';
  query: UseQueryResult<Common.Page<Finance.PaymentOrder>>;
  rows: Finance.PaymentOrder[];
  draft: PaymentTabFilter;
  applied: PaymentTabFilter;
  onDraftChange: (next: PaymentTabFilter) => void;
  onAppliedChange: (next: PaymentTabFilter) => void;
  sourceQueries: Map<string, PersonnelSourceQuery>;
  permissions: {
    canPersonnelPayment: boolean;
    canReadPayrollSource: boolean;
    canReadCommissionSource: boolean;
    canGoPayroll: boolean;
    canGoAgentPayout: boolean;
    canExecutePay: boolean;
  };
  onExecute: (id: Finance.Id) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const p = usePurchaseText();
  const f = useFinanceText();
  const intl = useIntl();
  const { styles } = useStyles();
  const {
    canPersonnelPayment,
    canReadPayrollSource,
    canReadCommissionSource,
    canGoPayroll,
    canGoAgentPayout,
    canExecutePay,
  } = permissions;
  const isPayroll = tabKey === 'PAYROLL';
  const canReadSource = isPayroll
    ? canReadPayrollSource
    : canReadCommissionSource;

  return (
    <div className={styles.listRows}>
      <div className={styles.filters}>
        <Input
          className="w-[220px] max-w-full"
          allowClear
          aria-label={p('payFilterSourceKeyword')}
          placeholder={p('payFilterSourceKeyword')}
          value={draft.keyword}
          onChange={(event) =>
            onDraftChange({ ...draft, keyword: event.target.value })
          }
          onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
        />
        <Input
          className="w-[150px] max-w-full"
          allowClear
          aria-label={p('payFilterPayee')}
          placeholder={p('payFilterPayee')}
          value={draft.payeeName}
          onChange={(event) =>
            onDraftChange({ ...draft, payeeName: event.target.value })
          }
          onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
        />
        <Input
          className="w-[180px]"
          disabled
          aria-label={f('payoutMonth')}
          placeholder={p('payFilterMonthDisabled')}
          title={p('payFilterMonthDisabled')}
        />
        <Input
          className="w-[180px]"
          disabled
          aria-label={f('payoutFilterOrderNumber')}
          placeholder={p('payFilterOrderDisabled')}
          title={p('payFilterOrderDisabled')}
        />
        <PaymentStatusSelect
          value={draft.executionStatus}
          onChange={(val) => onDraftChange({ ...draft, executionStatus: val })}
        />
        <PaymentFilterButtons
          onQuery={() => onAppliedChange({ ...draft, page: 1 })}
          onReset={() => {
            const clean = emptyPaymentFilter();
            onDraftChange(clean);
            onAppliedChange(clean);
          }}
        />
      </div>

      {!canPersonnelPayment ? (
        <div className="p-4">
          <Alert showIcon type="warning" title={p('noAccess')} />
        </div>
      ) : query.isPending ? (
        <QueryStatus pending />
      ) : query.error ? (
        <QueryStatus error={query.error} retry={() => void query.refetch()} />
      ) : !rows.length ? (
        <div className="grid justify-items-center gap-3 py-10">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={p(
              isPayroll ? 'payPayrollEmpty' : 'payCommissionEmpty',
            )}
          />
          {(isPayroll ? canGoPayroll : canGoAgentPayout) && (
            <Button onClick={() => history.push(payoutListPath(tabKey))}>
              {p(isPayroll ? 'payGoPayroll' : 'payGoAgentPayout')}
            </Button>
          )}
        </div>
      ) : (
        <>
          <GridTable
            minimum={1500}
            alignRight={[6, 7, 8]}
            headers={[
              p('payColDoc'),
              p('paySourcePayout'),
              p('payColPeriod'),
              p('payColPayee'),
              p('payColReceiptAccount'),
              p(isPayroll ? 'payColPayrollSplit' : 'payColAgentCount'),
              p('payColLocked'),
              p('payColPaid'),
              p('payColRemaining'),
              p('payColProgress'),
              p('actions'),
            ]}
          >
            {rows.map((row) => {
              const sourceId = validSourceId(row.sourceId);
              const sourceQuery = sourceId
                ? sourceQueries.get(sourceId)
                : undefined;
              const detail = canReadSource ? sourceQuery?.data : undefined;
              const sourceFailed =
                sourceId !== undefined &&
                canReadSource &&
                sourceQuery?.isError === true;
              const locked = toCents(row.amount) ?? 0n;
              const paid = toCents(row.netPaidAmount) ?? 0n;
              const percent =
                locked > 0n ? Math.min(100, Number((paid * 100n) / locked)) : 0;
              const sourceDetailLoading =
                sourceId !== undefined &&
                canReadSource &&
                detail == null &&
                !sourceFailed;
              return (
                <tr key={String(row.id)}>
                  <td className={styles.listTitle}>
                    <Link to={`${paymentDetailPath(row.id)}?from=${tabKey}`}>
                      {row.paymentNumber}
                    </Link>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          isPayroll ? 'bg-emerald-500' : 'bg-purple-500'
                        }`}
                      />
                      {p(paymentTypeLabelKey(row.sourceType))}
                    </span>
                  </td>
                  <td>
                    {sourceId && canReadSource ? (
                      <Link to={payoutDetailPath(tabKey, sourceId)}>
                        {row.sourceNumber || sourceId}
                      </Link>
                    ) : (
                      row.sourceNumber || '—'
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {detail ? (
                      <>
                        <div>{businessMonthText(detail.payoutMonth)}</div>
                        <div className={styles.muted}>
                          {businessDateText(detail.plannedPaymentDate)}
                        </div>
                      </>
                    ) : sourceFailed ? (
                      <Button
                        type="link"
                        size="small"
                        onClick={() => void sourceQuery?.refetch()}
                      >
                        {intl.formatMessage({
                          id: 'component.retry',
                          defaultMessage: '重试',
                        })}
                      </Button>
                    ) : (
                      <span className={styles.muted}>
                        {sourceDetailLoading ? '…' : '—'}
                      </span>
                    )}
                  </td>
                  <td>{row.payeeName}</td>
                  <td>
                    <div className="text-xs">{row.accountName || '—'}</div>
                    <div className={`${styles.muted} text-xs`}>
                      {row.bankName || '—'} ·{' '}
                      <span className="font-mono">{row.accountNo || '—'}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    {isPayroll ? (
                      detail && 'baseSalary' in detail ? (
                        <div className="text-xs">
                          <div>
                            {f('payoutBaseSalaryShort')}{' '}
                            {cny(detail.baseSalary)}
                          </div>
                          <div className={styles.muted}>
                            {f('payoutCommissionShort')}{' '}
                            {cny(detail.commissionAmount)}
                          </div>
                        </div>
                      ) : (
                        <span
                          className={styles.muted}
                          title={
                            canReadPayrollSource
                              ? undefined
                              : p('payPayoutNoSourceDetail')
                          }
                        >
                          {sourceDetailLoading ? '…' : '—'}
                        </span>
                      )
                    ) : detail && 'items' in detail ? (
                      <span className="tabular-nums">
                        {detail.items?.length ?? 0}
                      </span>
                    ) : (
                      <span
                        className={styles.muted}
                        title={
                          canReadCommissionSource
                            ? undefined
                            : p('payPayoutNoSourceDetail')
                        }
                      >
                        {sourceDetailLoading ? '…' : '—'}
                      </span>
                    )}
                  </td>
                  <td className="quote-right">
                    <strong>{cny(row.amount)}</strong>
                  </td>
                  <td className="quote-right">{cny(row.netPaidAmount)}</td>
                  <td className="quote-right">{cny(row.remainingAmount)}</td>
                  <td>
                    <div className="grid gap-1">
                      <PaymentExecutionStatusTag status={row.executionStatus} />
                      <Progress
                        percent={percent}
                        size="small"
                        showInfo={false}
                      />
                    </div>
                  </td>
                  <td>
                    <PaymentOrderActions
                      row={row}
                      fromTab={tabKey}
                      canExecutePay={canExecutePay}
                      blockedFallback={p('payPaused')}
                      onExecute={onExecute}
                      onResolve={onResolve}
                    />
                  </td>
                </tr>
              );
            })}
          </GridTable>
          <footer className={styles.listPager}>
            <span className={styles.muted}>
              {p('recordCount', { count: query.data?.total ?? rows.length })}
            </span>
            <Paginator
              page={applied.page}
              total={query.data?.total ?? rows.length}
              onChange={(nextPage) =>
                onAppliedChange({ ...applied, page: nextPage })
              }
            />
          </footer>
        </>
      )}
    </div>
  );
}
