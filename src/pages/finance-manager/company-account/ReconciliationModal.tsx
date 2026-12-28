import { useQuery } from '@tanstack/react-query';
import { Alert, App, Button, DatePicker, Form, Input, Modal } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import {
  listAllCompanyAccountReconciliations,
  previewCompanyAccountReconciliation,
  saveCompanyAccountReconciliation,
} from '@/services/finance/companyAccountReconciliation';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
import {
  amountErrorKey,
  cny,
  isUncertainError,
  parseAmount,
  parseAmountResult,
  toCents,
} from '../shared';

export function ReconciliationModal({
  accountId,
  canSave,
  onClose,
  onSaved,
}: {
  accountId: Finance.Id;
  canSave: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [form] = Form.useForm<{
    checkedAt: Dayjs;
    bankBalance: string;
    remark: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const [previewParams, setPreviewParams] = useState<{
    checkedAt: string;
    bankBalance?: number;
  }>();
  const submitted = useRef<
    | {
        checkedAt: string;
        bankBalance: number;
        remark: string;
      }
    | undefined
  >(undefined);
  const inFlight = useRef(false);
  const checkedAt = Form.useWatch('checkedAt', form);
  const bankText = Form.useWatch('bankBalance', form);
  const currentCheckedAt = checkedAt?.toISOString();
  const parsedBank = bankText?.trim()
    ? parseAmount(bankText, { allowZero: true })
    : undefined;
  const previewAligned =
    Boolean(previewParams) &&
    previewParams?.checkedAt === currentCheckedAt &&
    previewParams?.bankBalance === parsedBank;
  useRestoreFocus();
  const { allowNavigation, close } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!checkedAt) {
        setPreviewParams(undefined);
        return;
      }
      const bankBalance =
        bankText?.trim() &&
        parseAmount(bankText, { allowZero: true }) !== undefined
          ? parseAmount(bankText, { allowZero: true })
          : undefined;
      setPreviewParams({ checkedAt: checkedAt.toISOString(), bankBalance });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [checkedAt, bankText]);
  const preview = useQuery({
    queryKey: ['reconciliation-preview', accountId, previewParams],
    queryFn: () => {
      if (!previewParams) throw new Error('Missing preview parameters');
      return previewCompanyAccountReconciliation({
        accountId,
        checkedAt: previewParams.checkedAt,
        bankBalance: previewParams.bankBalance,
      });
    },
    enabled: Boolean(previewParams),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const submit = async () => {
    if (!canSave || inFlight.current || submitting || uncertain) return;
    let values: { checkedAt: Dayjs; bankBalance: string; remark: string };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedBank = parseAmountResult(values.bankBalance, {
      allowZero: true,
    });
    if (parsedBank.value === undefined) {
      setError(
        t(
          `finance.${amountErrorKey(parsedBank.reason, 'amountNonNegative')}`,
          (financeZh as Record<string, string>)[
            amountErrorKey(parsedBank.reason, 'amountNonNegative')
          ],
        ),
      );
      return;
    }
    const bankBalance = parsedBank.value;
    if (!preview.data || preview.isError || !previewAligned) {
      setError(
        t(
          'finance.reconciliationPreviewRequired',
          '请先获取同期账面余额预览。',
        ),
      );
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    const body = {
      accountId,
      checkedAt: values.checkedAt.toISOString(),
      bankBalance,
      remark: values.remark.trim(),
    };
    submitted.current = body;
    try {
      await saveCompanyAccountReconciliation(body);
      message.success(
        t(
          'finance.reconciliationSaved',
          '余额核对记录已保存，账面余额未被覆盖。',
        ),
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
  const verifyReconciliation = async () => {
    const pending = submitted.current;
    if (!pending) return;
    try {
      const records = await listAllCompanyAccountReconciliations(accountId);
      const found = records.some(
        (item) =>
          new Date(item.checkedAt).getTime() ===
            new Date(pending.checkedAt).getTime() &&
          toCents(item.bankBalance) === toCents(pending.bankBalance) &&
          (item.remark ?? '') === pending.remark,
      );
      if (found) {
        message.success(
          t(
            'finance.reconciliationSaved',
            '余额核对记录已保存，账面余额未被覆盖。',
          ),
        );
        setUncertain(false);
        allowNavigation();
        onSaved();
        onClose();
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
  return (
    <Modal
      open
      width={640}
      title={t('finance.reconciliationTitle', '余额核对')}
      onCancel={close}
      styles={{
        body: { maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' },
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {t('finance.cancel', '取消')}
          </Button>
          {canSave && (
            <Button
              type="primary"
              loading={submitting}
              disabled={
                uncertain ||
                !preview.data ||
                preview.isFetching ||
                !previewAligned
              }
              onClick={() => void submit()}
            >
              {t('finance.saveReconciliation', '保存核对记录')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'finance.reconciliationHint',
            '按指定时点核对已登记的实际收支，差额留痕；需更正时回到来源记录，不能一键调平余额。',
          )}
        </div>
        {!canSave && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.reconciliationReadOnly',
              '当前仅可预览核对结果，保存核对记录需要财务角色及余额核对操作权限。',
            )}
          />
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.saveResultUncertain',
              '保存结果不确定，请刷新核对记录确认是否已保存，避免重复提交。',
            )}
            action={
              <Button onClick={() => void verifyReconciliation()}>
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
            checkedAt: dayjs(),
            bankBalance: '',
            remark: '',
          }}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={t('finance.checkedAt', '核对时点')}
            name="checkedAt"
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
                            'finance.checkedAtFuture',
                            '核对时点不能晚于当前时间。',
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
            label={t('finance.bankBalance', '银行余额（CNY）')}
            name="bankBalance"
            rules={[
              {
                required: true,
                message: t('finance.required', '此项为必填项'),
              },
              {
                validator: (_, value?: string) => {
                  const parsed = parseAmountResult(value ?? '', {
                    allowZero: true,
                  });
                  return parsed.value === undefined
                    ? Promise.reject(
                        new Error(
                          t(
                            `finance.${amountErrorKey(parsed.reason, 'amountNonNegative')}`,
                            (financeZh as Record<string, string>)[
                              amountErrorKey(parsed.reason, 'amountNonNegative')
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
          <div className="col-span-2 grid gap-2 rounded border border-current/10 p-3 sm:grid-cols-3">
            <div>
              <div className={styles.muted}>
                {t('finance.periodBookBalance', '同期账面余额（CNY）')}
              </div>
              <strong>{cny(preview.data?.bookBalance)}</strong>
            </div>
            <div>
              <div className={styles.muted}>
                {t('finance.accountSequence', '已入账最大序号')}
              </div>
              <strong>{preview.data?.accountSequence ?? '—'}</strong>
            </div>
            <div>
              <div className={styles.muted}>
                {t('finance.differenceAmount', '差额（银行 − 账面）（CNY）')}
              </div>
              <strong>{cny(preview.data?.differenceAmount)}</strong>
            </div>
          </div>
          {previewParams && (
            <div className="col-span-2">
              <QueryStatus
                pending={preview.isPending}
                error={preview.error}
                retry={() => preview.refetch()}
              />
            </div>
          )}
          <Form.Item
            className="col-span-2"
            label={t('finance.reconciliationRemark', '差异原因 / 处理说明')}
            name="remark"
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
            <Input.TextArea rows={3} maxLength={1024} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
