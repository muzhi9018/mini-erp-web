import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Tag,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import {
  centsText,
  type IdempotentSubmission,
  nextSubmissionSafely,
  parseAmountResult,
  toCents,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import {
  paymentCategoryKey,
  useOrderText,
} from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  currencySymbol,
  dateText,
  errorMessage,
  Field,
  money,
} from '@/pages/sales-manager/shared/ui';
import { recordProviderRefund } from '@/services/finance/salesOrderPayment';
import { ORDER_PAYMENT_VOUCHER_MODEL } from '@/services/system/attachment';

export default function ProviderRefundModal({
  payment,
  onCancel,
  onSaved,
}: {
  payment: Finance.SalesOrderPayment;
  onCancel: () => void;
  onSaved: (created: Finance.SalesOrderPaymentRefund) => void;
}) {
  const f = useFinanceText();
  const o = useOrderText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();

  const remainingCents =
    toCents(
      payment.providerRemainingRefundableAmount ??
        Math.max(0, payment.amount - (payment.providerRefundedAmount ?? 0)),
    ) ?? 0n;

  const [amountRaw, setAmountRaw] = useState(() =>
    remainingCents > 0n ? centsText(remainingCents) : '',
  );
  const [refundedAt, setRefundedAt] = useState<Dayjs>(() => dayjs());
  const [reason, setReason] = useState('');
  const [remark, setRemark] = useState('');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const parsedAmount = parseAmountResult(amountRaw, { positive: true });
  const inputCents =
    parsedAmount.value != null ? toCents(parsedAmount.value) : null;

  const mutation = useMutation({
    mutationFn: (form: Finance.SalesOrderPaymentRefundForm) =>
      recordProviderRefund(form),
    onSuccess: (created) => {
      message.success(f('providerRefundSuccess'));
      allowNavigation();
      client.invalidateQueries({ queryKey: ['payment', payment.id] });
      client.invalidateQueries({ queryKey: ['review-payments'] });
      client.invalidateQueries({ queryKey: ['order-payments'] });
      client.invalidateQueries({ queryKey: ['order', payment.orderId] });
      client.invalidateQueries({ queryKey: ['orders'] });
      client.invalidateQueries({ queryKey: ['order-provider-refunds'] });
      onSaved(created);
    },
    onError: (cause) => {
      setError(errorMessage(cause, f('actionFailed')));
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  const handleSubmit = () => {
    setError(undefined);
    if (parsedAmount.value == null || inputCents == null || inputCents <= 0n) {
      setError(f('providerRefundAmountInvalid'));
      return;
    }
    if (inputCents > remainingCents) {
      setError(
        f('providerRefundAmountExceeds', {
          max: money(centsText(remainingCents), payment.orderCurrency),
        }),
      );
      return;
    }
    if (!refundedAt?.isValid() || refundedAt.isAfter(dayjs())) {
      setError(f('providerRefundTimeFuture'));
      return;
    }
    if (payment.paidAt && refundedAt.isBefore(dayjs(payment.paidAt))) {
      setError(f('providerRefundTimeBeforePaid'));
      return;
    }
    if (!reason.trim()) {
      setError(f('providerRefundReasonRequired'));
      return;
    }
    if (!uploadsReady(files)) {
      setError(f('providerRefundVoucherRequired'));
      return;
    }

    const corePayload: Omit<Finance.SalesOrderPaymentRefundForm, 'requestId'> =
      {
        paymentId: payment.id,
        currency: payment.orderCurrency,
        amount: parsedAmount.value,
        refundedAt: refundedAt.toISOString(),
        reason: reason.trim(),
        remark: remark.trim() || null,
        attachmentIds: uploadedIds(files),
      };
    const sub = nextSubmissionSafely(submissionRef.current, corePayload);
    if (!sub) {
      setError(f('secureRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...corePayload, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={720}
      title={f('providerRefundModalTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={mutation.isPending}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            disabled={mutation.isPending || remainingCents <= 0n}
            loading={mutation.isPending}
            onClick={handleSubmit}
          >
            {f('providerRefundSubmitBtn')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={f('providerRefundBoundaryNotice', {
            currency: payment.orderCurrency,
          })}
        />

        {/* 原已生效收款只读快照 */}
        <dl className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 text-xs sm:grid-cols-3">
          <div>
            <dt className={styles.muted}>{f('orderCustomer')}</dt>
            <dd className="m-0 font-medium">
              <span className="font-mono">{payment.orderNumber}</span>
              {payment.customerName ? ` · ${payment.customerName}` : ''}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{f('category')}</dt>
            <dd className="m-0">{o(paymentCategoryKey(payment.category))}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{f('paidAt')}</dt>
            <dd className="m-0 tabular-nums">{dateText(payment.paidAt)}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{f('providerRefundOriginalAmt')}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {money(payment.amount, payment.orderCurrency)}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{f('providerRefundRecordedAmt')}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {money(
                payment.providerRefundedAmount ?? 0,
                payment.orderCurrency,
              )}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{f('providerRefundRemainingAmt')}</dt>
            <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
              {money(centsText(remainingCents), payment.orderCurrency)}
            </dd>
          </div>
          <div className="sm:col-span-3">
            <dt className={styles.muted}>{f('account')}</dt>
            <dd className="m-0">
              {payment.accountTitle} · {payment.accountName} ·{' '}
              <span className="font-mono">{payment.accountNo}</span>
            </dd>
          </div>
        </dl>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={f('providerRefundCurrency')}>
            {() => (
              <div className="flex h-8 items-center gap-2">
                <Tag color="blue">{payment.orderCurrency}</Tag>
                <span className={styles.muted}>
                  {f('providerRefundCurrencyLocked')}
                </span>
              </div>
            )}
          </Field>
          <Field
            label={`${f('providerRefundAmountLabel')} (${payment.orderCurrency})`}
            required
          >
            {(id) => (
              <Input
                id={id}
                prefix={currencySymbol(payment.orderCurrency)}
                inputMode="decimal"
                value={amountRaw}
                suffix={
                  remainingCents > 0n && inputCents !== remainingCents ? (
                    <Button
                      type="link"
                      size="small"
                      className="!h-auto !p-0 text-xs"
                      onClick={() => {
                        setAmountRaw(centsText(remainingCents));
                        setDirty(true);
                      }}
                    >
                      {f('providerRefundFillRemaining')}
                    </Button>
                  ) : undefined
                }
                onChange={(e) => {
                  setAmountRaw(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field label={f('providerRefundTimeLabel')} required>
            {(id) => (
              <DatePicker
                id={id}
                showTime
                className="w-full"
                value={refundedAt}
                disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                onChange={(val) => {
                  if (val) {
                    setRefundedAt(val);
                    setDirty(true);
                  }
                }}
              />
            )}
          </Field>
          <Field label={f('remark')}>
            {(id) => (
              <Input
                id={id}
                maxLength={1024}
                placeholder={f('providerRefundRemarkPlaceholder')}
                value={remark}
                onChange={(e) => {
                  setRemark(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <div className="sm:col-span-2">
            <Field label={f('providerRefundReasonLabel')} required>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  placeholder={f('providerRefundReasonPlaceholder')}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label={f('providerRefundVoucherLabel')} required>
              {() => (
                <VoucherUpload
                  model={ORDER_PAYMENT_VOUCHER_MODEL}
                  files={files}
                  onChange={(next) => {
                    setFiles(next);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          </div>
        </div>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
