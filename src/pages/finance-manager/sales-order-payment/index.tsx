import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Link, useAccess, useModel, useSearchParams } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Select, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import orderZh from '@/locales/zh-CN/order';
import {
  isPaymentOverpayError,
  orderDetailPath,
  PaymentStatusTag,
  paymentCategoryKey,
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
import { toCents } from '../shared';
import ProviderRefundModal from './ProviderRefundModal';
import Voucher from './Voucher';

export default function PaymentReview() {
  const t = useI18n();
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
    <WorkspacePage
      title={t('finance.reviewTitle', '收款审核')}
      subtitle={t(
        'finance.reviewSubtitle',
        '核对销售提交的收款、账户与凭证，通过后计入订单生效收款。',
      )}
    >
      <div className={styles.stats}>
        {[
          {
            status: 'PENDING',
            label: t('list.review.pending', '待审核'),
            hint: t(
              'list.review.pendingHint',
              '未计入收款进度 · 审核须核对最新版本',
            ),
          },
          {
            status: 'EFFECTIVE',
            label: t('list.review.effective', '已通过'),
            hint: t('list.review.effectiveHint', '每笔只生效一次'),
          },
          {
            status: 'REJECTED',
            label: t('list.review.rejected', '已驳回'),
            hint: t('list.review.rejectedHint', '保留原因与补正轨迹'),
          },
          {
            status: 'VOIDED',
            label: t('list.review.voided', '已作废（订单取消）'),
            hint: t('list.review.voidedHint', '已退出待审核待办，仅保留历史'),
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
            <span>{t('list.review.orderNumber', '订单号')}</span>
            <Input
              aria-label={t('list.review.orderNumber', '订单号')}
              placeholder={t('finance.findOrderNumber', '输入订单号')}
              allowClear
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('list.review.customerName', '客户名称')}</span>
            <Input
              aria-label={t('list.review.customerName', '客户名称')}
              placeholder={t('finance.findCustomer', '输入客户名称')}
              allowClear
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('list.review.recorder', '录入人')}</span>
            <Input
              aria-label={t('list.review.recorder', '录入人')}
              placeholder={t('finance.findRecorder', '输入录入人')}
              allowClear
              value={recorderName}
              onChange={(event) => setRecorderName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('list.review.status', '审核状态')}</span>
            <Select
              aria-label={t('list.review.status', '审核状态')}
              value={status ?? ''}
              options={[
                {
                  value: '',
                  label: t('list.review.allStatuses', '全部状态'),
                },
                {
                  value: 'PENDING',
                  label: t('list.review.pending', '待审核'),
                },
                {
                  value: 'EFFECTIVE',
                  label: t('list.review.effective', '已通过'),
                },
                {
                  value: 'REJECTED',
                  label: t('list.review.rejected', '已驳回'),
                },
                {
                  value: 'VOIDED',
                  label: t('list.review.voided', '已作废（订单取消）'),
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
              {t('finance.query', '查询')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {t('finance.reset', '重置')}
            </Button>
          </div>
        </form>
        {query.data?.records.length ? (
          <>
            <GridTable
              minimum={960}
              alignRight={[2]}
              headers={[
                t('finance.orderCustomer', '订单 / 客户'),
                t('finance.category', '收款分类'),
                t('finance.amount', '金额'),
                t('finance.account', '收款账户'),
                t('finance.recorder', '录入人'),
                t('finance.status', '状态'),
                t('finance.actions', '操作'),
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
                  <td>
                    {t(
                      `order.${paymentCategoryKey(payment.category)}`,
                      (orderZh as Record<string, string>)[
                        paymentCategoryKey(payment.category)
                      ],
                    )}
                  </td>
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
                        ? `${t(
                            'order.statusBeforeVoid',
                            '作废前状态：{status}；保留原收款事实，不代表已退款。',
                            {
                              status:
                                payment.statusBeforeVoid === 'EFFECTIVE'
                                  ? t('order.paymentEffective', '已生效')
                                  : payment.statusBeforeVoid === 'REJECTED'
                                    ? t('order.paymentRejected', '已驳回')
                                    : t('order.paymentPending', '待审核'),
                            },
                          )} · ${t('order.orderStatusCancelled', '订单已取消')}`
                        : payment.orderStatus === 'COMPLETED'
                          ? t(
                              'order.orderCompletedReadonly',
                              '订单已完结 · 只读',
                            )
                          : t('list.paymentVersionShort', 'V{version}', {
                              version: payment.version,
                            })}
                    </div>
                    {payment.status === 'EFFECTIVE' &&
                      (toCents(payment.providerRefundedAmount ?? 0) ?? 0n) >
                        0n && (
                        <div className="mt-1 text-xs tabular-nums text-[var(--ant-color-warning-text-active)]">
                          {t(
                            'finance.providerRefundInlineTag',
                            '服务商侧已退 {amount}',
                            {
                              amount: money(
                                payment.providerRefundedAmount ?? 0,
                                payment.orderCurrency,
                              ),
                            },
                          )}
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
                          ? t('finance.reviewAction', '核对收款')
                          : t('finance.viewAction', '查看记录')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </GridTable>
            <footer className={styles.listPager}>
              <span className={styles.muted}>
                {t('finance.recordCount', '共 {count} 条', {
                  count: query.data.total,
                })}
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
            <p className={styles.muted}>
              {t('finance.reviewEmpty', '没有符合条件的收款。')}
            </p>
            <p className={`${styles.muted} text-xs`}>
              {t(
                'list.reviewEmptyHint',
                '待审核款通过后可在已生效中查询；订单取消作废的收款已自动退出待审核待办。',
              )}
            </p>
            {(applied.orderNumber ||
              applied.customerName ||
              applied.recorderName ||
              applied.status !== 'PENDING') && (
              <Button onClick={reset}>
                {t('finance.payoutResetFilters', '重置筛选')}
              </Button>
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
  const t = useI18n();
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
        ? t(
            'order.paymentAmountExceedsApprove',
            '本次收款金额已超过订单目前可收金额，不能审核通过；请驳回或待销售修改后重新审核。',
          )
        : errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
    );
    setNeedsReview(true);
    setReadyVouchers({});
    setVoucherAttempt((value) => value + 1);
    void query.refetch();
  };
  const approve = useMutation({
    mutationFn: () => {
      if (!payment)
        throw new Error(t('order.paymentFailed', '保存收款失败，请重试。'));
      return approvePayment({ id, version: payment.version });
    },
    onSuccess: () => {
      inFlight.current = false;
      message.success(t('finance.approveSuccess', '审核通过，收款已生效。'));
      finish();
    },
    onError: (cause) => {
      inFlight.current = false;
      reviewFailed(cause);
    },
  });
  const reject = useMutation({
    mutationFn: () => {
      if (!payment)
        throw new Error(t('order.paymentFailed', '保存收款失败，请重试。'));
      return rejectPayment({ id, version: payment.version }, reason.trim());
    },
    onSuccess: () => {
      inFlight.current = false;
      message.success(t('finance.rejectSuccess', '已驳回，原内容与原因保留。'));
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
      discardTitle: t('order.discardDraft', '放弃未保存的修改？'),
      discardDescription: t(
        'order.discardDraftHint',
        '关闭后将丢失当前输入，提交结果不明时请先核对结果。',
      ),
      confirm: t('order.confirm', '确认'),
      cancel: t('order.cancel', '取消'),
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
        title={
          actionable
            ? t('finance.reviewTitle', '收款审核')
            : t('finance.viewTitle', '收款记录')
        }
        onCancel={close}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button disabled={submitting} onClick={close}>
              {t('finance.close', '关闭')}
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
                      setError(t('finance.reasonRequired', '请填写驳回原因。'));
                      return;
                    }
                    if (inFlight.current) return;
                    inFlight.current = true;
                    reject.mutate();
                  }}
                >
                  {t('finance.reject', '驳回')}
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
                  {t('finance.approve', '审核通过')}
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
              {t('order.paymentVersion', '当前收款版本 V{version}', {
                version: payment.version,
              })}{' '}
              ·{' '}
              {t(
                'finance.reviewSummary',
                '订单 {number} · 客户 {customer}。核对原录入内容与凭证后处理。',
                {
                  number: payment.orderNumber,
                  customer: payment.customerName ?? '—',
                },
              )}
            </div>
            {(needsReview || versionChanged) && (
              <Alert
                showIcon
                type="warning"
                title={t(
                  'order.paymentVersionChanged',
                  '收款资料可能已更新，请重新核对最新金额、账户与凭证。原输入已保留。',
                )}
                action={
                  <Button
                    disabled={query.isFetching || query.isError}
                    onClick={() => {
                      setReviewedVersion(String(payment.version));
                      setNeedsReview(false);
                      setError(undefined);
                    }}
                  >
                    {t('order.confirmLatestVersion', '已核对最新资料')}
                  </Button>
                }
              />
            )}
            {payment.status === 'VOIDED' && (
              <Alert
                showIcon
                type="warning"
                title={t('order.paymentVoided', '已作废（订单取消）')}
                description={t(
                  'order.statusBeforeVoid',
                  '作废前状态：{status}；保留原收款事实，不代表已退款。',
                  {
                    status:
                      payment.statusBeforeVoid === 'EFFECTIVE'
                        ? t('order.paymentEffective', '已生效')
                        : payment.statusBeforeVoid === 'REJECTED'
                          ? t('order.paymentRejected', '已驳回')
                          : t('order.paymentPending', '待审核'),
                  },
                )}
              />
            )}
            {payment.orderStatus === 'CANCELLED' &&
              payment.status !== 'VOIDED' && (
                <Alert
                  showIcon
                  type="warning"
                  title={t(
                    'finance.orderCancelledReadonly',
                    '订单已取消，收款记录只读，不可再审核生效。',
                  )}
                />
              )}
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className={styles.muted}>
                  {t('finance.category', '收款分类')}
                </dt>
                <dd>
                  {t(
                    `order.${paymentCategoryKey(payment.category)}`,
                    (orderZh as Record<string, string>)[
                      paymentCategoryKey(payment.category)
                    ],
                  )}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('finance.amount', '金额')}</dt>
                <dd>{money(payment.amount, payment.orderCurrency)}</dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('finance.account', '收款账户')}
                </dt>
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
                      {t('finance.bankCode', '银行代码')}: {payment.bankCode}
                    </div>
                  )}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('finance.recorder', '录入人')}
                </dt>
                <dd>
                  {payment.recorderName || '—'} · {dateText(payment.gmtCreate)}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('finance.paidAt', '收款时间')}
                </dt>
                <dd>{dateText(payment.paidAt)}</dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('finance.status', '状态')}</dt>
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
              <h3 className="font-semibold">
                {t('finance.vouchers', '凭证附件')}
              </h3>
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
                <Alert
                  showIcon
                  type="warning"
                  title={t('finance.noVoucher', '缺少凭证，不能审核通过。')}
                />
              )}
            </div>
            {payment.status === 'EFFECTIVE' && (
              <section className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="m-0 text-sm font-semibold">
                      {t(
                        'finance.providerRefundSectionTitle',
                        '服务商侧原币退款核对',
                      )}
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
                      {providerRefundedCents === 0n
                        ? t('finance.providerRefundStatusNone', '无服务商退款')
                        : providerRemainingCents === 0n
                          ? t(
                              'finance.providerRefundStatusFull',
                              '已全额原币退款',
                            )
                          : t(
                              'finance.providerRefundStatusPartial',
                              '部分原币退款',
                            )}
                    </Tag>
                  </div>
                  {canRecordProviderRefund && (
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => setRecordingProviderRefund(true)}
                    >
                      {t(
                        'finance.providerRefundRecordBtn',
                        '登记服务商侧原币退款',
                      )}
                    </Button>
                  )}
                </div>
                <div className={`${styles.groupHint} !mb-0`} role="note">
                  {t(
                    'finance.providerRefundBoundaryNotice',
                    '本记录仅用于核对服务商侧原币（{currency}）客户退款，保留原已生效收款历史只读，不生成公司人民币资金流水、不增减公司余额、不按参考汇率自动折算；若公司实际退人民币，请在「资金流水」单独登记。',
                    {
                      currency: payment.orderCurrency,
                    },
                  )}
                </div>
                <dl className="grid gap-2 text-xs tabular-nums sm:grid-cols-3">
                  <div>
                    <dt className={styles.muted}>
                      {t(
                        'finance.providerRefundOriginalAmt',
                        '原已生效收款金额',
                      )}
                    </dt>
                    <dd className="m-0 font-semibold">
                      {money(payment.amount, payment.orderCurrency)}
                    </dd>
                  </div>
                  <div>
                    <dt className={styles.muted}>
                      {t(
                        'finance.providerRefundRecordedAmt',
                        '已核对服务商退款',
                      )}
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
                      {t(
                        'finance.providerRefundRemainingAmt',
                        '剩余可核对退款',
                      )}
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
                              ? ` (${payoutRoleLabel(t, ref.operatorRoleCode)})`
                              : ''}
                            {ref.gmtCreate
                              ? ` · ${dateText(ref.gmtCreate)}`
                              : ''}
                          </span>
                        </div>
                        <div>
                          <span className={styles.muted}>
                            {t(
                              'finance.providerRefundReasonLabel',
                              '退款原因及核对依据',
                            )}
                            ：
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
                  <div className={styles.muted}>
                    {t(
                      'finance.providerRefundEmpty',
                      '当前收款暂无服务商侧原币退款核对记录',
                    )}
                  </div>
                )}
              </section>
            )}
            {actionable && (
              <Field
                label={t('finance.rejectReason', '驳回原因（驳回时必填）')}
              >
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
