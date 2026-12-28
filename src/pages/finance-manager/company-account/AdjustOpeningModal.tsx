import { Alert, App, Button, Form, Input, Modal, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import { adjustCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { listFundTransactions } from '@/services/finance/fundTransaction';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
import {
  amountErrorKey,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
  parseAmountResult,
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
  const t = useI18n();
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
        t(
          `finance.${
            parsedAmount.reason === 'format'
              ? 'adjustAmountInvalid'
              : amountErrorKey(parsedAmount.reason, 'adjustAmountInvalid')
          }`,
          (financeZh as Record<string, string>)[
            parsedAmount.reason === 'format'
              ? 'adjustAmountInvalid'
              : amountErrorKey(parsedAmount.reason, 'adjustAmountInvalid')
          ],
        ),
      );
      return;
    }
    const amount = parsedAmount.value;
    if (files.length > 0 && !uploadsReady(files)) {
      setError(
        t(
          'finance.uploadInProgressOrFailed',
          '存在未上传成功或上传中的凭证，请处理后再提交。',
        ),
      );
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
      const tx = await adjustCompanyAccountOpening({
        ...body,
        requestId: next.requestId,
      });
      message.success(
        t('finance.openingAdjusted', '期初调整已入账，流水 {ledger}。', {
          ledger: tx.ledgerNumber ?? '—',
        }),
      );
      allowNavigation();
      onSaved();
      onClose();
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
  const verifyAdjustment = async () => {
    const pending = submission.current;
    if (!pending || !canVerify) {
      setError(
        t(
          'finance.verifyRequiresLedgerPermission',
          '当前授权无法按流水核对原结果，请关闭后刷新相关列表人工核实。',
        ),
      );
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
            t('finance.openingAdjusted', '期初调整已入账，流水 {ledger}。', {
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
      message.info(
        t(
          'finance.verifyResultNotFound',
          '未核对到原提交结果，表单已解锁；修改内容将作为新业务提交，原内容重试仍沿用原请求标识。',
        ),
      );
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
    }
  };
  return (
    <Modal
      open
      width={600}
      title={t('finance.openingAdjustTitle', '期初调整')}
      onCancel={close}
      onOk={() => void submit()}
      okText={t('finance.save', '保存')}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
      styles={{
        body: { maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' },
      }}
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'finance.openingAdjustHint',
            '期初调整生成独立留痕流水，发生时间固定为原启账截止时点，不计经营收入。',
          )}
        </div>
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.submissionUncertain',
              '提交结果不确定，表单已锁定；请先核对原结果，或按原内容重试并沿用原请求标识，避免重复处理。',
            )}
            action={
              <Button onClick={() => void verifyAdjustment()}>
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
            label={t(
              'finance.adjustAmount',
              '调整金额（正数增加、负数减少）（CNY）',
            )}
            name="amount"
            rules={[
              {
                required: true,
                message: t('finance.required', '此项为必填项'),
              },
            ]}
          >
            <Input inputMode="decimal" prefix={currencySymbol('CNY')} />
          </Form.Item>
          <Form.Item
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
            <Input maxLength={1024} />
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
          <Form.Item
            className="col-span-2"
            label={t('finance.voucher', '凭证')}
          >
            <VoucherUpload
              files={files}
              disabled={submitting || uncertain}
              onChange={(nextFiles) => {
                setFiles(nextFiles);
                setDirty(true);
              }}
            />
            <span className={styles.muted}>
              {t(
                'finance.voucherHint',
                '上传成功后才可提交；失败附件不会作为有效凭证。',
              )}
            </span>
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
