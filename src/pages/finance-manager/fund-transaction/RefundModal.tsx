import {
  Alert,
  App,
  Button,
  DatePicker,
  Form,
  Input,
  Modal,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  getFundTransactionRefundState,
  refundFundTransaction,
} from '@/services/finance/fundTransaction';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { useFinanceRefresh } from '../refresh';
import {
  absAmount,
  amountErrorKey,
  cny,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
  parseAmountResult,
  toCents,
  useFinanceText,
} from '../shared';
import { useCompanyAccountOptions } from '../useCompanyAccountOptions';
import VoucherUpload, { uploadedIds, uploadsReady } from '../VoucherUpload';

export function RefundModal({
  record,
  remainingAmount,
  refundState,
  onClose,
  onDone,
}: {
  record: Finance.FundTransaction;
  remainingAmount: number | null | undefined;
  refundState?: Finance.FundTransactionRefundState;
  onClose: () => void;
  onDone: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refresh = useFinanceRefresh();
  const [form] = Form.useForm<{
    accountId?: string;
    amount: string;
    occurredAt: Dayjs;
    reason: string;
    remark?: string;
  }>();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const submission = useRef<IdempotentSubmission | undefined>(undefined);
  const inFlight = useRef(false);
  const purpose =
    record.amount != null && record.amount > 0 ? 'PAYMENT' : 'RECEIPT';
  const options = useCompanyAccountOptions(purpose, { enabled: true });
  const remainingCents = toCents(remainingAmount) ?? 0n;
  const { close, allowNavigation } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  useRestoreFocus();
  const finish = (ledger: string) => {
    message.success(f('refundSuccess', { ledger }));
    allowNavigation();
    refresh(['account', 'ledger', 'purchase', 'problem']);
    onDone();
    onClose();
  };
  const verifyRefund = async () => {
    const pending = submission.current;
    if (!pending) return;
    try {
      const state = await getFundTransactionRefundState(record.id);
      const found = state.refunds.find(
        (item) => String(item.requestId ?? '') === pending.requestId,
      );
      if (found) {
        setUncertain(false);
        finish(found.ledgerNumber ?? '—');
      } else {
        setUncertain(false);
        message.info(f('verifyResultNotFound'));
      }
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    }
  };
  const submit = async () => {
    if (inFlight.current || submitting || uncertain) return;
    let values: {
      accountId?: string;
      amount: string;
      occurredAt: Dayjs;
      reason: string;
      remark?: string;
    };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedAmount = parseAmountResult(values.amount, { positive: true });
    if (parsedAmount.value === undefined) {
      setError(f(amountErrorKey(parsedAmount.reason, 'amountPositiveInvalid')));
      return;
    }
    const amount = parsedAmount.value;
    const amountCents = toCents(amount) ?? 0n;
    if (amountCents > remainingCents) {
      setError(f('refundExceedsAmount', { amount: cny(remainingAmount) }));
      return;
    }
    if (!uploadsReady(files)) {
      setError(f('refundVoucherRequired'));
      return;
    }
    const body = {
      originalTransactionId: record.id,
      accountId: values.accountId || undefined,
      amount,
      occurredAt: values.occurredAt.toISOString(),
      reason: values.reason.trim(),
      remark: values.remark?.trim() || null,
      attachmentIds: uploadedIds(files),
    };
    const next = nextSubmissionSafely(submission.current, body);
    if (!next) {
      setError(f('secureRandomUnavailable'));
      return;
    }
    submission.current = next;
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      const result = await refundFundTransaction({
        ...body,
        requestId: next.requestId,
      });
      finish(result.ledgerNumber ?? '—');
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
      if (isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  return (
    <Modal
      open
      width="min(860px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(800px, calc(100dvh - 150px))',
          overflowY: 'auto',
        },
      }}
      title={f('refundTitle')}
      onCancel={close}
      onOk={() => void submit()}
      okText={f('confirmRefund')}
      cancelText={f('cancel')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="info"
          title={f('refundHint')}
          description={f('refundRemainingHint', {
            amount: cny(remainingAmount),
          })}
        />
        {refundState && (
          <div className="grid gap-2">
            <div className="grid gap-2 sm:grid-cols-3">
              <div>
                <div className={styles.muted}>{f('originalAmount')}</div>
                <strong>{cny(refundState.originalAmount)}</strong>
              </div>
              <div>
                <div className={styles.muted}>{f('refundedAmount')}</div>
                <strong>{cny(refundState.refundedAmount)}</strong>
              </div>
              <div>
                <div className={styles.muted}>{f('remainingAmount')}</div>
                <strong>{cny(refundState.remainingAmount)}</strong>
              </div>
            </div>
            {refundState.refunds.length > 0 && (
              <div>
                <div className={styles.muted}>{f('refundRecords')}</div>
                {refundState.refunds.map((item) => (
                  <div key={String(item.id)}>
                    {item.ledgerNumber ?? '—'} · {cny(absAmount(item.amount))} ·{' '}
                    {item.occurredAt ? dateText(item.occurredAt) : '—'}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('submissionUncertain')}
            action={
              <Button onClick={() => void verifyRefund()}>
                {f('verifyOriginalResult')}
              </Button>
            }
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <Form
          form={form}
          layout="vertical"
          className={styles.fields}
          disabled={submitting || uncertain}
          initialValues={{
            accountId: undefined,
            amount: '',
            occurredAt: dayjs(),
            reason: '',
          }}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={f('refundAmount')}
            name="amount"
            rules={[
              { required: true, message: f('required') },
              {
                validator: (_, value?: string) => {
                  const parsed = parseAmountResult(value ?? '', {
                    positive: true,
                  });
                  if (parsed.value === undefined) {
                    return Promise.reject(
                      new Error(
                        f(
                          amountErrorKey(
                            parsed.reason,
                            'amountPositiveInvalid',
                          ),
                        ),
                      ),
                    );
                  }
                  if ((toCents(parsed.value) ?? 0n) > remainingCents) {
                    return Promise.reject(
                      new Error(
                        f('refundExceedsAmount', {
                          amount: cny(remainingAmount),
                        }),
                      ),
                    );
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input inputMode="decimal" prefix="¥" />
          </Form.Item>
          <Form.Item
            label={f('occurredAt')}
            name="occurredAt"
            rules={[
              { required: true, message: f('required') },
              {
                validator: (_, value?: Dayjs) => {
                  if (!value) return Promise.resolve();
                  if (value.isAfter(dayjs())) {
                    return Promise.reject(new Error(f('occurredAtFuture')));
                  }
                  if (
                    record.occurredAt &&
                    value.isBefore(dayjs(record.occurredAt))
                  ) {
                    return Promise.reject(
                      new Error(f('refundTimeBeforeOriginal')),
                    );
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <DatePicker showTime className="w-full" />
          </Form.Item>
          <Form.Item
            label={f('refundAccount')}
            name="accountId"
            extra={f('refundAccountHint', {
              account: record.accountTitle ?? '—',
            })}
          >
            <Select
              allowClear
              loading={options.isPending}
              placeholder={f('defaultOriginalAccount')}
              options={(options.data ?? []).map((account) => ({
                value: account.id,
                label: account.title,
              }))}
            />
          </Form.Item>
          <Form.Item
            label={f('reason')}
            name="reason"
            rules={[
              { required: true, message: f('required') },
              { max: 1024, message: f('tooLong') },
            ]}
          >
            <Input maxLength={1024} />
          </Form.Item>
          <Form.Item
            className="col-span-2"
            label={f('remark')}
            name="remark"
            rules={[{ max: 1024, message: f('tooLong') }]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
          <Form.Item className="col-span-2" label={f('voucher')} required>
            <VoucherUpload
              files={files}
              disabled={submitting || uncertain}
              onChange={(nextFiles) => {
                setFiles(nextFiles);
                setDirty(true);
              }}
            />
            <span className={styles.muted}>{f('voucherHint')}</span>
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
