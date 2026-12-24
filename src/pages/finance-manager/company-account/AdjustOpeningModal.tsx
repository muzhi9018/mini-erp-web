import { Alert, App, Button, Form, Input, Modal, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { adjustCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { listFundTransactions } from '@/services/finance/fundTransaction';
import { errorMessage } from '@/utils/error';
import {
  amountErrorKey,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
  parseAmountResult,
  useFinanceText,
} from '../shared';
import VoucherUpload, { uploadedIds, uploadsReady } from '../VoucherUpload';

export function AdjustOpeningModal({
  account,
  canVerify,
  onClose,
  onSaved,
}: {
  account: Finance.CompanyAccount;
  canVerify: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [form] = Form.useForm<{
    amount: string;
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
  const accountRef = useRef(account);
  accountRef.current = account;
  useRestoreFocus();
  const { allowNavigation, close } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  const submit = async () => {
    if (inFlight.current || submitting || uncertain) return;
    let values: { amount: string; reason: string; remark?: string };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedAmount = parseAmountResult(values.amount, {
      allowNegative: true,
      allowZero: false,
    });
    if (parsedAmount.value === undefined) {
      setError(
        f(
          parsedAmount.reason === 'format'
            ? 'adjustAmountInvalid'
            : amountErrorKey(parsedAmount.reason, 'adjustAmountInvalid'),
        ),
      );
      return;
    }
    const amount = parsedAmount.value;
    if (files.length > 0 && !uploadsReady(files)) {
      setError(f('uploadInProgressOrFailed'));
      return;
    }
    const attachmentIds = uploadedIds(files);
    const body = {
      accountId: account.id,
      amount,
      reason: values.reason.trim(),
      remark: values.remark?.trim() || null,
      attachmentIds,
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
      const tx = await adjustCompanyAccountOpening({
        ...body,
        requestId: next.requestId,
      });
      message.success(f('openingAdjusted', { ledger: tx.ledgerNumber ?? '—' }));
      allowNavigation();
      onSaved();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
      if (isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  const verifyAdjustment = async () => {
    const pending = submission.current;
    if (!pending || !canVerify) {
      setError(f('verifyRequiresLedgerPermission'));
      return;
    }
    try {
      for (let pageNum = 1; ; pageNum += 1) {
        const page = await listFundTransactions({
          accountId: accountRef.current.id,
          transactionType: 'OPENING_ADJUSTMENT',
          pageNum,
          pageSize: 100,
        });
        const found = page.records.find(
          (item) => String(item.requestId ?? '') === pending.requestId,
        );
        if (found) {
          message.success(
            f('openingAdjusted', {
              ledger: found.ledgerNumber ?? '—',
            }),
          );
          setUncertain(false);
          allowNavigation();
          onSaved();
          onClose();
          return;
        }
        if (page.records.length === 0 || pageNum * 100 >= page.total) break;
      }
      setUncertain(false);
      message.info(f('verifyResultNotFound'));
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    }
  };
  return (
    <Modal
      open
      width={600}
      title={f('openingAdjustTitle')}
      onCancel={close}
      onOk={() => void submit()}
      okText={f('save')}
      cancelText={f('cancel')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
      styles={{
        body: { maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' },
      }}
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {f('openingAdjustHint')}
        </div>
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('submissionUncertain')}
            action={
              <Button onClick={() => void verifyAdjustment()}>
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
            label={f('adjustAmount')}
            name="amount"
            rules={[{ required: true, message: f('required') }]}
          >
            <Input inputMode="decimal" prefix="¥" />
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
          <Form.Item className="col-span-2" label={f('voucher')}>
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
