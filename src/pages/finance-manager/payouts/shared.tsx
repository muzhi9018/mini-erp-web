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
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import {
  absAmount,
  cny,
  type FinanceTextKey,
  monthToDayjs,
} from '@/pages/finance-manager/shared';
import { VoucherPreviewTrigger } from '@/pages/purchase-manager/shared/ui';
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
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <form
      className={styles.queryFilters}
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <div className="erp-query-field">
        <span>{t('finance.payoutFilterNumber', '发放单号')}</span>
        <Input
          allowClear
          aria-label={t('finance.payoutFilterNumber', '发放单号')}
          placeholder={t('finance.payoutSearchNumberPlaceholder', '发放单号')}
          maxLength={64}
          value={draft.number ?? ''}
          onChange={(event) =>
            onChange({ ...draft, number: event.target.value })
          }
        />
      </div>
      {canFilterPerson && (
        <div className="erp-query-field">
          <span>{t('finance.payoutFilterParty', '往来对象 / 人员')}</span>
          <Input
            allowClear
            aria-label={t('finance.payoutFilterPerson', '人员')}
            placeholder={t('finance.payoutSearchPersonPlaceholder', '人员姓名')}
            maxLength={128}
            value={draft.personName ?? ''}
            onChange={(event) =>
              onChange({ ...draft, personName: event.target.value })
            }
          />
        </div>
      )}
      <div className="erp-query-field">
        <span>{t('finance.payoutFilterMonth', '发放月份')}</span>
        <DatePicker
          picker="month"
          format="YYYY-MM"
          aria-label={t('finance.payoutFilterMonth', '发放月份')}
          placeholder={t('finance.payoutFilterMonth', '发放月份')}
          value={monthToDayjs(draft.payoutMonth)}
          onChange={(value) =>
            onChange({
              ...draft,
              payoutMonth: value ? value.format('YYYY-MM') : undefined,
            })
          }
        />
      </div>
      <div className="erp-query-field">
        <span>{t('finance.payoutFilterStatusLabel', '单据状态')}</span>
        <Select
          allowClear
          aria-label={t('finance.payoutFilterStatus', '复核状态')}
          placeholder={t('finance.payoutStatusAll', '全部')}
          value={draft.status}
          options={[
            {
              value: 'DRAFT',
              label: t('finance.payoutStatusDraft', '待核对'),
            },
            {
              value: 'PENDING',
              label: t('finance.payoutStatusPending', '待复核'),
            },
            {
              value: 'REJECTED',
              label: t('finance.payoutStatusRejected', '已退回'),
            },
            {
              value: 'APPROVED',
              label: t('finance.payoutStatusApproved', '已通过'),
            },
          ]}
          onChange={(value) => onChange({ ...draft, status: value })}
        />
      </div>
      <div className="erp-query-actions">
        <Button type="primary" htmlType="submit">
          {t('finance.payoutQuery', '查询')}
        </Button>
        <Button htmlType="button" onClick={onReset}>
          {t('finance.payoutReset', '重置')}
        </Button>
      </div>
    </form>
  );
}

export function PayoutCombinedStateTag({
  status,
  paymentState,
}: {
  status?: Finance.PersonnelPayoutStatus | null;
  paymentState?: Finance.PersonnelPaymentState | null;
}) {
  const t = useI18n();
  const payment =
    paymentState === 'NO_PAYMENT' ||
    paymentState === 'PAID' ||
    paymentState === 'UNKNOWN'
      ? paymentState
      : status === 'APPROVED'
        ? (paymentState ?? 'PENDING')
        : null;
  const color = payment
    ? payment === 'PAID'
      ? 'green'
      : payment === 'NO_PAYMENT'
        ? 'default'
        : payment === 'UNKNOWN'
          ? 'orange'
          : 'blue'
    : status === 'REJECTED'
      ? 'red'
      : status === 'PENDING'
        ? 'blue'
        : 'default';
  return (
    <Tag color={color}>
      {t(
        `finance.${payment ? paymentStateKey(payment) : payoutStatusKey(status)}`,
        (financeZh as Record<string, string>)[
          payment ? paymentStateKey(payment) : payoutStatusKey(status)
        ],
      )}
    </Tag>
  );
}

