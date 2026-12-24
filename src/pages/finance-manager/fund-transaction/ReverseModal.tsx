import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { reverseFundTransaction } from '@/services/finance/fundTransaction';
import { errorMessage } from '@/utils/error';
import { useFinanceRefresh } from '../refresh';
import {
  cny,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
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
  const t = useI18n();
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
    message.success(
      t('finance.reverseSuccess', '记账冲正已入账，流水 {ledger}。', {
        ledger,
      }),
    );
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
        message.info(
          t(
            'finance.verifyResultNotFound',
            '未核对到原提交结果，表单已解锁；修改内容将作为新业务提交，原内容重试仍沿用原请求标识。',
          ),
        );
      }
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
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
      setError(
        t(
          'finance.secureRandomUnavailable',
          '当前环境缺少安全随机数能力，无法生成提交标识；请使用 HTTPS 或支持安全随机数的浏览器后重试。',
        ),
      );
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
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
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
      title={t('finance.reverseTitle', '记账冲正')}
      onCancel={close}
      onOk={() => void submit()}
      okText={t('finance.confirmReverse', '确认冲正')}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="warning"
          title={t(
            'finance.correctionNoBankFlowHint',
            '记账更正不代表新增银行收付，原流水及其更正链会完整保留。',
          )}
          description={t(
            'finance.reverseHint',
            '将为流水 {ledger} 追加等额反向流水（{amount}），原记录保留。',
            {
              amount: cny(record.amount),
              ledger: record.ledgerNumber ?? '—',
            },
          )}
        />
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.submissionUncertain',
              '提交结果不确定，表单已锁定；请先核对原结果，或按原内容重试并沿用原请求标识，避免重复处理。',
            )}
            action={
              <Button onClick={() => void verifyReverse()}>
                {t('finance.verifyOriginalResult', '核对原结果')}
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
            label={t('finance.reason', '原因')}
            name="reason"
            rules={[
              {
                required: true,
                message: t('finance.required', '此项为必填项'),
              },
              {
                max: 1024,
                message: t('finance.tooLong', '文本超出允许长度'),
              },
            ]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
          <Form.Item
            className="col-span-2"
            label={t('finance.remark', '备注')}
            name="remark"
            rules={[
              {
                max: 1024,
                message: t('finance.tooLong', '文本超出允许长度'),
              },
            ]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
