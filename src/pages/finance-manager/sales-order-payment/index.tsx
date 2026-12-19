import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useAccess, useModel, useSearchParams } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Select, Tag } from 'antd';
import { useEffect, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import {
  isPaymentOverpayError,
  orderDetailPath,
  PaymentStatusTag,
  paymentCategoryKey,
  useOrderText,
} from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  errorMessage,
  Field,
  GridTable,
  money,
  Paginator,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  approvePayment,
  getPayment,
  listReviewPayments,
  rejectPayment,
} from '@/services/finance/salesOrderPayment';
import { toCents, useFinanceText } from '../shared';
import ProviderRefundModal from './ProviderRefundModal';
import Voucher from './Voucher';

export default function PaymentReview() {
  const t = useOrderText();
  const f = useFinanceText();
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
    queryKey: ['review-payments', params],
    queryFn: () => listReviewPayments(params),
    retry: false,
  });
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
      <section className={`${styles.panel} ${styles.quoteList}`}>
        <div className={styles.filters}>
          <Input
            className={styles.search}
            aria-label={f('findOrderNumber')}
            placeholder={f('findOrderNumber')}
            allowClear
            value={orderNumber}
            onChange={(event) => {
              setOrderNumber(event.target.value);
              setPage(1);
            }}
          />
          <Input
            className={styles.search}
            aria-label={f('findCustomer')}
            placeholder={f('findCustomer')}
            allowClear
            value={customerName}
            onChange={(event) => {
              setCustomerName(event.target.value);
              setPage(1);
            }}
          />
          <Input
            aria-label={f('findRecorder')}
            placeholder={f('findRecorder')}
            allowClear
            style={{ width: 180 }}
            value={recorderName}
            onChange={(event) => {
              setRecorderName(event.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label={f('status')}
            className="w-[140px]"
            allowClear
            placeholder={f('allStatuses')}
            value={status}
            options={(
              ['PENDING', 'EFFECTIVE', 'REJECTED', 'VOIDED'] as const
            ).map((value) => ({
              value,
              label: t(
                value === 'VOIDED'
                  ? 'paymentVoided'
                  : value === 'EFFECTIVE'
                    ? 'paymentEffective'
                    : value === 'REJECTED'
                      ? 'paymentRejected'
                      : 'paymentPending',
              ),
            }))}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <Button
            type="primary"
            onClick={() => {
              setApplied({
                orderNumber: orderNumber.trim() || undefined,
                customerName: customerName.trim() || undefined,
                recorderName: recorderName.trim() || undefined,
                status,
              });
              setPage(1);
            }}
          >
            {t('search')}
          </Button>
          <Button type="link" onClick={reset}>
            {f('reset')}
          </Button>
        </div>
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
                    <div className={styles.templateActions}>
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
            <footer className={styles.templatePager}>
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
          <p className={`${styles.muted} px-4 py-10 text-center`}>
            {f('reviewEmpty')}
          </p>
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
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [reason, setReason] = useState('');
  const [needsReview, setNeedsReview] = useState(false);
  const [reviewedVersion, setReviewedVersion] = useState<string>();
  const [error, setError] = useState<string>();
  const [voucherAttempt, setVoucherAttempt] = useState(0);
  const [readyVouchers, setReadyVouchers] = useState<Record<string, boolean>>(
    {},
  );
  const [recordingProviderRefund, setRecordingProviderRefund] = useState(false);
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
      message.success(f('approveSuccess'));
      finish();
    },
    onError: reviewFailed,
  });
  const reject = useMutation({
    mutationFn: () => {
      if (!payment) throw new Error(t('paymentFailed'));
      return rejectPayment({ id, version: payment.version }, reason.trim());
    },
    onSuccess: () => {
      message.success(f('rejectSuccess'));
      finish();
    },
    onError: reviewFailed,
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
  const allowNavigation = useUnsavedChanges(
    Boolean(reason) || submitting,
    undefined,
    submitting,
  );
  const close = () => {
    if (submitting) return;
    const leave = () => {
      allowNavigation();
      onClose();
    };
    if (reason)
      modal.confirm({
        title: t('discardDraft'),
        content: t('discardDraftHint'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: leave,
      });
    else leave();
  };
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
                    reject.mutate();
                  }}
                >
                  {f('reject')}
                </Button>
                <Button
                  type="primary"
                  loading={approve.isPending}
                  disabled={!vouchersReady || busy}
                  onClick={() => vouchersReady && !busy && approve.mutate()}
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
            <Alert
              showIcon
              type="info"
              title={t('paymentVersion', { version: payment.version })}
            />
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
            <Alert
              showIcon
              type="info"
              title={f('reviewSummary', {
                number: payment.orderNumber,
                customer: payment.customerName ?? '—',
              })}
            />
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
                <Alert
                  showIcon
                  type="info"
                  title={f('providerRefundBoundaryNotice', {
                    currency: payment.orderCurrency,
                  })}
                />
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
                              ? ` (${ref.operatorRoleCode})`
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
