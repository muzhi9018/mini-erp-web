import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Tag,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import orderZh from '@/locales/zh-CN/order';
import {
  centsText,
  type IdempotentSubmission,
  nextSubmissionSafely,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import { paymentCategoryKey } from '@/pages/sales-manager/sales-order/shared';
import { recordProviderRefund } from '@/services/finance/salesOrderPayment';
import { ORDER_PAYMENT_VOUCHER_MODEL } from '@/services/system/attachment';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { currencySymbol, money } from '@/utils/money';

export default function ProviderRefundModal({
  payment,
  onCancel,
  onSaved,
}: {
  payment: Finance.SalesOrderPayment;
  onCancel: () => void;
  onSaved: (created: Finance.SalesOrderPaymentRefund) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  useRestoreFocus();

  const remainingCents =
    toCents(
      payment.providerRemainingRefundableAmount ??
        Math.max(0, payment.amount - (payment.providerRefundedAmount ?? 0)),
    ) ?? 0n;

  const [amountRaw, setAmountRaw] = useState(() =>
    remainingCents > 0n ? centsText(remainingCents) : '',
  );
  const [refundedAt, setRefundedAt] = useState<Dayjs>(() => dayjs());
  const [reason, setReason] = useState('');
  const [remark, setRemark] = useState('');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const parsedAmount = parseAmountResult(amountRaw, { positive: true });
  const inputCents =
    parsedAmount.value != null ? toCents(parsedAmount.value) : null;

  const mutation = useMutation({
    mutationFn: (form: Finance.SalesOrderPaymentRefundForm) =>
      recordProviderRefund(form),
    onSuccess: (created) => {
      message.success(
        t(
          'finance.providerRefundSuccess',
          '已登记服务商侧原币退款核对记录（不产生公司人民币流水）',
        ),
      );
      allowNavigation();
      client.invalidateQueries({ queryKey: ['payment', payment.id] });
      client.invalidateQueries({ queryKey: ['review-payments'] });
      client.invalidateQueries({ queryKey: ['order-payments'] });
      client.invalidateQueries({ queryKey: ['order', payment.orderId] });
      client.invalidateQueries({ queryKey: ['orders'] });
      client.invalidateQueries({ queryKey: ['order-provider-refunds'] });
      onSaved(created);
    },
    onError: (cause) => {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  const handleSubmit = () => {
    setError(undefined);
    if (parsedAmount.value == null || inputCents == null || inputCents <= 0n) {
      setError(
        t(
          'finance.providerRefundAmountInvalid',
          '退款金额须大于 0，最多两位小数',
        ),
      );
      return;
    }
    if (inputCents > remainingCents) {
      setError(
        t(
          'finance.providerRefundAmountExceeds',
          '本次退款金额超过剩余可核对退款额（{max}）',
          {
            max: money(centsText(remainingCents), payment.orderCurrency),
          },
        ),
      );
      return;
    }
    if (!refundedAt?.isValid() || refundedAt.isAfter(dayjs())) {
      setError(
        t(
          'finance.providerRefundTimeFuture',
          '服务商侧退款时间不能晚于当前时间',
        ),
      );
      return;
    }
    if (payment.paidAt && refundedAt.isBefore(dayjs(payment.paidAt))) {
      setError(
        t(
          'finance.providerRefundTimeBeforePaid',
          '服务商侧退款时间不能早于原客户收款时间',
        ),
      );
      return;
    }
    if (!reason.trim()) {
      setError(
        t(
          'finance.providerRefundReasonRequired',
          '请填写服务商侧真实退款原因及核对依据',
        ),
      );
      return;
    }
    if (!uploadsReady(files)) {
      setError(
        t(
          'finance.providerRefundVoucherRequired',
          '请至少上传一份服务商侧退款凭证',
        ),
      );
      return;
    }

    const corePayload: Omit<Finance.SalesOrderPaymentRefundForm, 'requestId'> =
      {
        paymentId: payment.id,
        currency: payment.orderCurrency,
        amount: parsedAmount.value,
        refundedAt: refundedAt.toISOString(),
        reason: reason.trim(),
        remark: remark.trim() || null,
        attachmentIds: uploadedIds(files),
      };
    const sub = nextSubmissionSafely(submissionRef.current, corePayload);
    if (!sub) {
      setError(
        t(
          'finance.secureRandomUnavailable',
          '当前环境缺少安全随机数能力，无法生成提交标识；请使用 HTTPS 或支持安全随机数的浏览器后重试。',
        ),
      );
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...corePayload, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={720}
      title={t(
        'finance.providerRefundModalTitle',
        '登记服务商侧原币真实退款核对',
      )}
      onCancel={close}
      onOk={handleSubmit}
      okText={t('finance.providerRefundSubmitBtn', '确认登记核对记录')}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={mutation.isPending}
      okButtonProps={{
        disabled: mutation.isPending || remainingCents <= 0n,
      }}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={t(
            'finance.providerRefundBoundaryNotice',
            '本记录仅用于核对服务商侧原币（{currency}）客户退款，保留原已生效收款历史只读，不生成公司人民币资金流水、不增减公司余额、不按参考汇率自动折算；若公司实际退人民币，请在「资金流水」单独登记。',
            {
              currency: payment.orderCurrency,
            },
          )}
        />

        {/* 原已生效收款只读快照 */}
        <dl className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 text-xs sm:grid-cols-3">
          <div>
            <dt className={styles.muted}>
              {t('finance.orderCustomer', '订单 / 客户')}
            </dt>
            <dd className="m-0 font-medium">
              <span className="font-mono">{payment.orderNumber}</span>
              {payment.customerName ? ` · ${payment.customerName}` : ''}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('finance.category', '收款分类')}
            </dt>
            <dd className="m-0">
              {t(
                `order.${paymentCategoryKey(payment.category)}`,
                (orderZh as Record<string, string>)[
                  paymentCategoryKey(payment.category)
                ],
              )}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('finance.paidAt', '收款时间')}</dt>
            <dd className="m-0 tabular-nums">{dateText(payment.paidAt)}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('finance.providerRefundOriginalAmt', '原已生效收款金额')}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {money(payment.amount, payment.orderCurrency)}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('finance.providerRefundRecordedAmt', '已核对服务商退款')}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {money(
                payment.providerRefundedAmount ?? 0,
                payment.orderCurrency,
              )}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('finance.providerRefundRemainingAmt', '剩余可核对退款')}
            </dt>
            <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
              {money(centsText(remainingCents), payment.orderCurrency)}
            </dd>
          </div>
          <div className="sm:col-span-3">
            <dt className={styles.muted}>{t('finance.account', '收款账户')}</dt>
            <dd className="m-0">
              {payment.accountTitle} · {payment.accountName} ·{' '}
              <span className="font-mono">{payment.accountNo}</span>
            </dd>
          </div>
        </dl>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('finance.providerRefundCurrency', '退款币种')}>
            {() => (
              <div className="flex h-8 items-center gap-2">
                <Tag color="blue">{payment.orderCurrency}</Tag>
                <span className={styles.muted}>
                  {t(
                    'finance.providerRefundCurrencyLocked',
                    '锁定为原订单销售币种，不自动换算',
                  )}
                </span>
              </div>
            )}
          </Field>
          <Field
            label={`${t('finance.providerRefundAmountLabel', '服务商侧原币退款金额')} (${payment.orderCurrency})`}
            required
          >
            {(id) => (
              <Input
                id={id}
                prefix={currencySymbol(payment.orderCurrency)}
                inputMode="decimal"
                value={amountRaw}
                suffix={
                  remainingCents > 0n && inputCents !== remainingCents ? (
                    <Button
                      type="link"
                      size="small"
                      className="!h-auto !p-0 text-xs"
                      onClick={() => {
                        setAmountRaw(centsText(remainingCents));
                        setDirty(true);
                      }}
                    >
                      {t('finance.providerRefundFillRemaining', '填入剩余全部')}
                    </Button>
                  ) : undefined
                }
                onChange={(e) => {
                  setAmountRaw(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field
            label={t('finance.providerRefundTimeLabel', '服务商侧实际退款时间')}
            required
          >
            {(id) => (
              <DatePicker
                id={id}
                showTime
                className="w-full"
                value={refundedAt}
                disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                onChange={(val) => {
                  if (val) {
                    setRefundedAt(val);
                    setDirty(true);
                  }
                }}
              />
            )}
          </Field>
          <Field label={t('finance.remark', '备注')}>
            {(id) => (
              <Input
                id={id}
                maxLength={1024}
                placeholder={t(
                  'finance.providerRefundRemarkPlaceholder',
                  '选填：补充核对说明或交易单号',
                )}
                value={remark}
                onChange={(e) => {
                  setRemark(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <div className="sm:col-span-2">
            <Field
              label={t(
                'finance.providerRefundReasonLabel',
                '退款原因及核对依据',
              )}
              required
            >
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  placeholder={t(
                    'finance.providerRefundReasonPlaceholder',
                    '请填写服务商侧真实退款原因与核对依据（必填）',
                  )}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field
              label={t(
                'finance.providerRefundVoucherLabel',
                '服务商侧退款凭证',
              )}
              required
            >
              {() => (
                <VoucherUpload
                  model={ORDER_PAYMENT_VOUCHER_MODEL}
                  files={files}
                  onChange={(next) => {
                    setFiles(next);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          </div>
        </div>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
