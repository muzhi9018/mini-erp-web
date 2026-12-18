import { Empty, Tag, Timeline } from 'antd';
import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import {
  absAmount,
  cny,
  type FinanceTextKey,
  normalizeBusinessMonth,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import {
  usePurchaseText,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { dateText, GridTable } from '@/pages/sales-manager/shared/ui';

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

export function PayoutTransactionsTable({
  transactions,
  canBalance,
  accountTitleById,
}: {
  transactions?: Finance.FundTransaction[] | null;
  canBalance: boolean;
  accountTitleById?: Map<string, string>;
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
      minimum={780}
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
            <div className={styles.muted}>{txn.status}</div>
          </td>
          <td>
            {txn.accountTitle ||
              (txn.accountId != null
                ? accountTitleById?.get(String(txn.accountId)) ||
                  String(txn.accountId)
                : '—')}
          </td>
          <td className="quote-right">{cny(absAmount(txn.amount))}</td>
          {canBalance && (
            <td className="quote-right">{cny(txn.balanceAfter)}</td>
          )}
          <td>
            <div>{txn.occurredAt ? dateText(txn.occurredAt) : '—'}</div>
            {txn.postedAt && (
              <div className={styles.muted}>{dateText(txn.postedAt)}</div>
            )}
          </td>
          <td>
            <VoucherPreviewTrigger attachments={txn.attachments} />
            {(txn.remark || txn.reason) && (
              <div className={styles.muted}>{txn.remark || txn.reason}</div>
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

export function monthToDayjs(month?: string) {
  const normalized = normalizeBusinessMonth(month);
  return normalized ? dayjs(`${normalized}-01`) : null;
}