export function payoutListHeaders(t: TranslateFn, kind: PayoutKind) {
  return kind === 'PAYROLL'
    ? [
        t('finance.payoutColDocPayroll', '工资单'),
        t('finance.payoutColSalesperson', '销售员'),
        t('finance.payoutColBelongMonth', '归属月份'),
        t('finance.payoutColPlanDate', '计划发放日期'),
        t('finance.payoutSalaryColumn', '基本工资'),
        t('finance.payoutColOrderCommission', '订单销售提成'),
        t('finance.payoutColTotal', '整单应发'),
        t('finance.payoutColState', '状态'),
        t('finance.payoutColActions', '操作'),
      ]
    : [
        t('finance.payoutColDocAgent', '佣金结算单'),
        t('finance.payoutColAgentName', '代理'),
        t('finance.payoutColBelongMonth', '归属月份'),
        t('finance.payoutColPlanDate', '计划发放日期'),
        t('finance.payoutColTotal', '整单应发'),
        t('finance.payoutColState', '状态'),
        t('finance.payoutColActions', '操作'),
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
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <footer className={styles.listPager}>
      <span className={styles.muted}>
        {t('finance.recordCount', '共 {count} 条', { count: total })}
      </span>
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
  const t = useI18n();
  if (!pending) return null;
  return (
    <Alert
      showIcon
      type="warning"
      title={t('finance.payoutPendingPostingTitle', '上月入账尚未完成')}
      description={
        <div className="grid gap-2">
          <div>
            {message ||
              t(
                'finance.payoutPendingPostingBlocked',
                '归属完结月仍有待入账或入账失败记录，已阻断生成；完成入账后可重新读取。',
              )}
          </div>
          {canOpenOrder && (
            <div>
              <Button
                size="small"
                onClick={() => history.push('/sales-manager/sales-order')}
              >
                {t(
                  'finance.payoutPendingPostingLink',
                  '前往订单列表核对待入账来源',
                )}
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
  emptyAction,
  children,
}: {
  pending: boolean;
  error: unknown;
  retry: () => void;
  empty?: string;
  emptyAction?: ReactNode;
  children: ReactNode;
}) {
  const t = useI18n();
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
          title={errorMessage(
            error,
            t('finance.payoutActionFailed', '操作失败，请重试'),
          )}
          action={
            <Button size="small" onClick={retry}>
              {t('finance.payoutQuery', '查询')}
            </Button>
          }
        />
      </div>
    );
  }
  if (empty !== undefined) {
    return (
      <div className="py-10">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty}>
          {emptyAction}
        </Empty>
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
  const t = useI18n();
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
            {row.failureReason || t('finance.payoutFailureReason', '失败原因')}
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
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <div className={styles.rowActions}>
      <Link to={payoutDetailPath(kind, id)}>
        {t('finance.payoutDetail', '查看明细')}
      </Link>
      {canViewPayment && paymentOrderId != null && (
        <Link
          to={`/finance-manager/payment-order/${encodeURIComponent(String(paymentOrderId))}?from=${kind}`}
        >
          {t('finance.payoutViewPayment', '查看付款单')}
        </Link>
      )}
      {canResolve && (
        <Link to={paymentLink}>
          {t('finance.payoutResolveUnknown', '核对原结果')}
        </Link>
      )}
      {!canResolve && canGoPay && (
        <Link to={paymentLink}>{t('finance.payoutPayNow', '前往付款')}</Link>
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
export function profileStatusKey(
  status?: string | null,
): FinanceTextKey | undefined {
  if (status === 'ENABLED') return 'payoutProfileEnabled';
  if (status === 'DISABLED') return 'payoutProfileDisabled';
  return undefined;
}

const ROLE_KEY: Record<string, FinanceTextKey> = {
  SUPER_ADMIN: 'payoutRoleSuperAdmin',
  ADMIN: 'payoutRoleAdmin',
  FINANCE: 'payoutRoleFinance',
  SALES: 'payoutRoleSales',
  AGENT: 'payoutRoleAgent',
  SYSTEM: 'payoutRoleSystem',
};

export function payoutRoleLabel(t: TranslateFn, code?: string | null): string {
  if (!code) return '—';
  const key = ROLE_KEY[code.toUpperCase()];
  return key
    ? t(`finance.${key}`, (financeZh as Record<string, string>)[key])
    : code;
}

const TXN_STATUS_KEY: Record<string, FinanceTextKey> = {
  POSTED: 'payoutTxnStatusPosted',
  REVERSED: 'payoutTxnStatusReversed',
  UNKNOWN: 'payoutTxnStatusUnknown',
  VOIDED: 'payoutTxnStatusVoided',
  CORRECTED: 'payoutTxnStatusCorrected',
};

export function payoutTxnStatusLabel(
  t: TranslateFn,
  status?: string | null,
): string {
  if (!status) return '';
  const key = TXN_STATUS_KEY[status.toUpperCase()];
  return key
    ? t(`finance.${key}`, (financeZh as Record<string, string>)[key])
    : status;
}

export function PayoutReviewStatusTag({
  status,
}: {
  status?: Finance.PersonnelPayoutStatus | null;
}) {
  const t = useI18n();
  const color =
    status === 'APPROVED'
      ? 'green'
      : status === 'PENDING'
        ? 'blue'
        : status === 'REJECTED'
          ? 'red'
          : 'default';
  return (
    <Tag color={color}>
      {t(
        `finance.${payoutStatusKey(status)}`,
        (financeZh as Record<string, string>)[payoutStatusKey(status)],
      )}
    </Tag>
  );
}

export function PayoutPaymentStateTag({
  state,
}: {
  state?: Finance.PersonnelPaymentState | null;
}) {
  const t = useI18n();
  const color =
    state === 'PAID'
      ? 'green'
      : state === 'UNKNOWN'
        ? 'orange'
        : state === 'NO_PAYMENT'
          ? 'default'
          : 'blue';
  return (
    <Tag color={color}>
      {t(
        `finance.${paymentStateKey(state)}`,
        (financeZh as Record<string, string>)[paymentStateKey(state)],
      )}
    </Tag>
  );
}

export function PayoutChangeTimeline({
  changes,
}: {
  changes?: Finance.PersonnelPayoutChange[] | null;
}) {
  const t = useI18n();
  if (!changes?.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('finance.payoutNoChanges', '暂无操作历史')}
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
                <strong>
                  {t(
                    `finance.${changeActionKey(entry.action)}`,
                    (financeZh as Record<string, string>)[
                      changeActionKey(entry.action)
                    ],
                  )}
                </strong>
                {entry.operatorName && (
                  <span className="text-xs text-[var(--ant-color-text-tertiary)]">
                    {entry.operatorName === 'SYSTEM'
                      ? payoutRoleLabel(t, 'SYSTEM')
                      : entry.operatorName}
                    {entry.operatorRoleCode &&
                    !(
                      entry.operatorName === 'SYSTEM' &&
                      entry.operatorRoleCode === 'SYSTEM'
                    )
                      ? ` · ${payoutRoleLabel(t, entry.operatorRoleCode)}`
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
                  {t(
                    `finance.${paymentStateKey(
                      after.paymentState as Finance.PersonnelPaymentState,
                    )}`,
                    (financeZh as Record<string, string>)[
                      paymentStateKey(
                        after.paymentState as Finance.PersonnelPaymentState,
                      )
                    ],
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
  const t = useI18n();
  if (!transactions?.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('finance.payoutNoTransactions', '暂无付款记录')}
      />
    );
  }
  return (
    <GridTable
      minimum={460}
      alignRight={[1]}
      headers={[
        t('purchase.colEmployeePayoutTime', '付款时间'),
        t('purchase.colEmployeePayoutAmount', '实付金额'),
        t('purchase.colEmployeePayoutReceipt', '凭证回单'),
      ]}
    >
      {transactions.map((txn) => {
        const isRefund = txn.transactionType === 'REFUND';
        return (
          <tr key={String(txn.id)}>
            <td>{txn.occurredAt ? dateText(txn.occurredAt) : '—'}</td>
            <td
              className={`quote-right whitespace-nowrap${isRefund ? ' text-[var(--ant-color-error)]' : ''}`}
            >
              {isRefund
                ? `−${cny(absAmount(txn.amount))}`
                : cny(absAmount(txn.amount))}
            </td>
            <td>
              <VoucherPreviewTrigger attachments={txn.attachments} />
            </td>
          </tr>
        );
      })}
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
  const t = useI18n();
  const { styles } = useStyles();
  if (!transactions?.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('finance.payoutNoTransactions', '暂无付款记录')}
      />
    );
  }
  return (
    <GridTable
      minimum={minimum}
      alignRight={canBalance ? [2, 3] : [2]}
      headers={[
        t('purchase.colTxnNumber', '资金流水号'),
        t('purchase.colAccount', '公司付款账户'),
        t('purchase.colTxnAmount', '实付 / 退回金额'),
        ...(canBalance ? [t('purchase.colBalanceAfter', '入账后余额')] : []),
        t('purchase.colOccurredAt', '实际发生 / 入账时间'),
        t('purchase.colVoucherRemark', '回单 / 备注'),
      ]}
    >
      {transactions.map((txn) => (
        <tr key={String(txn.id)}>
          <td className="font-mono text-xs">
            {txn.ledgerNumber || txn.id}
            {showStatus && txn.status && (
              <div className={styles.muted}>
                {payoutTxnStatusLabel(t, txn.status)}
              </div>
            )}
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
