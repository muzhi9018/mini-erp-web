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
import { useRef, useState } from 'react';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import {
  createPayment,
  getPayment,
  updatePayment,
} from '@/services/finance/salesOrderPayment';
import {
  ORDER_PAYMENT_VOUCHER_MODEL,
  uploadAttachment,
} from '@/services/system/attachment';
import { createUuidV4 } from '@/utils/uuid';
import { useStyles } from '../shared/style';
import { errorMessage, Field } from '../shared/ui';
import { PaymentStatusTag, paymentCategoryKey, useOrderText } from './shared';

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
  const [latest, setLatest] = useState<Finance.SalesOrderPayment>();
  const [uncertain, setUncertain] = useState(false);
  const submitted = useRef<
    Finance.SalesOrderPaymentForm | Finance.SalesOrderPaymentUpdate | undefined
  >(undefined);
  const inFlight = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [category, setCategory] = useState<Finance.SalesOrderPaymentCategory>(
    correct?.category ?? categories[order.paymentMethod][0],
  );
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
      setError(errorMessage(cause, t('paymentFailed')));
      const unknown =
        !(cause instanceof Error) || cause.name !== 'BusinessError';
      setUncertain(unknown);
      if (!unknown && editing && base) {
        try {
          setLatest(await getPayment(base.id));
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
      setError(t('amountInvalid'));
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
            disabled={!uncertain && (!vouchersReady || Boolean(latest))}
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
                onChange={(event) => setAmount(event.target.value)}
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
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
