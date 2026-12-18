import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Segmented,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { dateText, errorMessage } from '@/pages/sales-manager/shared/ui';
import { listCompanyAccountOptions } from '@/services/finance/companyAccount';
import {
  correctFundTransaction,
  getFundTransactionRefundState,
  listFundTransactions,
  refundFundTransaction,
  reverseFundTransaction,
} from '@/services/finance/fundTransaction';
import { linkFundTransactionAttachments } from '@/services/finance/fundTransactionAttachment';
import { useDirtyClose } from '../dirtyClose';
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
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '../VoucherUpload';

function useAccountOptions(purpose: 'RECEIPT' | 'PAYMENT', enabled: boolean) {
  return useQuery({
    queryKey: ['company-account-options', purpose],
    queryFn: () => listCompanyAccountOptions(purpose),
    enabled,
    retry: false,
  });
}

async function findSubmittedBySourceNumber(
  sourceNumber: string | null | undefined,
  requestId: string,
) {
  if (!sourceNumber) return undefined;
  const records: Finance.FundTransaction[] = [];
  for (let pageNum = 1; ; pageNum += 1) {
    const page = await listFundTransactions({
      sourceNumber,
      pageNum,
      pageSize: 100,
    });
    records.push(...page.records);
    if (page.records.length === 0 || pageNum * 100 >= page.total) break;
  }
  return {
    hit: records.find((item) => String(item.requestId ?? '') === requestId),
    records,
  };
}

