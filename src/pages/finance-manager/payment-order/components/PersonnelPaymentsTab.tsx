import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link, useIntl } from '@umijs/max';
import { Alert, Button, Empty, Input, Select, Tag, Tooltip } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import {
  businessMonthText,
  cny,
  toCents,
} from '@/pages/finance-manager/shared';
import {
  type PurchaseTextKey,
  paymentDetailPath,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';
import { payoutDetailPath, payoutListPath } from '../../payouts/path';
import {
  emptyPaymentFilter,
  type PaymentTabFilter,
  validSourceId,
} from '../paymentOrderFilters';
import { PaymentFilterButtons } from './PaymentOrderParts';

export type PersonnelSourceQuery =
  | UseQueryResult<Finance.SalesPayroll>
  | UseQueryResult<Finance.AgentPayout>;

const payoutStatusLabelKey: Record<
  Finance.PaymentExecutionStatus,
  PurchaseTextKey
> = {
  PENDING: 'payPayrollStatusPending',
  PARTIAL: 'payPayrollStatusPartial',
  PAID: 'payPayrollStatusPaid',
  UNKNOWN: 'payPayrollStatusUnknown',
  PAUSED: 'payPayrollStatusPaused',
  VOIDED: 'payPayrollStatusVoided',
};

const payoutStatusColor: Record<Finance.PaymentExecutionStatus, string> = {
  PENDING: 'warning',
  PARTIAL: 'processing',
  PAID: 'success',
  UNKNOWN: 'orange',
  PAUSED: 'warning',
  VOIDED: 'default',
};

export function personnelStatusLabelKey(
  row: Pick<
    Finance.PaymentOrder,
    'executionStatus' | 'netPaidAmount' | 'amount'
  >,
): PurchaseTextKey {
  if (
    row.executionStatus === 'PAID' &&
    (toCents(row.netPaidAmount) ?? 0n) < (toCents(row.amount) ?? 0n)
  ) {
    return 'payPayrollStatusPaidRefund';
  }
  return payoutStatusLabelKey[row.executionStatus] ?? 'payPayrollStatusPending';
}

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
  const hasFilter = Boolean(
    applied.keyword || applied.payeeName || applied.executionStatus,
  );
  const reset = () => {
    const clean = emptyPaymentFilter();
    onDraftChange(clean);
    onAppliedChange(clean);
  };

  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <div className={styles.filters}>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p(
              isPayroll ? 'payPayrollFilterQuery' : 'payCommissionFilterQuery',
            )}
          </span>
          <Input
            style={{ width: 230, maxWidth: '100%' }}
            allowClear
            aria-label={p(
              isPayroll ? 'payPayrollFilterQuery' : 'payCommissionFilterQuery',
            )}
            placeholder={p(
              isPayroll
                ? 'payPayrollFilterQueryPlaceholder'
                : 'payCommissionFilterQueryPlaceholder',
            )}
            value={draft.keyword}
            onChange={(event) =>
              onDraftChange({ ...draft, keyword: event.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p(
              isPayroll ? 'payPayrollFilterParty' : 'payCommissionFilterParty',
            )}
          </span>
          <Input
            style={{ width: 190, maxWidth: '100%' }}
            allowClear
            aria-label={p(
              isPayroll ? 'payPayrollFilterParty' : 'payCommissionFilterParty',
            )}
            placeholder={p(
              isPayroll
                ? 'payPayrollFilterPartyPlaceholder'
                : 'payCommissionFilterPartyPlaceholder',
            )}
            value={draft.payeeName}
            onChange={(event) =>
              onDraftChange({ ...draft, payeeName: event.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('payPayrollStatusLabel')}
          </span>
          <Select
            style={{ width: 170 }}
            allowClear
            aria-label={p('payPayrollStatusLabel')}
            placeholder={p('reimbFilterStatusAll')}
            value={draft.executionStatus}
            options={(
              Object.keys(
                payoutStatusLabelKey,
              ) as Finance.PaymentExecutionStatus[]
            ).map((value) => ({
              value,
              label: p(payoutStatusLabelKey[value]),
            }))}
            onChange={(val) =>
              onDraftChange({ ...draft, executionStatus: val })
            }
          />
        </div>
        <PaymentFilterButtons
          onQuery={() => onAppliedChange({ ...draft, page: 1 })}
          onReset={reset}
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
              hasFilter
                ? isPayroll
                  ? 'payPayrollNoMatch'
                  : 'payCommissionNoMatch'
                : isPayroll
                  ? 'payPayrollEmpty'
                  : 'payCommissionEmpty',
            )}
          />
          {hasFilter ? (
            <Button onClick={reset}>{p('reset')}</Button>
          ) : (
            <>
              <span className={`${styles.muted} max-w-[520px] text-center`}>
                {p(
                  isPayroll ? 'payPayrollEmptyHint' : 'payCommissionEmptyHint',
                )}
              </span>
              {(isPayroll ? canGoPayroll : canGoAgentPayout) && (
                <Button onClick={() => history.push(payoutListPath(tabKey))}>
                  {p(isPayroll ? 'payGoPayroll' : 'payGoAgentPayout')}
                </Button>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          <GridTable
            minimum={1053}
            widths={
              isPayroll
                ? [154, 76, 271, 164, 119, 84, 185]
                : [154, 196, 174, 196, 99, 84, 150]
            }
            alignRight={[4]}
            headers={[
              p(isPayroll ? 'payColPayrollDoc' : 'payColCommissionDoc'),
              p(isPayroll ? 'payColPayrollParty' : 'payColCommissionParty'),
              p('payColAttribution'),
              p('payColReceiptAccount'),
              p('payColTotalDue'),
              p('status'),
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
              const sourceLoading =
                sourceId !== undefined &&
                canReadSource &&
                detail == null &&
                !sourceFailed;
              const personName = isPayroll
                ? detail && 'salespersonName' in detail
                  ? detail.salespersonName
                  : ''
                : detail && 'agentName' in detail
                  ? detail.agentName
                  : '';
              const personId = isPayroll
                ? detail && 'salespersonId' in detail
                  ? detail.salespersonId
                  : ''
                : detail && 'agentId' in detail
                  ? detail.agentId
                  : '';
              const statusLabel = p(personnelStatusLabelKey(row));
              const canShowPay =
                canExecutePay &&
                !row.hasUnknownTransaction &&
                row.executionStatus !== 'PAID' &&
                row.executionStatus !== 'VOIDED' &&
                (toCents(row.remainingAmount) ?? 0n) > 0n;
              const sourceUrl = canReadSource
                ? payoutDetailPath(tabKey, sourceId ?? row.sourceId ?? '')
                : `${paymentDetailPath(row.id)}?from=${tabKey}`;
              const docText =
                canReadSource && sourceId
                  ? row.sourceNumber || sourceId
                  : row.paymentNumber;
              return (
                <tr key={String(row.id)}>
                  <td className={styles.listTitle}>
                    {canReadSource && sourceId ? (
                      <Link className="whitespace-nowrap" to={sourceUrl}>
                        {docText}
                      </Link>
                    ) : (
                      <span className="whitespace-nowrap font-mono">
                        {docText}
                      </span>
                    )}
                    <span className="text-xs text-[var(--ant-color-text-secondary)]">
                      {detail?.plannedPaymentDate ? (
                        p('payPlannedPayout', {
                          date: detail.plannedPaymentDate,
                        })
                      ) : sourceFailed ? (
                        <Button
                          type="link"
                          size="small"
                          className="!h-auto !p-0 text-xs"
                          onClick={() => void sourceQuery?.refetch()}
                        >
                          {intl.formatMessage({
                            id: 'component.retry',
                            defaultMessage: '重试',
                          })}
                        </Button>
                      ) : (
                        <span
                          title={
                            canReadSource
                              ? undefined
                              : p('payPayoutNoSourceDetail')
                          }
                        >
                          {sourceLoading ? '…' : '—'}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    <div>{personName || row.payeeName || '—'}</div>
                    {personId && (
                      <div className={`${styles.muted} text-xs`}>
                        {personId}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {detail ? (
                      <>
                        <div>
                          {p('payMonthMeta', {
                            month: businessMonthText(detail.payoutMonth),
                            type: p(
                              isPayroll
                                ? 'payPayrollSourceLabel'
                                : 'payCommissionSourceLabel',
                            ),
                          })}
                        </div>
                        <div className={`${styles.muted} text-xs`}>
                          {isPayroll && 'baseSalary' in detail
                            ? p('paySalarySplit', {
                                base: cny(detail.baseSalary),
                                commission: cny(detail.commissionAmount),
                              })
                            : detail && 'items' in detail
                              ? p('payCommissionItems', {
                                  count: detail.items?.length ?? 0,
                                })
                              : '—'}
                        </div>
                      </>
                    ) : sourceFailed ? (
                      <span className={styles.muted}>—</span>
                    ) : (
                      <span className={styles.muted}>
                        {sourceLoading ? '…' : '—'}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="text-xs">{row.accountName || '—'}</div>
                    <div className={`${styles.muted} text-xs`}>
                      {row.bankName || '—'} ·{' '}
                      <span className="font-mono">{row.accountNo || '—'}</span>
                    </div>
                  </td>
                  <td className="quote-right whitespace-nowrap">
                    <strong className="tabular-nums">{cny(row.amount)}</strong>
                  </td>
                  <td>
                    <Tag
                      color={
                        payoutStatusColor[row.executionStatus] ?? 'default'
                      }
                    >
                      {statusLabel}
                    </Tag>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-start justify-end gap-x-2">
                      <Button
                        type="link"
                        size="small"
                        onClick={() =>
                          history.push(
                            canReadSource && sourceId
                              ? payoutDetailPath(tabKey, sourceId)
                              : `${paymentDetailPath(row.id)}?from=${tabKey}`,
                          )
                        }
                      >
                        {p('detail')}
                      </Button>
                      {canExecutePay && row.hasUnknownTransaction && (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => onResolve(row.id)}
                        >
                          {p('reimbActionResolveUnknown')}
                        </Button>
                      )}
                      {canShowPay && (
                        <Tooltip
                          title={
                            !row.executable
                              ? row.blockReason || p('payPayoutNotApproved')
                              : undefined
                          }
                        >
                          <span>
                            <Button
                              type="link"
                              size="small"
                              disabled={!row.executable}
                              onClick={() => onExecute(row.id)}
                            >
                              {p('payActionFullPay')}
                            </Button>
                          </span>
                        </Tooltip>
                      )}
                      <Button
                        type="link"
                        size="small"
                        onClick={() =>
                          history.push(
                            `${paymentDetailPath(row.id)}?from=${tabKey}`,
                          )
                        }
                      >
                        {p('payActionPaymentRecord')}
                      </Button>
                    </div>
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
