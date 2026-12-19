import { UploadOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import type { UploadFile } from 'antd';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  Upload,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { centsText, toCents } from '@/pages/finance-manager/shared';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import {
  createPayment,
  getPayment,
  updatePayment,
} from '@/services/finance/salesOrderPayment';
import { getOrder } from '@/services/sales/salesOrder';
import {
  ORDER_PAYMENT_VOUCHER_MODEL,
  uploadAttachment,
} from '@/services/system/attachment';
import { createUuidV4 } from '@/utils/uuid';
import { useStyles } from '../shared/style';
import { errorMessage, Field, money } from '../shared/ui';
import {
  isPaymentOverpayError,
  PaymentStatusTag,
  paymentCategoryKey,
  useOrderText,
} from './shared';

const categories: Record<
  Sales.PaymentMethod,
  Finance.SalesOrderPaymentCategory[]
> = {
  DEPOSIT_BALANCE: ['DEPOSIT', 'BALANCE'],
  FULL: ['FULL'],
  CASH_ON_DELIVERY: ['CASH_ON_DELIVERY'],
};

export default function SalesOrderPaymentModal({
  order,
  accounts,
  correct,
  onCancel,
  onSaved,
}: {
  order: Sales.Order;
  accounts: Finance.PaymentAccount[];
  correct?: Finance.SalesOrderPayment;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [base, setBase] = useState(correct);
  const editing = base?.status === 'PENDING';
  const [orderSummary, setOrderSummary] = useState(order);
  const [latest, setLatest] = useState<Finance.SalesOrderPayment>();
  const [uncertain, setUncertain] = useState(false);
  const [overpayRejected, setOverpayRejected] = useState(false);
  const submitted = useRef<
    Finance.SalesOrderPaymentForm | Finance.SalesOrderPaymentUpdate | undefined
  >(undefined);
  const inFlight = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [category, setCategory] = useState<Finance.SalesOrderPaymentCategory>(
    correct?.category ?? categories[order.paymentMethod][0],
  );
  useEffect(() => {
    setOrderSummary(order);
  }, [order]);
  useEffect(() => {
    let active = true;
    Promise.resolve(getOrder(order.id))
      .then((fresh) => {
        if (active && fresh) setOrderSummary(fresh);
      })
      .catch(() => {
        /* Keep the passed order summary if the refresh fails. */
      });
    return () => {
      active = false;
    };
  }, [order.id]);
  const [amount, setAmount] = useState(correct ? String(correct.amount) : '');
  const [accountId, setAccountId] = useState(correct?.paymentAccountId ?? '');
  const [paidAt, setPaidAt] = useState<Dayjs>(
    correct ? dayjs(correct.paidAt) : dayjs(),
  );
  const [remark, setRemark] = useState(correct?.remark ?? '');
  const initialFiles = (payment?: Finance.SalesOrderPayment): UploadFile[] =>
    payment?.status === 'PENDING'
      ? (payment.attachments ?? []).map((file) => ({
          uid: String(file.id),
          name: file.originalName,
          status: 'done',
          url: file.previewUrl ?? undefined,
          response: { id: file.id },
        }))
      : [];
  const [files, setFiles] = useState<UploadFile[]>(() => initialFiles(correct));
  const [error, setError] = useState<string>();
  const account = accounts.find(
    (item) => String(item.id) === String(accountId),
  );
  const doneIds = files
    .filter((file) => file.status === 'done' && file.response?.id)
    .map((file) => String(file.response.id));
  const vouchersReady = files.length > 0 && doneIds.length === files.length;
  const totalCents = toCents(orderSummary.totalAmount);
  const taxCents = toCents(orderSummary.taxAmount);
  const receivableCents =
    orderSummary.receivableAmount != null
      ? toCents(orderSummary.receivableAmount)
      : totalCents != null && taxCents != null
        ? totalCents + taxCents
        : null;
  const effectiveCents =
    toCents(orderSummary.effectivePaymentAmount ?? 0) ?? 0n;
  const pendingCents = toCents(orderSummary.pendingPaymentAmount ?? 0) ?? 0n;
  const selfPendingCents = editing && base ? (toCents(base.amount) ?? 0n) : 0n;
  const pendingOccupiedCents =
    editing && pendingCents > selfPendingCents
      ? pendingCents - selfPendingCents
      : editing
        ? 0n
        : pendingCents;
  const availableCents =
    receivableCents == null
      ? null
      : receivableCents - effectiveCents - pendingOccupiedCents;
  const availableDisplayCents =
    availableCents == null ? null : availableCents > 0n ? availableCents : 0n;
  const availableText =
    availableDisplayCents == null
      ? '—'
      : money(centsText(availableDisplayCents), orderSummary.currency);
  const amountCents = /^\d+(\.\d{1,2})?$/.test(amount.trim())
    ? toCents(amount.trim())
    : null;
  const limitError =
    availableCents != null &&
    amountCents != null &&
    amountCents > 0n &&
    amountCents > availableCents
      ? t('paymentAmountExceeds', { amount: availableText })
      : undefined;
  const overpayError = overpayRejected
    ? t('paymentAmountExceeds', { amount: availableText })
    : undefined;
  const shownError = limitError ?? overpayError ?? error;
  const mutation = useMutation({
    mutationFn: (
      input: Finance.SalesOrderPaymentForm | Finance.SalesOrderPaymentUpdate,
    ) => ('requestId' in input ? createPayment(input) : updatePayment(input)),
    onSettled: () => {
      inFlight.current = false;
    },
    onSuccess: (saved) => {
      message.success(
        t(
          saved.status === 'EFFECTIVE'
            ? 'paymentEffectiveSaved'
            : 'paymentPendingSaved',
        ),
      );
      allowNavigation();
      onSaved();
    },
    onError: async (cause) => {
      if (isPaymentOverpayError(cause)) {
        setOverpayRejected(true);
        setError(undefined);
        setUncertain(false);
        void getOrder(order.id)
          .then((fresh) => setOrderSummary(fresh))
          .catch(() => {
            /* Keep the last backend summary if refresh fails. */
          });
        return;
      }
      setOverpayRejected(false);
      setError(errorMessage(cause, t('paymentFailed')));
      const unknown =
        !(cause instanceof Error) || cause.name !== 'BusinessError';
      setUncertain(unknown);
      if (!unknown && editing && base) {
        try {
          const fresh = await getPayment(base.id);
          if (String(fresh.version) !== String(base.version)) {
            setLatest(fresh);
            void getOrder(order.id)
              .then((latestOrder) => setOrderSummary(latestOrder))
              .catch(() => {
                /* Keep the last backend summary if refresh fails. */
              });
          }
        } catch {
          /* Preserve the submitted draft. */
        }
      }
    },
  });
  const allowNavigation = useUnsavedChanges(
    dirty || mutation.isPending || uncertain,
    undefined,
    mutation.isPending,
  );
  const close = () => {
    if (mutation.isPending) return;
    const leave = () => {
      allowNavigation();
      onCancel();
    };
    if (dirty || uncertain)
      modal.confirm({
        title: t('discardDraft'),
        content: t('discardDraftHint'),
        onOk: leave,
        okText: t('confirm'),
        cancelText: t('cancel'),
      });
    else leave();
  };
  const reload = () => {
    if (latest?.status !== 'PENDING') return;
    setBase(latest);
    setAmount(String(latest.amount));
    setCategory(latest.category);
    setAccountId(latest.paymentAccountId);
    setPaidAt(dayjs(latest.paidAt));
    setRemark(latest.remark ?? '');
    setFiles(initialFiles(latest));
    setLatest(undefined);
    setDirty(false);
    setError(undefined);
    setOverpayRejected(false);
    void getOrder(order.id)
      .then((fresh) => setOrderSummary(fresh))
      .catch(() => {
        /* Keep the last backend summary if refresh fails. */
      });
  };
  const submit = () => {
    if (inFlight.current || mutation.isPending) return;
    if (uncertain && submitted.current) {
      inFlight.current = true;
      mutation.mutate(submitted.current);
      return;
    }
    const value = Number(amount);
    if (
      !/^\d+(\.\d{1,2})?$/.test(amount.trim()) ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      setOverpayRejected(false);
      setError(t('amountInvalid'));
      return;
    }
    if (limitError) {
      setOverpayRejected(false);
      setError(undefined);
      return;
    }
    if (!account && !(editing && accountId === base?.paymentAccountId)) {
      setError(t('accountRequired'));
      return;
    }
    if (!vouchersReady) {
      setError(t('voucherRequired'));
      return;
    }
    const input = {
      orderId: order.id,
      category,
      amount: value,
      paidAt: paidAt.toISOString(),
      paymentAccountId: accountId,
      attachmentIds: doneIds,
      remark: remark.trim() || null,
    };
    if (editing && base) {
      submitted.current = { ...input, id: base.id, version: base.version };
    } else {
      let requestId: string;
      try {
        requestId = createUuidV4();
      } catch {
        setError(t('secureRandomUnavailable'));
        return;
      }
      submitted.current = {
        ...input,
        requestId,
        previousPaymentId: base?.id ?? null,
      };
    }
    inFlight.current = true;
    mutation.mutate(submitted.current);
  };
  return (
    <Modal
      open
      width={640}
      title={
        editing
          ? t('editPendingPayment')
          : correct
            ? t('fixPayment')
            : t('recordPayment')
      }
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close}>{t('cancel')}</Button>
          <Button
            type="primary"
            disabled={
              !uncertain &&
              (!vouchersReady || Boolean(latest) || Boolean(limitError))
            }
            loading={mutation.isPending}
            onClick={submit}
          >
            {t(uncertain ? 'retrySubmission' : 'savePayment')}
          </Button>
        </div>
      }
    >
      {uncertain && (
        <Alert showIcon type="warning" title={t('submissionUncertain')} />
      )}
      {latest && (
        <Alert
          showIcon
          type="warning"
          title={t('paymentVersionChanged')}
          action={
            latest.status === 'PENDING' ? (
              <Button onClick={reload}>{t('reloadLatest')}</Button>
            ) : undefined
          }
        />
      )}
      <div
        className={styles.stack}
        inert={mutation.isPending || uncertain}
        onChange={() => setDirty(true)}
      >
        <Alert
          showIcon
          type="info"
          title={t('paymentFormHint', {
            number: order.orderNumber,
            currency: order.currency,
          })}
        />
        {receivableCents != null && (
          <Alert
            showIcon
            type="info"
            title={t(editing ? 'paymentAvailableEditing' : 'paymentAvailable', {
              available: availableText,
              receivable: money(
                centsText(receivableCents),
                orderSummary.currency,
              ),
              effective: money(
                centsText(effectiveCents),
                orderSummary.currency,
              ),
              pending: money(
                centsText(pendingOccupiedCents),
                orderSummary.currency,
              ),
            })}
          />
        )}
        {correct?.status === 'REJECTED' && (
          <Alert
            showIcon
            type="warning"
            title={t('correctHint')}
            description={
              <div className="grid gap-1">
                <span>
                  {t('rejectReasonLabel')}: {correct.rejectReason || '—'}
                </span>
                <span>
                  {t('paymentStatus')}:{' '}
                  <PaymentStatusTag status={correct.status} />
                </span>
              </div>
            }
          />
        )}
        {!accounts.length && (
          <Alert showIcon type="warning" title={t('noAccounts')} />
        )}
        <div className={styles.fields}>
          <Field label={t('paymentCategory')}>
            {(id) => (
              <Select
                id={id}
                disabled={editing}
                value={category}
                options={categories[order.paymentMethod].map((value) => ({
                  value,
                  label: t(paymentCategoryKey(value)),
                }))}
                onChange={(value) => {
                  setCategory(value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field
            label={t('paymentAmountWithCurrency', { currency: order.currency })}
          >
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                value={amount}
                prefix={order.currency === 'TWD' ? 'NT$' : '¥'}
                status={limitError ? 'error' : undefined}
                aria-invalid={Boolean(limitError)}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setOverpayRejected(false);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('accountLabel')}>
            {(id) => (
              <Select
                id={id}
                value={accountId || undefined}
                placeholder={t('selectAccount')}
                options={[
                  ...(editing &&
                  base &&
                  !accounts.some(
                    (item) => String(item.id) === String(base.paymentAccountId),
                  )
                    ? [
                        {
                          ...base,
                          id: base.paymentAccountId,
                          title: base.accountTitle,
                        },
                      ]
                    : []),
                  ...accounts,
                ].map((item) => ({
                  value: item.id,
                  label: `${item.title} · ${item.accountName} · ${item.accountNo}`,
                }))}
                onChange={(value) => {
                  setAccountId(value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field label={t('paidAt')}>
            {(id) => (
              <DatePicker
                id={id}
                showTime
                className="w-full"
                value={paidAt}
                onChange={(value) => {
                  if (value) {
                    setPaidAt(value);
                    setDirty(true);
                  }
                }}
              />
            )}
          </Field>
          <div className="col-span-2">
            <span className={styles.muted}>
              {t('accountHint', {
                title: account?.title ?? '—',
                name: account?.accountName ?? '—',
                bank: account?.bankName ?? '—',
                branch: account?.branchName ?? '—',
                no: account?.accountNo ?? '—',
              })}
            </span>
          </div>
          <div className="col-span-2">
            <Field label={t('paymentRemark')}>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                />
              )}
            </Field>
          </div>
          <div className={`${styles.field} col-span-2`}>
            <span>{t('voucher')}</span>
            <Upload
              multiple
              disabled={mutation.isPending}
              accept="image/png,image/jpeg,image/webp,application/pdf"
              fileList={files}
              onChange={({ fileList }) => {
                setFiles(fileList);
                setDirty(true);
              }}
              customRequest={async ({ file, onSuccess, onError }) => {
                try {
                  const attachment = await uploadAttachment(
                    file as File,
                    ORDER_PAYMENT_VOUCHER_MODEL,
                  );
                  onSuccess?.(attachment);
                } catch (cause) {
                  setError(errorMessage(cause, t('uploadFailed')));
                  onError?.(cause as Error);
                }
              }}
            >
              <Button icon={<UploadOutlined aria-hidden="true" />}>
                {t('chooseFile')}
              </Button>
            </Upload>
            <span className={styles.muted}>{t('voucherHint')}</span>
          </div>
        </div>
        {shownError && <Alert showIcon type="error" title={shownError} />}
      </div>
    </Modal>
  );
}
