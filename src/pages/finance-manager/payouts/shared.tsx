import { history, Link } from '@umijs/max';
import {
  Alert,
  Button,
  DatePicker,
  Empty,
  Input,
  Select,
  Spin,
  Tag,
  Timeline,
} from 'antd';
import type { ReactNode } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { useStyles } from '@/components/WorkspacePage/index.style';
import {
  absAmount,
  cny,
  type FinanceTextKey,
  monthToDayjs,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import {
  usePurchaseText,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import type { PayoutListFilter } from './listState';
import { type PayoutKind, payoutDetailPath } from './path';

export function PayoutFilters({
  draft,
  onChange,
  canFilterPerson,
  onApply,
  onReset,
}: {
  draft: PayoutListFilter;
  onChange: (draft: PayoutListFilter) => void;
  canFilterPerson: boolean;
  onApply: () => void;
  onReset: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  return (
    <div className={styles.filters}>
      <DatePicker
        picker="month"
        format="YYYY-MM"
        aria-label={f('payoutFilterMonth')}
        placeholder={f('payoutFilterMonth')}
        value={monthToDayjs(draft.payoutMonth)}
        onChange={(value) =>
          onChange({
            ...draft,
            payoutMonth: value ? value.format('YYYY-MM') : undefined,
          })
        }
      />
      {canFilterPerson && (
        <Input
          className="w-[160px]"
          allowClear
          aria-label={f('payoutFilterPerson')}
          placeholder={f('payoutSearchPersonPlaceholder')}
          maxLength={128}
          value={draft.personName ?? ''}
          onChange={(event) =>
            onChange({ ...draft, personName: event.target.value })
          }
          onPressEnter={onApply}
        />
      )}
      <Input
        className="w-[180px]"
        allowClear
        aria-label={f('payoutFilterNumber')}
        placeholder={f('payoutSearchNumberPlaceholder')}
        maxLength={64}
        value={draft.number ?? ''}
        onChange={(event) => onChange({ ...draft, number: event.target.value })}
        onPressEnter={onApply}
      />
      <Input
        className="w-[180px]"
        allowClear
        aria-label={f('payoutFilterOrderNumber')}
        placeholder={f('payoutSearchOrderPlaceholder')}
        maxLength={64}
        value={draft.orderNumber ?? ''}
        onChange={(event) =>
          onChange({ ...draft, orderNumber: event.target.value })
        }
        onPressEnter={onApply}
      />
      <Select
        className="w-[150px]"
        allowClear
        aria-label={f('payoutFilterStatus')}
        placeholder={f('payoutAllStatuses')}
        value={draft.status}
        options={[
          { value: 'DRAFT', label: f('payoutStatusDraft') },
          { value: 'PENDING', label: f('payoutStatusPending') },
          { value: 'REJECTED', label: f('payoutStatusRejected') },
          { value: 'APPROVED', label: f('payoutStatusApproved') },
        ]}
        onChange={(value) => onChange({ ...draft, status: value })}
      />
      <Select
        className="w-[160px]"
        allowClear
        aria-label={f('payoutFilterPaymentState')}
        placeholder={f('payoutAllPaymentStates')}
        value={draft.paymentState}
        options={[
          { value: 'PENDING', label: f('payoutPaymentPending') },
          { value: 'UNKNOWN', label: f('payoutPaymentUnknown') },
          { value: 'PAID', label: f('payoutPaymentPaid') },
          { value: 'NO_PAYMENT', label: f('payoutPaymentNoPayment') },
        ]}
        onChange={(value) => onChange({ ...draft, paymentState: value })}
      />
      <Button type="primary" onClick={onApply}>
        {f('payoutQuery')}
      </Button>
      <Button onClick={onReset}>{f('payoutReset')}</Button>
    </div>
  );
}

export function PayoutSummary({
  stat,
}: {
  stat?: Finance.PersonnelPayoutStat;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{f('payoutColDoc')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">
          {stat ? stat.totalCount : '—'}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{f('payoutAmount')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">
          {stat ? cny(stat.totalAmount) : '—'}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{f('payoutPaidAmount')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
          {stat ? cny(stat.paidAmount) : '—'}
        </div>
      </div>
      <div className={`${styles.panel} p-4`}>
        <div className={styles.muted}>{f('payoutRemainingAmount')}</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
          {stat ? cny(stat.remainingAmount) : '—'}
        </div>
      </div>
    </div>
  );
}

export function payoutListHeaders(f: ReturnType<typeof useFinanceText>) {
  return [
    f('payoutColDoc'),
    f('payoutColPerson'),
    f('payoutColMonth'),
    f('payoutColAmount'),
    f('payoutColPaid'),
    f('payoutColStatus'),
    f('payoutColPaymentState'),
    f('payoutColActions'),
  ];
}

export function PayoutListFooter({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  return (
    <footer className={styles.listPager}>
      <span className={styles.muted}>{f('recordCount', { count: total })}</span>
      <Paginator page={page} total={total} onChange={onChange} />
    </footer>
  );
}

export function PayoutPendingPostingAlert({
  pending,
  message,
  canOpenOrder,
}: {
  pending?: boolean;
  message?: string | null;
  canOpenOrder: boolean;
}) {
  const f = useFinanceText();
  if (!pending) return null;
  return (
    <Alert
      showIcon
      type="warning"
      title={f('payoutPendingPostingTitle')}
      description={
        <div className="grid gap-2">
          <div>{message || f('payoutPendingPostingBlocked')}</div>
          {canOpenOrder && (
            <div>
              <Button
                size="small"
                onClick={() => history.push('/sales-manager/sales-order')}
              >
                {f('payoutPendingPostingLink')}
              </Button>
            </div>
          )}
        </div>
      }
    />
  );
}

export function PayoutListFeedback({
  pending,
  error,
  retry,
  empty,
  children,
}: {
  pending: boolean;
  error: unknown;
  retry: () => void;
  empty?: string;
  children: ReactNode;
}) {
  const f = useFinanceText();
  if (pending) {
    return (
      <div className="flex justify-center py-8">
        <Spin />
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-4">
        <Alert
          showIcon
          type="error"
          title={errorMessage(error, f('payoutActionFailed'))}
          action={
            <Button size="small" onClick={retry}>
              {f('payoutQuery')}
            </Button>
          }
        />
      </div>
    );
  }
  if (empty !== undefined) {
    return (
      <div className="py-10">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty} />
      </div>
    );
  }
  return <>{children}</>;
}

export function PayoutFailureList({
  title,
  failures,
  payeeNames,
}: {
  title: string;
  failures: Finance.PersonnelPayoutChange[];
  payeeNames?: Map<string, string>;
}) {
  const f = useFinanceText();
  if (!failures.length) return null;
  return (
    <div className="min-w-0">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <div className="grid min-w-0 gap-1 text-xs">
        {failures.map((row) => (
          <div
            key={String(row.id)}
            className="rounded border border-[var(--ant-color-border-secondary)] px-2 py-1"
          >
            <span className="font-medium">
              {row.payeeId != null
                ? payeeNames?.get(String(row.payeeId)) || String(row.payeeId)
                : '—'}
            </span>
            {' · '}
            {row.failureReason || f('payoutFailureReason')}
            {row.operatorName ? ` · ${row.operatorName}` : ''}
            {row.gmtCreate ? ` · ${dateText(row.gmtCreate)}` : ''}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PayoutRowActions({
  kind,
  id,
  paymentOrderId,
  canViewPayment,
  canResolve,
  canGoPay,
  paymentLink,
}: {
  kind: PayoutKind;
  id: Finance.Id;
  paymentOrderId?: Finance.Id | null;
  canViewPayment: boolean;
  canResolve: boolean;
  canGoPay: boolean;
  paymentLink: string;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  return (
    <div className={styles.rowActions}>
      <Link to={payoutDetailPath(kind, id)}>{f('payoutDetail')}</Link>
      {canViewPayment && paymentOrderId != null && (
        <Link
          to={`/finance-manager/payment-order/${encodeURIComponent(String(paymentOrderId))}?from=${kind}`}
        >
          {f('payoutViewPayment')}
        </Link>
      )}
      {canResolve && <Link to={paymentLink}>{f('payoutResolveUnknown')}</Link>}
      {!canResolve && canGoPay && (
        <Link to={paymentLink}>{f('payoutPayNow')}</Link>
      )}
    </div>
  );
}

export function payoutPaymentActions(
  canPaymentQuery: boolean,
  row: {
    paymentOrderId?: Finance.Id | null;
    canPay?: boolean | null;
    paymentState?: Finance.PersonnelPaymentState | null;
    paymentNumber?: string | null;
  },
) {
  return {
    canViewPayment: canPaymentQuery && row.paymentOrderId != null,
    canGoPay: Boolean(
      canPaymentQuery && row.canPay && row.paymentState !== 'PAID',
    ),
    canResolve: Boolean(
      canPaymentQuery &&
        row.paymentState === 'UNKNOWN' &&
        row.paymentNumber != null,
    ),
  };
}

export function payoutStatusKey(
  status?: Finance.PersonnelPayoutStatus | null,
): FinanceTextKey {
  if (status === 'PENDING') return 'payoutStatusPending';
  if (status === 'REJECTED') return 'payoutStatusRejected';
  if (status === 'APPROVED') return 'payoutStatusApproved';
  return 'payoutStatusDraft';
}

const BLOCK_KEY: Record<string, FinanceTextKey> = {
  FUTURE_MONTH: 'payoutBlockFutureMonth',
  COMPLETION_MONTH_NOT_ENDED: 'payoutBlockCompletionMonthNotEnded',
  PENDING_POSTING: 'payoutBlockPendingPosting',
  MANUAL_GENERATE_NOT_ALLOWED: 'payoutBlockManualGenerateNotAllowed',
  BASE_SALARY_MISSING: 'payoutBlockBaseSalaryMissing',
};

export function payoutBlockKey(
  code?: string | null,
): FinanceTextKey | undefined {
  return code ? BLOCK_KEY[code] : undefined;
}

const MISSING_REASON_KEY: Record<string, FinanceTextKey> = {
  FUTURE_MONTH: 'payoutBlockFutureMonth',
  COMPLETION_MONTH_NOT_ENDED: 'payoutBlockCompletionMonthNotEnded',
  PENDING_POSTING: 'payoutMissingPendingPosting',
  MANUAL_GENERATE_NOT_ALLOWED: 'payoutMissingManualNotAllowed',
  BASE_SALARY_MISSING: 'payoutMissingSalaryUnset',
  NOT_GENERATED: 'payoutMissingNeverGenerated',
};

export function payoutMissingReasonKey(
  code?: string | null,
): FinanceTextKey | undefined {
  return code ? MISSING_REASON_KEY[code] : undefined;
}

export function paymentStateKey(
  state?: Finance.PersonnelPaymentState | null,
): FinanceTextKey {
  if (state === 'NO_PAYMENT') return 'payoutPaymentNoPayment';
  if (state === 'UNKNOWN') return 'payoutPaymentUnknown';
  if (state === 'PAID') return 'payoutPaymentPaid';
  return 'payoutPaymentPending';
}

export function changeActionKey(action?: string | null): FinanceTextKey {
  switch (action) {
    case 'GENERATE':
      return 'payoutChangeGenerate';
    case 'GENERATE_FAILED':
      return 'payoutChangeGenerateFailed';
    case 'UPDATE_ACCOUNT':
      return 'payoutChangeUpdateAccount';
    case 'SUBMIT':
      return 'payoutChangeSubmit';
    case 'REJECT':
      return 'payoutChangeReject';
    case 'APPROVE':
      return 'payoutChangeApprove';
    case 'SUPPLEMENT':
      return 'payoutChangeSupplement';
    case 'RECORD_UNKNOWN':
      return 'payoutChangeRecordUnknown';
    case 'CONFIRM_FAILED':
      return 'payoutChangeConfirmFailed';
    case 'PAID':
      return 'payoutChangePaid';
    default:
      return 'payoutChangeGenerate';
  }
}

export function PayoutReviewStatusTag({
  status,
}: {
  status?: Finance.PersonnelPayoutStatus | null;
}) {
  const f = useFinanceText();
  const color =
    status === 'APPROVED'
      ? 'green'
      : status === 'PENDING'
        ? 'blue'
        : status === 'REJECTED'
          ? 'red'
          : 'default';
  return <Tag color={color}>{f(payoutStatusKey(status))}</Tag>;
}

export function PayoutPaymentStateTag({
  state,
}: {
  state?: Finance.PersonnelPaymentState | null;
}) {
  const f = useFinanceText();
  const color =
    state === 'PAID'
      ? 'green'
      : state === 'UNKNOWN'
        ? 'orange'
        : state === 'NO_PAYMENT'
          ? 'default'
          : 'blue';
  return <Tag color={color}>{f(paymentStateKey(state))}</Tag>;
}

export function PayoutChangeTimeline({
  changes,
}: {
  changes?: Finance.PersonnelPayoutChange[] | null;
}) {
  const f = useFinanceText();
  if (!changes?.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={f('payoutNoChanges')}
      />
    );
  }
  return (
    <Timeline
      items={changes.map((entry) => {
        const after = entry.afterData;
        const before = entry.beforeData;
        const reason =
          entry.failureReason ||
          after?.failureMessage ||
          after?.reason ||
          after?.rejectReason ||
          after?.supplementReason;
        return {
          key: String(entry.id),
          content: (
            <div className="grid gap-0.5 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{f(changeActionKey(entry.action))}</strong>
                {entry.operatorName && (
                  <span className="text-xs text-[var(--ant-color-text-tertiary)]">
                    {entry.operatorName}
                    {entry.operatorRoleCode
                      ? ` · ${entry.operatorRoleCode}`
                      : ''}
                  </span>
                )}
                <span className="text-xs text-[var(--ant-color-text-tertiary)]">
                  {entry.gmtCreate ? dateText(entry.gmtCreate) : '—'}
                </span>
              </div>
              {before?.amount != null &&
                after?.amount != null &&
                String(before.amount) !== String(after.amount) && (
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {cny(before.amount)} → {cny(after.amount)}
                  </div>
                )}
              {after?.paymentState && (
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {f(
                    paymentStateKey(
                      after.paymentState as Finance.PersonnelPaymentState,
                    ),
                  )}
                </div>
              )}
              {reason && (
                <div className="whitespace-pre-wrap text-xs text-[var(--ant-color-text-secondary)]">
                  {reason}
                </div>
              )}
            </div>
          ),
        };
      })}
    />
  );
}

export function EmployeePayoutTable({
  transactions,
}: {
  transactions?: Finance.FundTransaction[] | null;
}) {
  const p = usePurchaseText();
  return (
    <GridTable
      minimum={460}
      alignRight={[1]}
      headers={[
        p('colEmployeePayoutTime'),
        p('colEmployeePayoutAmount'),
        p('colEmployeePayoutReceipt'),
      ]}
    >
      {(transactions ?? []).map((txn) => (
        <tr key={String(txn.id)}>
          <td>{txn.occurredAt ? dateText(txn.occurredAt) : '—'}</td>
          <td className="quote-right">{cny(absAmount(txn.amount))}</td>
          <td>
            <VoucherPreviewTrigger attachments={txn.attachments} />
          </td>
        </tr>
      ))}
    </GridTable>
  );
}

export function PayoutTransactionsTable({
  transactions,
  canBalance,
  accountTitleById,
  minimum = 780,
  accountFallback = '—',
  showStatus = true,
  showPostedAt = true,
  showReason = true,
}: {
  transactions?: Finance.FundTransaction[] | null;
  canBalance: boolean;
  accountTitleById?: Map<string, string>;
  minimum?: number;
  accountFallback?: string;
  showStatus?: boolean;
  showPostedAt?: boolean;
  showReason?: boolean;
}) {
  const f = useFinanceText();
  const p = usePurchaseText();
  const { styles } = useStyles();
  if (!transactions?.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={f('payoutNoTransactions')}
      />
    );
  }
  return (
    <GridTable
      minimum={minimum}
      alignRight={canBalance ? [2, 3] : [2]}
      headers={[
        p('colTxnNumber'),
        p('colAccount'),
        p('colTxnAmount'),
        ...(canBalance ? [p('colBalanceAfter')] : []),
        p('colOccurredAt'),
        p('colVoucherRemark'),
      ]}
    >
      {transactions.map((txn) => (
        <tr key={String(txn.id)}>
          <td className="font-mono text-xs">
            {txn.ledgerNumber || txn.id}
            {showStatus && <div className={styles.muted}>{txn.status}</div>}
          </td>
          <td>
            {txn.accountTitle ||
              (txn.accountId != null
                ? accountTitleById?.get(String(txn.accountId)) ||
                  String(txn.accountId)
                : accountFallback)}
          </td>
          <td className="quote-right">{cny(absAmount(txn.amount))}</td>
          {canBalance && (
            <td className="quote-right">{cny(txn.balanceAfter)}</td>
          )}
          <td>
            <div>{txn.occurredAt ? dateText(txn.occurredAt) : '—'}</div>
            {showPostedAt && txn.postedAt && (
              <div className={styles.muted}>{dateText(txn.postedAt)}</div>
            )}
          </td>
          <td>
            <VoucherPreviewTrigger attachments={txn.attachments} />
            {(showReason ? txn.remark || txn.reason : txn.remark) && (
              <div className={styles.muted}>
                {showReason ? txn.remark || txn.reason : txn.remark}
              </div>
            )}
          </td>
        </tr>
      ))}
    </GridTable>
  );
}

export function Fact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--ant-color-text-secondary)]">
        {label}
      </dt>
      <dd className="m-0 break-words font-medium">{children}</dd>
    </div>
  );
}

export function currentTaipeiMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  return `${year}-${month}`;
}

export { monthToDayjs };