export function ReverseModal({
  record,
  onClose,
  onDone,
}: {
  record: Finance.FundTransaction;
  onClose: () => void;
  onDone: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refresh = useFinanceRefresh();
  const [form] = Form.useForm<{ reason: string; remark?: string }>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const submission = useRef<IdempotentSubmission | undefined>(undefined);
  const inFlight = useRef(false);
  const { close, allowNavigation } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  const finish = (ledger: string) => {
    message.success(f('reverseSuccess', { ledger }));
    allowNavigation();
    refresh(['account', 'ledger', 'purchase', 'problem']);
    onDone();
    onClose();
  };
  const verifyReverse = async () => {
    const pending = submission.current;
    if (!pending) return;
    try {
      const found = await findSubmittedBySourceNumber(
        record.sourceNumber,
        pending.requestId,
      );
      if (found?.hit) {
        setUncertain(false);
        finish(found.hit.ledgerNumber ?? '—');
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
    let values: { reason: string; remark?: string };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const body = {
      originalTransactionId: record.id,
      reason: values.reason.trim(),
      remark: values.remark?.trim() || null,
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
      const result = await reverseFundTransaction({
        ...body,
        requestId: next.requestId,
      });
      finish(result.reversal.ledgerNumber ?? '—');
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
      width={600}
      title={f('reverseTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            loading={submitting}
            disabled={uncertain}
            onClick={() => void submit()}
          >
            {f('confirmReverse')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="warning"
          title={f('correctionNoBankFlowHint')}
          description={f('reverseHint', {
            amount: cny(record.amount),
            ledger: record.ledgerNumber ?? '—',
          })}
        />
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('submissionUncertain')}
            action={
              <Button onClick={() => void verifyReverse()}>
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
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            className="col-span-2"
            label={f('reason')}
            name="reason"
            rules={[
              { required: true, message: f('required') },
              { max: 1024, message: f('tooLong') },
            ]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
          <Form.Item
            className="col-span-2"
            label={f('remark')}
            name="remark"
            rules={[{ max: 1024, message: f('tooLong') }]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}

export function CorrectModal({
  record,
  onClose,
  onDone,
}: {
  record: Finance.FundTransaction;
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
    evidence: string;
  }>();
  const [mode, setMode] = useState<'account' | 'general'>('account');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const submission = useRef<IdempotentSubmission | undefined>(undefined);
  const inFlight = useRef(false);
  const purpose =
    record.amount != null && record.amount > 0 ? 'RECEIPT' : 'PAYMENT';
  const options = useAccountOptions(purpose, true);
  const { close, allowNavigation } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  const accountOptions = (options.data ?? []).filter(
    (account) =>
      mode === 'general' || String(account.id) !== String(record.accountId),
  );
  const finish = (reversal: string, replacement?: string | null) => {
    message.success(
      f('correctSuccess', {
        reversal,
        replacement: replacement ?? '—',
      }),
    );
    allowNavigation();
    refresh(['account', 'ledger', 'purchase', 'problem']);
    onDone();
    onClose();
  };
  const verifyCorrection = async () => {
    const pending = submission.current;
    if (!pending) return;
    try {
      const found = await findSubmittedBySourceNumber(
        record.sourceNumber,
        pending.requestId,
      );
      if (found?.hit) {
        const replacement = found.records.find(
          (item) =>
            item.transactionType === 'REPLACEMENT' &&
            String(item.sourceId ?? '') === String(found.hit?.sourceId ?? '') &&
            String(item.originalTransactionId ?? '') === String(record.id),
        );
        setUncertain(false);
        finish(found.hit.ledgerNumber ?? '—', replacement?.ledgerNumber);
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
      evidence: string;
    };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedAmount =
      mode === 'account'
        ? parseAmountResult(String(absAmount(record.amount) ?? ''), {
            positive: true,
          })
        : parseAmountResult(values.amount, { positive: true });
    if (parsedAmount.value === undefined) {
      setError(f(amountErrorKey(parsedAmount.reason, 'amountPositiveInvalid')));
      return;
    }
    const amount = parsedAmount.value;
    if (String(values.accountId) === String(record.accountId)) {
      const sameAmount =
        (toCents(amount) ?? 0n) === (toCents(absAmount(record.amount)) ?? 0n);
      const sameTime =
        values.occurredAt.valueOf() ===
        (record.occurredAt ? dayjs(record.occurredAt).valueOf() : 0);
      if (mode === 'account' || (sameAmount && sameTime)) {
        setError(f('correctNoChange'));
        return;
      }
    }
    if (files.length > 0 && !uploadsReady(files)) {
      setError(f('uploadInProgressOrFailed'));
      return;
    }
    const body = {
      originalTransactionId: record.id,
      accountId: values.accountId as string,
      amount,
      occurredAt: values.occurredAt.toISOString(),
      reason: values.reason.trim(),
      remark: values.evidence.trim(),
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
      const result = await correctFundTransaction({
        ...body,
        requestId: next.requestId,
      });
      const attachmentIds = uploadedIds(files);
      if (attachmentIds.length > 0) {
        try {
          await Promise.all(
            [result.reversal.id, result.replacement?.id]
              .filter(Boolean)
              .map((id) =>
                linkFundTransactionAttachments({
                  id: id as Finance.Id,
                  attachmentIds,
                }),
              ),
          );
        } catch {
          message.warning(f('correctVoucherLinkFailed'));
        }
      }
      finish(
        result.reversal.ledgerNumber ?? '—',
        result.replacement?.ledgerNumber,
      );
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
      width={620}
      title={f('correctTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            loading={submitting}
            disabled={uncertain}
            onClick={() => void submit()}
          >
            {f('confirmCorrect')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="warning" title={f('correctionNoBankFlowHint')} />
        <Segmented
          value={mode}
          onChange={(value) => {
            setMode(value as 'account' | 'general');
            form.setFieldsValue({
              accountId: undefined,
              amount: String(absAmount(record.amount) ?? ''),
              occurredAt: record.occurredAt
                ? dayjs(record.occurredAt)
                : dayjs(),
            });
            setDirty(true);
          }}
          options={[
            { value: 'account', label: f('correctModeAccount') },
            { value: 'general', label: f('correctModeGeneral') },
          ]}
        />
        <Alert
          showIcon
          type="info"
          title={f(
            mode === 'account'
              ? 'correctModeAccountHint'
              : 'correctModeGeneralHint',
          )}
        />
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, md: 2 }}
          items={[
            {
              key: 'ledger',
              label: f('ledgerNumber'),
              children: record.ledgerNumber ?? '—',
            },
            {
              key: 'account',
              label: f('companyAccount'),
              children: record.accountTitle ?? '—',
            },
            {
              key: 'amount',
              label: f('amount'),
              children: cny(record.amount),
            },
            {
              key: 'occurredAt',
              label: f('occurredAt'),
              children: record.occurredAt ? dateText(record.occurredAt) : '—',
            },
          ]}
        />
        {options.isError && (
          <Alert
            showIcon
            type="error"
            title={errorMessage(options.error, f('actionFailed'))}
            action={
              <Button size="small" onClick={() => options.refetch()}>
                {f('refresh')}
              </Button>
            }
          />
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('submissionUncertain')}
            action={
              <Button onClick={() => void verifyCorrection()}>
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
            amount: String(absAmount(record.amount) ?? ''),
            occurredAt: record.occurredAt ? dayjs(record.occurredAt) : dayjs(),
            reason: '',
            evidence: '',
          }}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={f('correctTargetAccount')}
            name="accountId"
            rules={[{ required: true, message: f('required') }]}
          >
            <Select
              loading={options.isPending}
              options={accountOptions.map((account) => ({
                value: String(account.id),
                label: account.title,
              }))}
            />
          </Form.Item>
          {mode === 'general' ? (
            <Form.Item
              label={f('correctAmount')}
              name="amount"
              rules={[
                { required: true, message: f('required') },
                {
                  validator: (_, value?: string) => {
                    const parsed = parseAmountResult(value ?? '', {
                      positive: true,
                    });
                    return parsed.value === undefined
                      ? Promise.reject(
                          new Error(
                            f(
                              amountErrorKey(
                                parsed.reason,
                                'amountPositiveInvalid',
                              ),
                            ),
                          ),
                        )
                      : Promise.resolve();
                  },
                },
              ]}
            >
              <Input inputMode="decimal" prefix="¥" />
            </Form.Item>
          ) : (
            <Form.Item label={f('correctAmount')}>
              <Input value={cny(record.amount)} readOnly />
            </Form.Item>
          )}
          <Form.Item
            label={f('correctTime')}
            name="occurredAt"
            rules={[
              { required: true, message: f('required') },
              {
                validator: (_, value?: Dayjs) =>
                  value?.isAfter(dayjs())
                    ? Promise.reject(new Error(f('occurredAtFuture')))
                    : Promise.resolve(),
              },
            ]}
          >
            <DatePicker showTime className="w-full" />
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
            label={f('correctEvidence')}
            name="evidence"
            rules={[
              { required: true, message: f('required') },
              { max: 1024, message: f('tooLong') },
            ]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
          <Form.Item className="col-span-2" label={f('correctEvidenceUpload')}>
            <VoucherUpload
              files={files}
              disabled={submitting || uncertain}
              onChange={(nextFiles) => {
                setFiles(nextFiles);
                setDirty(true);
              }}
            />
            <span className={styles.muted}>{f('correctEvidenceHint')}</span>
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}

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
  const options = useAccountOptions(purpose, true);
  const remainingCents = toCents(remainingAmount) ?? 0n;
  const { close, allowNavigation } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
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
      width={680}
      title={f('refundTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            loading={submitting}
            disabled={uncertain}
            onClick={() => void submit()}
          >
            {f('confirmRefund')}
          </Button>
        </div>
      }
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

export function AppendVoucherModal({
  record,
  onClose,
  onDone,
}: {
  record: Finance.FundTransaction;
  onClose: () => void;
  onDone: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refresh = useFinanceRefresh();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const { close } = useDirtyClose(dirty, submitting, onClose);
  const existing = recordsAttachments(record);
  const submit = async () => {
    if (inFlight.current || submitting) return;
    if (!uploadsReady(files)) {
      setError(f('voucherRequired'));
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      await linkFundTransactionAttachments({
        id: record.id,
        attachmentIds: uploadedIds(files),
      });
      message.success(f('voucherAppended'));
      refresh(['voucher']);
      onDone();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  return (
    <Modal
      open
      width={560}
      title={f('appendVoucherTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            loading={submitting}
            onClick={() => void submit()}
          >
            {f('save')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="info"
          title={f('appendVoucherHint', {
            ledger: record.ledgerNumber ?? '—',
          })}
        />
        {existing.length > 0 && (
          <div>
            <div className={styles.muted}>{f('existingVouchers')}</div>
            {existing.map((file) => (
              <div key={String(file.id)}>{file.originalName}</div>
            ))}
          </div>
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <VoucherUpload
          files={files}
          disabled={submitting}
          onChange={(nextFiles) => {
            setFiles(nextFiles);
            setDirty(true);
          }}
        />
        <span className={styles.muted}>{f('voucherHint')}</span>
      </div>
    </Modal>
  );
}

function recordsAttachments(record: Finance.FundTransaction) {
  return toUploadFiles(record.attachments).map((file) => ({
    id: file.uid,
    originalName: file.name,
  }));
}
