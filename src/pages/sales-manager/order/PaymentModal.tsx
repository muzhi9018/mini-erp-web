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
import { useState } from 'react';
import { createPayment } from '@/services/finance/orderPayment';
import {
  ORDER_PAYMENT_VOUCHER_MODEL,
  uploadAttachment,
} from '@/services/system/attachment';
import { useStyles } from '../shared/style';
import { errorMessage, Field } from '../shared/ui';
import { PaymentStatusTag, paymentCategoryKey, useOrderText } from './shared';

const categories: Record<Sales.PaymentMethod, Finance.PaymentCategory[]> = {
  DEPOSIT_BALANCE: ['DEPOSIT', 'BALANCE'],
  FULL: ['FULL'],
  CASH_ON_DELIVERY: ['CASH_ON_DELIVERY'],
};

export default function PaymentModal({
  order,
  accounts,
  correct,
  onCancel,
  onSaved,
}: {
  order: Sales.Order;
  accounts: Finance.PaymentAccount[];
  correct?: Finance.Payment;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [category, setCategory] = useState<Finance.PaymentCategory>(
    correct?.category ?? categories[order.paymentMethod][0],
  );
  const [amount, setAmount] = useState(correct ? String(correct.amount) : '');
  const [accountId, setAccountId] = useState(correct?.paymentAccountId ?? '');
  const [paidAt, setPaidAt] = useState<Dayjs>(
    correct ? dayjs(correct.paidAt) : dayjs(),
  );
  const [remark, setRemark] = useState(correct?.remark ?? '');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [error, setError] = useState<string>();
  const account = accounts.find(
    (item) => String(item.id) === String(accountId),
  );
  const doneIds = files
    .filter((file) => file.status === 'done' && file.response?.id)
    .map((file) => String(file.response.id));
  const vouchersReady = files.length > 0 && doneIds.length === files.length;
  const mutation = useMutation({
    mutationFn: createPayment,
    onSuccess: (saved) => {
      message.success(
        t(
          saved.status === 'EFFECTIVE'
            ? 'paymentEffectiveSaved'
            : 'paymentPendingSaved',
        ),
      );
      onSaved();
    },
    onError: (cause) => setError(errorMessage(cause, t('paymentFailed'))),
  });
  const submit = () => {
    const value = Number(amount);
    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
      setError(t('amountInvalid'));
      return;
    }
    if (!account) {
      setError(t('accountRequired'));
      return;
    }
    if (!vouchersReady) {
      setError(t('voucherRequired'));
      return;
    }
    mutation.mutate({
      orderId: order.id,
      category,
      amount: value,
      paidAt: paidAt.toISOString(),
      paymentAccountId: account.id,
      attachmentIds: doneIds,
      remark: remark.trim() || null,
      previousPaymentId: correct?.id ?? null,
    });
  };
  return (
    <Modal
      open
      width={640}
      title={correct ? t('fixPayment') : t('recordPayment')}
      onCancel={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel}>{t('cancel')}</Button>
          <Button
            type="primary"
            disabled={!vouchersReady}
            loading={mutation.isPending}
            onClick={submit}
          >
            {t('savePayment')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="info"
          title={t('paymentFormHint', {
            number: order.orderNumber,
            currency: order.currency,
          })}
        />
        {correct && (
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
                value={category}
                options={categories[order.paymentMethod].map((value) => ({
                  value,
                  label: t(paymentCategoryKey(value)),
                }))}
                onChange={setCategory}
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
                options={accounts.map((item) => ({
                  value: item.id,
                  label: `${item.title} · ${item.accountName} · ${item.accountNo}`,
                }))}
                onChange={setAccountId}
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
                onChange={(value) => value && setPaidAt(value)}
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
              onChange={({ fileList }) => setFiles(fileList)}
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
