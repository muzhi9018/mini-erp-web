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
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import {
  getFundTransactionRefundState,
  refundFundTransaction,
} from '@/services/finance/fundTransaction';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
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
  const t = useI18n();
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
    message.success(
      t('finance.refundSuccess', '真实退款已入账，流水 {ledger}。', { ledger }),
    );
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
      setError(
        t(
          `finance.${amountErrorKey(parsedAmount.reason, 'amountPositiveInvalid')}`,
          (financeZh as Record<string, string>)[
            amountErrorKey(parsedAmount.reason, 'amountPositiveInvalid')
          ],
        ),
      );
      return;
    }
    const amount = parsedAmount.value;
    const amountCents = toCents(amount) ?? 0n;
    if (amountCents > remainingCents) {
      setError(
        t(
          'finance.refundExceedsAmount',
          '本次退款金额不能超过剩余可退金额 {amount}。',
          { amount: cny(remainingAmount) },
        ),
      );
      return;
    }
    if (!uploadsReady(files)) {
      setError(
        t(
          'finance.refundVoucherRequired',
          '真实退款至少需要一份已上传成功的凭证。',
        ),
      );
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
      const result = await refundFundTransaction({
        ...body,
        requestId: next.requestId,
      });
      finish(result.ledgerNumber ?? '—');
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
      width="min(860px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(800px, calc(100dvh - 150px))',
          overflowY: 'auto',
        },
      }}
      title={t('finance.refundTitle', '实际 CNY 退款 / 退回')}
      onCancel={close}
      onOk={() => void submit()}
      okText={t('finance.confirmRefund', '确认真实退款')}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="info"
          title={t(
            'finance.refundHint',
            '真实发生的 CNY 资金反向变动；客户 TWD 退款不在这里登记，记账账户更正也不计入真实退回。',
          )}
          description={t(
            'finance.refundRemainingHint',
            '本次可退上限 {amount}（正数，最多两位小数），支持分次退款。',
            {
              amount: cny(remainingAmount),
            },
          )}
        />
        {refundState && (
          <div className="grid gap-2">
            <div className="grid gap-2 sm:grid-cols-3">
              <div>
                <div className={styles.muted}>
                  {t('finance.originalAmount', '原实际收付（CNY）')}
                </div>
                <strong>{cny(refundState.originalAmount)}</strong>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('finance.refundedAmount', '累计真实已退（CNY）')}
                </div>
                <strong>{cny(refundState.refundedAmount)}</strong>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('finance.remainingAmount', '剩余可退金额（CNY）')}
                </div>
                <strong>{cny(refundState.remainingAmount)}</strong>
              </div>
            </div>
            {refundState.refunds.length > 0 && (
              <div>
                <div className={styles.muted}>
                  {t('finance.refundRecords', '真实退款记录')}
                </div>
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
            title={t(
              'finance.submissionUncertain',
              '提交结果不确定，表单已锁定；请先核对原结果，或按原内容重试并沿用原请求标识，避免重复处理。',
            )}
            action={
              <Button onClick={() => void verifyRefund()}>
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
          initialValues={{
            accountId: undefined,
            amount: '',
            occurredAt: dayjs(),
            reason: '',
          }}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={t('finance.refundAmount', '本次退款金额（CNY）')}
            name="amount"
            rules={[
              {
                required: true,
                message: t('finance.required', '此项为必填项'),
              },
              {
                validator: (_, value?: string) => {
                  const parsed = parseAmountResult(value ?? '', {
                    positive: true,
                  });
                  if (parsed.value === undefined) {
                    return Promise.reject(
                      new Error(
                        t(
                          `finance.${amountErrorKey(
                            parsed.reason,
                            'amountPositiveInvalid',
                          )}`,
                          (financeZh as Record<string, string>)[
                            amountErrorKey(
                              parsed.reason,
                              'amountPositiveInvalid',
                            )
                          ],
                        ),
                      ),
                    );
                  }
                  if ((toCents(parsed.value) ?? 0n) > remainingCents) {
                    return Promise.reject(
                      new Error(
                        t(
                          'finance.refundExceedsAmount',
                          '本次退款金额不能超过剩余可退金额 {amount}。',
                          {
                            amount: cny(remainingAmount),
                          },
                        ),
                      ),
                    );
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input inputMode="decimal" prefix={currencySymbol('CNY')} />
          </Form.Item>
          <Form.Item
            label={t('finance.occurredAt', '实际发生时间')}
            name="occurredAt"
            rules={[
              {
                required: true,
                message: t('finance.required', '此项为必填项'),
              },
              {
                validator: (_, value?: Dayjs) => {
                  if (!value) return Promise.resolve();
                  if (value.isAfter(dayjs())) {
                    return Promise.reject(
                      new Error(
                        t(
                          'finance.occurredAtFuture',
                          '实际发生时间不能晚于当前时间。',
                        ),
                      ),
                    );
                  }
                  if (
                    record.occurredAt &&
                    value.isBefore(dayjs(record.occurredAt))
                  ) {
                    return Promise.reject(
                      new Error(
                        t(
                          'finance.refundTimeBeforeOriginal',
                          '退款时间不能早于原交易发生时间。',
                        ),
                      ),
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
            label={t('finance.refundAccount', '退款公司账户')}
            name="accountId"
            extra={t(
              'finance.refundAccountHint',
              '不选则默认沿用原流水账户（{account}），只能选择启用、已启账且用途兼容的公司账户。',
              {
                account: record.accountTitle ?? '—',
              },
            )}
          >
            <Select
              allowClear
              loading={options.isPending}
              placeholder={t(
                'finance.defaultOriginalAccount',
                '默认沿用原流水账户',
              )}
              options={(options.data ?? []).map((account) => ({
                value: account.id,
                label: account.title,
              }))}
            />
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
            required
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
