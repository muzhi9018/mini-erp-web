import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Select } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import {
  orderDetailPath,
  PaymentStatusTag,
  paymentCategoryKey,
  useOrderText,
} from '@/pages/sales-manager/order/shared';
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
} from '@/services/finance/orderPayment';
import { useFinanceText } from '../shared';
import Voucher from './Voucher';

export default function PaymentReview() {
  const t = useOrderText();
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const canReview = hasPermission('finance-manager:payment-review:review');
  const canOrder = hasPermission('orderQuery');
  const [orderNumber, setOrderNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [recorderName, setRecorderName] = useState('');
  const [status, setStatus] = useState<Finance.PaymentStatus | undefined>(
    'PENDING',
  );
  const [page, setPage] = useState(1);
  const [openedId, setOpenedId] = useState<Finance.Id>();
  const params: Finance.PaymentQuery = {
    pageNum: page,
    pageSize: 15,
    orderNumber: orderNumber.trim() || undefined,
    customerName: customerName.trim() || undefined,
    recorderName: recorderName.trim() || undefined,
    status,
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
            options={(['PENDING', 'EFFECTIVE', 'REJECTED'] as const).map(
              (value) => ({
                value,
                label: t(
                  value === 'EFFECTIVE'
                    ? 'paymentEffective'
                    : value === 'REJECTED'
                      ? 'paymentRejected'
                      : 'paymentPending',
                ),
              }),
            )}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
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
                        payment.orderStatus !== 'COMPLETED'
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
}: {
  id: Finance.Id;
  canReview: boolean;
  onClose: () => void;
}) {
  const t = useOrderText();
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [voucherAttempt, setVoucherAttempt] = useState(0);
  const [readyVouchers, setReadyVouchers] = useState<Record<string, boolean>>(
    {},
  );
  const query = useQuery({
    queryKey: ['payment', id],
    queryFn: () => getPayment(id),
    retry: false,
  });
  const payment = query.data;
  const finish = () => {
    client.invalidateQueries({ queryKey: ['review-payments'] });
    if (payment)
      client.invalidateQueries({ queryKey: ['order', payment.orderId] });
    onClose();
  };
  const approve = useMutation({
    mutationFn: () => approvePayment(id),
    onSuccess: () => {
      message.success(f('approveSuccess'));
      finish();
    },
    onError: (cause) => setError(errorMessage(cause, f('actionFailed'))),
  });
  const reject = useMutation({
    mutationFn: () => rejectPayment(id, reason.trim()),
    onSuccess: () => {
      message.success(f('rejectSuccess'));
      finish();
    },
    onError: (cause) => setError(errorMessage(cause, f('actionFailed'))),
  });
  const voucherKey = (file: Finance.Attachment) =>
    `${file.id}:${file.previewUrl ?? ''}:${voucherAttempt}`;
  const vouchersReady =
    Boolean(payment?.attachments?.length) &&
    payment?.attachments?.every((file) => readyVouchers[voucherKey(file)]);
  const busy = approve.isPending || reject.isPending;
  const actionable =
    canReview &&
    payment?.status === 'PENDING' &&
    payment.orderStatus !== 'COMPLETED';
  return (
    <Modal
      open
      width={680}
      title={actionable ? f('reviewTitle') : f('viewTitle')}
      onCancel={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>{f('close')}</Button>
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
          {error && <Alert showIcon type="error" title={error} />}
        </div>
      )}
    </Modal>
  );
}
