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
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import { correctFundTransaction } from '@/services/finance/fundTransaction';
import { linkFundTransactionAttachments } from '@/services/finance/fundTransactionAttachment';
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
  const t = useI18n();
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
      t(
        'finance.correctSuccess',
        '已生成冲正 {reversal} 与重记 {replacement}；记账更正没有新增银行收付。',
        {
          reversal,
          replacement: replacement ?? '—',
        },
      ),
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
    if (String(values.accountId) === String(record.accountId)) {
      const sameAmount =
        (toCents(amount) ?? 0n) === (toCents(absAmount(record.amount)) ?? 0n);
      const sameTime =
        values.occurredAt.valueOf() ===
        (record.occurredAt ? dayjs(record.occurredAt).valueOf() : 0);
      if (mode === 'account' || (sameAmount && sameTime)) {
        setError(
          t('finance.correctNoChange', '未发现实际变化，无需提交更正。'),
        );
        return;
      }
    }
    if (files.length > 0 && !uploadsReady(files)) {
      setError(
        t(
          'finance.uploadInProgressOrFailed',
          '存在未上传成功或上传中的凭证，请处理后再提交。',
        ),
      );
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
          message.warning(
            t(
              'finance.correctVoucherLinkFailed',
              '更正已生效，但核对依据附件关联失败，请稍后在流水详情追加凭证。',
            ),
          );
        }
      }
      finish(
        result.reversal.ledgerNumber ?? '—',
        result.replacement?.ledgerNumber,
      );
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
      width="min(620px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(760px, calc(100dvh - 150px))',
          overflowY: 'auto',
        },
      }}
      title={t('finance.correctTitle', '更正记账账户')}
      onCancel={close}
      onOk={() => void submit()}
      okText={t('finance.confirmCorrect', '确认更正重记')}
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
        />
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
            {
              value: 'account',
              label: t('finance.correctModeAccount', '仅更正记账账户'),
            },
            {
              value: 'general',
              label: t(
                'finance.correctModeGeneral',
                '通用误录更正（金额、发生时间）',
              ),
            },
          ]}
        />
        <Alert
          showIcon
          type="info"
          title={
            mode === 'account'
              ? t(
                  'finance.correctModeAccountHint',
                  '银行实际收付未变、仅系统选错公司账户；金额沿用原流水，不新增银行收付。',
                )
              : t(
                  'finance.correctModeGeneralHint',
                  '用于金额或发生时间等误录更正；同时追加冲正与重记记录，不新增银行收付。',
                )
          }
        />
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, md: 2 }}
          items={[
            {
              key: 'ledger',
              label: t('finance.ledgerNumber', '流水编号'),
              children: record.ledgerNumber ?? '—',
            },
            {
              key: 'account',
              label: t('finance.companyAccount', '公司账户'),
              children: record.accountTitle ?? '—',
            },
            {
              key: 'amount',
              label: t('finance.fixedAmount', '金额（CNY）'),
              children: cny(record.amount),
            },
            {
              key: 'occurredAt',
              label: t('finance.occurredAt', '实际发生时间'),
              children: record.occurredAt ? dateText(record.occurredAt) : '—',
            },
          ]}
        />
        {options.isError && (
          <Alert
            showIcon
            type="error"
            title={errorMessage(
              options.error,
              t('finance.actionFailed', '操作失败，请重试。'),
            )}
            action={
              <Button size="small" onClick={() => options.refetch()}>
                {t('finance.refresh', '刷新')}
              </Button>
            }
          />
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
              <Button onClick={() => void verifyCorrection()}>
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
            amount: String(absAmount(record.amount) ?? ''),
            occurredAt: record.occurredAt ? dayjs(record.occurredAt) : dayjs(),
            reason: '',
            evidence: '',
          }}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={t('finance.correctTargetAccount', '更正后的目标公司账户')}
            name="accountId"
            rules={[
              {
                required: true,
                message: t('finance.required', '此项为必填项'),
              },
            ]}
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
              label={t('finance.correctAmount', '重记金额（幅值）（CNY）')}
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
                    return parsed.value === undefined
                      ? Promise.reject(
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
                        )
                      : Promise.resolve();
                  },
                },
              ]}
            >
              <Input inputMode="decimal" prefix={currencySymbol('CNY')} />
            </Form.Item>
          ) : (
            <Form.Item
              label={t('finance.correctAmount', '重记金额（幅值）（CNY）')}
            >
              <Input value={cny(record.amount)} readOnly />
            </Form.Item>
          )}
          <Form.Item
            label={t('finance.correctTime', '更正时间')}
            name="occurredAt"
            rules={[
              {
                required: true,
                message: t('finance.required', '此项为必填项'),
              },
              {
                validator: (_, value?: Dayjs) =>
                  value?.isAfter(dayjs())
                    ? Promise.reject(
                        new Error(
                          t(
                            'finance.occurredAtFuture',
                            '实际发生时间不能晚于当前时间。',
                          ),
                        ),
                      )
                    : Promise.resolve(),
              },
            ]}
          >
            <DatePicker showTime className="w-full" />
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
            label={t('finance.correctEvidence', '核对依据')}
            name="evidence"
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
            label={t(
              'finance.correctEvidenceUpload',
              '核对依据附件（非银行收付款凭证）',
            )}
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
                'finance.correctEvidenceHint',
                '说明核对依据；附件仅作更正依据，不得伪造成真实银行收付款凭证。',
              )}
            </span>
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
