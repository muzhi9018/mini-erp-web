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
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { correctFundTransaction } from '@/services/finance/fundTransaction';
import { linkFundTransactionAttachments } from '@/services/finance/fundTransactionAttachment';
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
import { findSubmittedBySourceNumber } from './fundActionHelpers';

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
  const options = useCompanyAccountOptions(purpose, { enabled: true });
  const { close, allowNavigation } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  useRestoreFocus();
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
      width="min(620px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(760px, calc(100dvh - 150px))',
          overflowY: 'auto',
        },
      }}
      title={f('correctTitle')}
      onCancel={close}
      onOk={() => void submit()}
      okText={f('confirmCorrect')}
      cancelText={f('cancel')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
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
