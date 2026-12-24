import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { reverseFundTransaction } from '@/services/finance/fundTransaction';
import { errorMessage } from '@/utils/error';
import { useFinanceRefresh } from '../refresh';
import {
  cny,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
  useFinanceText,
} from '../shared';
import { findSubmittedBySourceNumber } from './fundActionHelpers';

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
  useRestoreFocus();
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
      width="min(600px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(760px, calc(100dvh - 150px))',
          overflowY: 'auto',
        },
      }}
      title={f('reverseTitle')}
      onCancel={close}
      onOk={() => void submit()}
      okText={f('confirmReverse')}
      cancelText={f('cancel')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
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
