import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  Link,
  useAccess,
  useIntl,
  useModel,
  useSearchParams,
} from '@umijs/max';
import { Alert, App, Button, Input, Modal, Select, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  isPaymentOverpayError,
  orderDetailPath,
  PaymentStatusTag,
  paymentCategoryKey,
  useOrderText,
} from '@/pages/sales-manager/sales-order/shared';
import {
  approvePayment,
  getPayment,
  listReviewPayments,
  rejectPayment,
} from '@/services/finance/salesOrderPayment';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { money } from '@/utils/money';
import { payoutRoleLabel } from '../payouts/shared';
import { toCents, useFinanceText } from '../shared';
import ProviderRefundModal from './ProviderRefundModal';
import Voucher from './Voucher';

export default function PaymentReview() {
  const t = useOrderText();
  const f = useFinanceText();
  const intl = useIntl();
  const tl = (
    id: string,
    defaultMessage: string,
    values?: Record<string, string | number>,
  ) => intl.formatMessage({ id, defaultMessage }, values);
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const canReview =
    ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(
      initialState?.currentUser?.roleCode?.toUpperCase() ?? '',
    ) && hasPermission('finance-manager:sales-order-payment:review');
  const canOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get('orderNumber') ?? '',
  );
  const [customerName, setCustomerName] = useState('');
  const [recorderName, setRecorderName] = useState('');
  const [status, setStatus] = useState<
    Finance.SalesOrderPaymentStatus | undefined
  >('PENDING');
  const [page, setPage] = useState(1);
  const [openedId, setOpenedId] = useState<Finance.Id>();
  const [applied, setApplied] = useState<
    Omit<Finance.SalesOrderPaymentQuery, 'pageNum' | 'pageSize'>
  >({
    status: 'PENDING',
    orderNumber: searchParams.get('orderNumber') ?? undefined,
  });
  const params: Finance.SalesOrderPaymentQuery = {
    pageNum: page,
    pageSize: 15,
    ...applied,
  };
  const query = useQuery({
    queryKey: ['review-payments', initialState?.currentUser?.id, params],
    queryFn: () => listReviewPayments(params),
    retry: false,
  });
  const reviewStatuses = [
    'PENDING',
    'EFFECTIVE',
    'REJECTED',
    'VOIDED',
  ] as const;
  const statQueries = useQueries({
    queries: reviewStatuses.map((reviewStatus) => ({
      queryKey: [
        'review-payment-stats',
        initialState?.currentUser?.id,
        reviewStatus,
      ],
      queryFn: () =>
        listReviewPayments({
          pageNum: 1,
          pageSize: 1,
          status: reviewStatus,
        }),
      retry: false,
    })),
  });
  const applyReviewFilters = () => {
    setApplied({
      orderNumber: orderNumber.trim() || undefined,
      customerName: customerName.trim() || undefined,
      recorderName: recorderName.trim() || undefined,
      status,
    });
    setPage(1);
  };
  const reset = () => {
    setOrderNumber('');
    setCustomerName('');
    setRecorderName('');
    setStatus('PENDING');
    setApplied({ status: 'PENDING' });
    setPage(1);
  };
  return (
    <WorkspacePage title={f('reviewTitle')} subtitle={f('reviewSubtitle')}>
      <div className={styles.stats}>
        {[
          {
            status: 'PENDING',
            label: tl('list.review.pending', '待审核'),
            hint: tl(
              'list.review.pendingHint',
              '未计入收款进度 · 审核须核对最新版本',
            ),
          },
          {
            status: 'EFFECTIVE',
            label: tl('list.review.effective', '已通过'),
            hint: tl('list.review.effectiveHint', '每笔只生效一次'),
          },
          {
            status: 'REJECTED',
            label: tl('list.review.rejected', '已驳回'),
            hint: tl('list.review.rejectedHint', '保留原因与补正轨迹'),
          },
          {
            status: 'VOIDED',
            label: tl('list.review.voided', '已作废（订单取消）'),
            hint: tl('list.review.voidedHint', '已退出待审核待办，仅保留历史'),
          },
        ].map((item, index) => (
          <div key={item.status} className={styles.stat}>
            <span>{item.label}</span>
            <strong>{statQueries[index].data?.total ?? '—'}</strong>
            <small>{item.hint}</small>
          </div>
        ))}
      </div>
      <section
        className={`${styles.panel} ${styles.listRows} ${styles.protoTableRows}`}
      >
        <form
          className={`${styles.queryFilters} ${styles.evenFirst}`}
          onSubmit={(event) => {
            event.preventDefault();
            applyReviewFilters();
          }}
        >
          <div className="erp-query-field">
            <span>{tl('list.review.orderNumber', '订单号')}</span>
            <Input
              aria-label={tl('list.review.orderNumber', '订单号')}
              placeholder={f('findOrderNumber')}
              allowClear
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{tl('list.review.customerName', '客户名称')}</span>
            <Input
              aria-label={tl('list.review.customerName', '客户名称')}
              placeholder={f('findCustomer')}
              allowClear
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{tl('list.review.recorder', '录入人')}</span>
            <Input
              aria-label={tl('list.review.recorder', '录入人')}
              placeholder={f('findRecorder')}
              allowClear
              value={recorderName}
              onChange={(event) => setRecorderName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{tl('list.review.status', '审核状态')}</span>
            <Select
              aria-label={tl('list.review.status', '审核状态')}
              value={status ?? ''}
              options={[
                {
                  value: '',
                  label: tl('list.review.allStatuses', '全部状态'),
                },
                {
                  value: 'PENDING',
                  label: tl('list.review.pending', '待审核'),
                },
                {
                  value: 'EFFECTIVE',
                  label: tl('list.review.effective', '已通过'),
                },
                {
                  value: 'REJECTED',
                  label: tl('list.review.rejected', '已驳回'),
                },
                {
                  value: 'VOIDED',
                  label: tl('list.review.voided', '已作废（订单取消）'),
                },
              ]}
              onChange={(value) =>
                setStatus(
                  (value || undefined) as
                    | Finance.SalesOrderPaymentStatus
                    | undefined,
                )
              }
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {f('query')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {f('reset')}
            </Button>
          </div>
        </form>
        {query.data?.records.length ? (
          <>
            <GridTable
              minimum={960}
              alignRight={[2]}
              headers={[
                f('orderCustomer'),
                f('category'),
                f('amount'),
                f('account'),
                f('recorder'),
                f('status'),
                f('actions'),
              ]}
            >
              {query.data.records.map((payment) => (
                <tr key={String(payment.id)}>
                  <td>
                    {canOrder ? (
                      <Link to={orderDetailPath(payment.orderId)}>
                        {payment.orderNumber}
                      </Link>
                    ) : (
                      <strong>{payment.orderNumber}</strong>
                    )}
                    <div className={styles.muted}>{payment.customerName}</div>
                  </td>
                  <td>{t(paymentCategoryKey(payment.category))}</td>
                  <td className="quote-right">
                    {money(payment.amount, payment.orderCurrency)}
                  </td>
                  <td>
                    {payment.accountTitle}
                    <div className={styles.muted}>{payment.accountNo}</div>
                  </td>
                  <td>{payment.recorderName || '—'}</td>
                  <td>
                    <PaymentStatusTag status={payment.status} />
                    <div className={styles.muted}>
                      {payment.status === 'VOIDED'
                        ? `${t('statusBeforeVoid', {
                            status: t(
                              payment.statusBeforeVoid === 'EFFECTIVE'
                                ? 'paymentEffective'
                                : payment.statusBeforeVoid === 'REJECTED'
                                  ? 'paymentRejected'
                                  : 'paymentPending',
                            ),
                          })} · ${t('orderStatusCancelled')}`
                        : payment.orderStatus === 'COMPLETED'
                          ? t('orderCompletedReadonly')
                          : tl('list.paymentVersionShort', 'V{version}', {
                              version: payment.version,
                            })}
                    </div>
                    {payment.status === 'EFFECTIVE' &&
                      (toCents(payment.providerRefundedAmount ?? 0) ?? 0n) >
                        0n && (
                        <div className="mt-1 text-xs tabular-nums text-[var(--ant-color-warning-text-active)]">
                          {f('providerRefundInlineTag', {
                            amount: money(
                              payment.providerRefundedAmount ?? 0,
                              payment.orderCurrency,
                            ),
                          })}
                        </div>
                      )}
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <Button
                        type="link"
                        size="small"
                        onClick={() => setOpenedId(payment.id)}
                      >
                        {canReview &&
                        payment.status === 'PENDING' &&
                        payment.orderStatus !== 'COMPLETED' &&
                        payment.orderStatus !== 'CANCELLED'
                          ? f('reviewAction')
                          : f('viewAction')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </GridTable>
            <footer className={styles.listPager}>
              <span className={styles.muted}>
                {f('recordCount', { count: query.data.total })}
              </span>
              <Paginator
                page={page}
                total={query.data.total}
                onChange={setPage}
              />
            </footer>
          </>
        ) : query.data ? (
          <div className="grid justify-items-center gap-3 px-4 py-10 text-center">
            <p className={styles.muted}>{f('reviewEmpty')}</p>
            <p className={`${styles.muted} text-xs`}>
              {tl(
                'list.reviewEmptyHint',
                '待审核款通过后可在已生效中查询；订单取消作废的收款已自动退出待审核待办。',
              )}
            </p>
            {(applied.orderNumber ||
              applied.customerName ||
              applied.recorderName ||
              applied.status !== 'PENDING') && (
              <Button onClick={reset}>{f('payoutResetFilters')}</Button>
            )}
          </div>
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        )}
      </section>
      {openedId && (
        <ReviewModal
          id={openedId}
          canReview={canReview}
          onClose={() => setOpenedId(undefined)}
        />
      )}
    </WorkspacePage>
  );
}

export function ReviewModal({
  id,
  canReview,
  onClose,
  onSaved,
}: {
  id: Finance.Id;
  canReview: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const t = useOrderText();
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  useRestoreFocus();
  const [reason, setReason] = useState('');
  const [needsReview, setNeedsReview] = useState(false);
  const [reviewedVersion, setReviewedVersion] = useState<string>();
  const [error, setError] = useState<string>();
  const [voucherAttempt, setVoucherAttempt] = useState(0);
  const [readyVouchers, setReadyVouchers] = useState<Record<string, boolean>>(
    {},
  );
  const [recordingProviderRefund, setRecordingProviderRefund] = useState(false);
  const inFlight = useRef(false);
  const query = useQuery({
    queryKey: ['payment', id],
    queryFn: () => getPayment(id),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const payment = query.data;
  useEffect(() => {
    if (
      payment &&
      query.isSuccess &&
      !query.isFetching &&
      reviewedVersion === undefined
    )
      setReviewedVersion(String(payment.version));
  }, [payment, query.isSuccess, query.isFetching, reviewedVersion]);
  const versionChanged =
    reviewedVersion !== undefined &&
    String(payment?.version) !== reviewedVersion;
  const finish = () => {
    client.invalidateQueries({ queryKey: ['review-payments'] });
    client.invalidateQueries({ queryKey: ['review-payment-stats'] });
    if (payment)
      client.invalidateQueries({ queryKey: ['order', payment.orderId] });
    client.invalidateQueries({ queryKey: ['order-payments'] });
    client.invalidateQueries({ queryKey: ['orders'] });
    client.invalidateQueries({ queryKey: ['order-changes'] });
    allowNavigation();
    onSaved?.();
    onClose();
  };
  const reviewFailed = (cause: unknown) => {
    setError(
      isPaymentOverpayError(cause)
        ? t('paymentAmountExceedsApprove')
        : errorMessage(cause, f('actionFailed')),
    );
    setNeedsReview(true);
    setReadyVouchers({});
    setVoucherAttempt((value) => value + 1);
    void query.refetch();
  };
  const approve = useMutation({
    mutationFn: () => {
      if (!payment) throw new Error(t('paymentFailed'));
      return approvePayment({ id, version: payment.version });
    },
    onSuccess: () => {
      inFlight.current = false;
      message.success(f('approveSuccess'));
      finish();
    },
    onError: (cause) => {
      inFlight.current = false;
      reviewFailed(cause);
    },
  });
  const reject = useMutation({
    mutationFn: () => {
      if (!payment) throw new Error(t('paymentFailed'));
      return rejectPayment({ id, version: payment.version }, reason.trim());
    },
    onSuccess: () => {
      inFlight.current = false;
      message.success(f('rejectSuccess'));
      finish();
    },
    onError: (cause) => {
      inFlight.current = false;
      reviewFailed(cause);
    },
  });
  const voucherKey = (file: Finance.Attachment) =>
    `${payment?.version}:${file.id}:${file.previewUrl ?? ''}:${voucherAttempt}`;
  const vouchersReady =
    Boolean(payment?.attachments?.length) &&
    payment?.attachments?.every((file) => readyVouchers[voucherKey(file)]);
  const busy =
    approve.isPending ||
    reject.isPending ||
    query.isFetching ||
    query.isError ||
    needsReview ||
    versionChanged;
  const submitting = approve.isPending || reject.isPending;
  const { allowNavigation, close } = useDirtyClose(
    Boolean(reason),
    submitting,
    onClose,
    {
      discardTitle: t('discardDraft'),
      discardDescription: t('discardDraftHint'),
      confirm: t('confirm'),
      cancel: t('cancel'),
    },
  );
  const actionable =
    canReview &&
    payment?.status === 'PENDING' &&
    payment.orderStatus !== 'COMPLETED' &&
    payment.orderStatus !== 'CANCELLED';
  const providerRefundedCents =
    toCents(payment?.providerRefundedAmount ?? 0) ?? 0n;
  const providerRemainingCents =
    payment?.status === 'EFFECTIVE'
      ? (toCents(
          payment.providerRemainingRefundableAmount ??
            Math.max(0, payment.amount - (payment.providerRefundedAmount ?? 0)),
        ) ?? 0n)
      : 0n;
  const canRecordProviderRefund =
    canReview && payment?.status === 'EFFECTIVE' && providerRemainingCents > 0n;
  const providerRefunds = payment?.providerRefunds ?? [];
  return (
    <>
      <Modal
        open
        width={680}
        title={actionable ? f('reviewTitle') : f('viewTitle')}
        onCancel={close}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button disabled={submitting} onClick={close}>
              {f('close')}
            </Button>
            {actionable && (
              <>
                <Button
                  danger
                  loading={reject.isPending}
                  disabled={busy}
                  onClick={() => {
                    if (busy) return;
                    if (!reason.trim()) {
                      setError(f('reasonRequired'));
                      return;
                    }
                    if (inFlight.current) return;
                    inFlight.current = true;
                    reject.mutate();
                  }}
                >
                  {f('reject')}
                </Button>
                <Button
                  type="primary"
                  loading={approve.isPending}
                  disabled={!vouchersReady || busy}
                  onClick={() => {
                    if (!vouchersReady || busy || inFlight.current) return;
                    inFlight.current = true;
                    approve.mutate();
                  }}
                >
                  {f('approve')}
                </Button>
              </>
            )}
          </div>
        }
      >
        {!payment ? (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        ) : (
          <div className={styles.stack}>
            <div className={`${styles.groupHint} !mb-0`} role="note">
              {t('paymentVersion', { version: payment.version })} ·{' '}
              {f('reviewSummary', {
                number: payment.orderNumber,
                customer: payment.customerName ?? '—',
              })}
            </div>
            {(needsReview || versionChanged) && (
              <Alert
                showIcon
                type="warning"
                title={t('paymentVersionChanged')}
                action={
                  <Button
                    disabled={query.isFetching || query.isError}
                    onClick={() => {
                      setReviewedVersion(String(payment.version));
                      setNeedsReview(false);
                      setError(undefined);
                    }}
                  >
                    {t('confirmLatestVersion')}
                  </Button>
                }
              />
            )}
            {payment.status === 'VOIDED' && (
              <Alert
                showIcon
                type="warning"
                title={t('paymentVoided')}
                description={t('statusBeforeVoid', {
                  status: t(
                    payment.statusBeforeVoid === 'EFFECTIVE'
                      ? 'paymentEffective'
                      : payment.statusBeforeVoid === 'REJECTED'
                        ? 'paymentRejected'
                        : 'paymentPending',
                  ),
                })}
              />
            )}
            {payment.orderStatus === 'CANCELLED' &&
              payment.status !== 'VOIDED' && (
                <Alert
                  showIcon
                  type="warning"
                  title={f('orderCancelledReadonly')}
                />
              )}
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className={styles.muted}>{f('category')}</dt>
                <dd>{t(paymentCategoryKey(payment.category))}</dd>
              </div>
              <div>
                <dt className={styles.muted}>{f('amount')}</dt>
                <dd>{money(payment.amount, payment.orderCurrency)}</dd>
              </div>
              <div>
                <dt className={styles.muted}>{f('account')}</dt>
                <dd>
                  {payment.accountTitle}
                  <div className={styles.muted}>
                    {payment.accountName} · {payment.accountNo}
                  </div>
                  <div className={styles.muted}>
                    {[payment.bankName, payment.branchName]
                      .filter(Boolean)
                      .join(' / ') || '—'}
                  </div>
                  {payment.bankCode && (
                    <div className={`${styles.muted} font-mono`}>
                      {f('bankCode')}: {payment.bankCode}
                    </div>
                  )}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{f('recorder')}</dt>
                <dd>
                  {payment.recorderName || '—'} · {dateText(payment.gmtCreate)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{f('paidAt')}</dt>
                <dd>{dateText(payment.paidAt)}</dd>
              </div>
              <div>
                <dt className={styles.muted}>{f('status')}</dt>
                <dd>
                  <PaymentStatusTag status={payment.status} />
                </dd>
              </div>
            </dl>
            {payment.remark && <p className={styles.prose}>{payment.remark}</p>}
            {payment.rejectReason && (
              <Alert showIcon type="error" title={payment.rejectReason} />
            )}
            <div>
              <h3 className="font-semibold">{f('vouchers')}</h3>
              {payment.attachments?.length ? (
                <div className="mt-2 grid gap-2">
                  {payment.attachments.map((file) => {
                    const key = voucherKey(file);
                    return (
                      <Voucher
                        key={key}
                        file={file}
                        onStatus={(ready) =>
                          setReadyVouchers((current) =>
                            current[key] === ready
                              ? current
                              : { ...current, [key]: ready },
                          )
                        }
                        onRetry={() => {
                          setReadyVouchers({});
                          setVoucherAttempt((current) => current + 1);
                          void query.refetch();
                        }}
                      />
                    );
                  })}
                </div>
              ) : (
                <Alert showIcon type="warning" title={f('noVoucher')} />
              )}
            </div>
            {payment.status === 'EFFECTIVE' && (
              <section className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="m-0 text-sm font-semibold">
                      {f('providerRefundSectionTitle')}
                    </h3>
                    <Tag
                      color={
                        providerRefundedCents === 0n
                          ? 'default'
                          : providerRemainingCents === 0n
                            ? 'orange'
                            : 'gold'
                      }
                    >
                      {f(
                        providerRefundedCents === 0n
                          ? 'providerRefundStatusNone'
                          : providerRemainingCents === 0n
                            ? 'providerRefundStatusFull'
                            : 'providerRefundStatusPartial',
                      )}
                    </Tag>
                  </div>
                  {canRecordProviderRefund && (
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => setRecordingProviderRefund(true)}
                    >
                      {f('providerRefundRecordBtn')}
                    </Button>
                  )}
                </div>
                <div className={`${styles.groupHint} !mb-0`} role="note">
                  {f('providerRefundBoundaryNotice', {
                    currency: payment.orderCurrency,
                  })}
                </div>
                <dl className="grid gap-2 text-xs tabular-nums sm:grid-cols-3">
                  <div>
                    <dt className={styles.muted}>
                      {f('providerRefundOriginalAmt')}
                    </dt>
                    <dd className="m-0 font-semibold">
                      {money(payment.amount, payment.orderCurrency)}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {f('providerRefundRecordedAmt')}
                    </dt>
                    <dd className="m-0 font-semibold text-[var(--ant-color-warning-text-active)]">
                      {money(
                        payment.providerRefundedAmount ?? 0,
                        payment.orderCurrency,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {f('providerRefundRemainingAmt')}
                    </dt>
                    <dd className="m-0 font-semibold text-[var(--ant-color-primary-text)]">
                      {money(
                        payment.providerRemainingRefundableAmount ??
                          Math.max(
                            0,
                            payment.amount -
                              (payment.providerRefundedAmount ?? 0),
                          ),
                        payment.orderCurrency,
                      )}
                    </dd>
                  </div>
                </dl>
                {providerRefunds.length > 0 ? (
                  <div className="grid gap-2">
                    {providerRefunds.map((ref) => (
                      <div
                        key={String(ref.id)}
                        className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Tag color="blue">{ref.currency}</Tag>
                            <strong className="tabular-nums">
                              {money(ref.amount, ref.currency)}
                            </strong>
                            <span className={styles.muted}>
                              {dateText(ref.refundedAt)}
                            </span>
                          </div>
                          <span className={styles.muted}>
                            {ref.operatorName || '—'}
                            {ref.operatorRoleCode
                              ? ` (${payoutRoleLabel(f, ref.operatorRoleCode)})`
                              : ''}
                            {ref.gmtCreate
                              ? ` · ${dateText(ref.gmtCreate)}`
                              : ''}
                          </span>
                        </div>
                        <div>
                          <span className={styles.muted}>
                            {f('providerRefundReasonLabel')}：
                          </span>
                          {ref.reason}
                          {ref.remark ? `（${ref.remark}）` : ''}
                        </div>
                        {ref.accountTitle && (
                          <div className={styles.muted}>
                            {ref.accountTitle} · {ref.accountName || '—'} ·{' '}
                            <span className="font-mono">
                              {ref.accountNo || '—'}
                            </span>
                          </div>
                        )}
                        {ref.attachments && ref.attachments.length > 0 && (
                          <div className="grid gap-1.5">
                            {ref.attachments.map((file) => (
                              <Voucher
                                key={`pr-${ref.id}-${file.id}`}
                                file={file}
                                onStatus={() => {}}
                                onRetry={() => void query.refetch()}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={styles.muted}>{f('providerRefundEmpty')}</div>
                )}
              </section>
            )}
            {actionable && (
              <Field label={f('rejectReason')}>
                {(id) => (
                  <Input.TextArea
                    id={id}
                    rows={2}
                    maxLength={512}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                )}
              </Field>
            )}
            {query.isError && (
              <QueryStatus error={query.error} retry={() => query.refetch()} />
            )}
            {error && <Alert showIcon type="error" title={error} />}
          </div>
        )}
      </Modal>
      {payment && recordingProviderRefund && (
        <ProviderRefundModal
          payment={payment}
          onCancel={() => setRecordingProviderRefund(false)}
          onSaved={() => {
            setRecordingProviderRefund(false);
            void query.refetch();
            onSaved?.();
          }}
        />
      )}
    </>
  );
}
