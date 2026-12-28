import { UploadOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import type { UploadFile } from 'antd';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  Upload,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { useFieldStyles } from '@/components/Field/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import orderZh from '@/locales/zh-CN/order';
import { centsText, toCents } from '@/pages/finance-manager/shared';
import {
  createPayment,
  getPayment,
  updatePayment,
} from '@/services/finance/salesOrderPayment';
import { getOrder } from '@/services/sales/salesOrder';
import {
  ORDER_PAYMENT_VOUCHER_MODEL,
  uploadAttachment,
} from '@/services/system/attachment';
import { createUuidV4 } from '@/utils/uuid';
import { useStyles } from '../shared/style';
import { errorMessage, Field, money } from '../shared/ui';
import {
  isPaymentOverpayError,
  PaymentStatusTag,
  paymentCategoryKey,
} from './shared';
import { orderModalStyles, useOrderStyles } from './style';

const categories: Record<
  Sales.PaymentMethod,
  Finance.SalesOrderPaymentCategory[]
> = {
  DEPOSIT_BALANCE: ['DEPOSIT', 'BALANCE'],
  FULL: ['FULL'],
  CASH_ON_DELIVERY: ['CASH_ON_DELIVERY'],
};

export default function SalesOrderPaymentModal({
  order,
  accounts,
  correct,
  isFinance,
  onCancel,
  onSaved,
}: {
  order: Sales.Order;
  accounts: Finance.PaymentAccount[];
  correct?: Finance.SalesOrderPayment;
  isFinance?: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
  const { styles: fieldStyles } = useFieldStyles();
  const { message } = App.useApp();
  const [base, setBase] = useState(correct);
  const editing = base?.status === 'PENDING';
  const [orderSummary, setOrderSummary] = useState(order);
  const [latest, setLatest] = useState<Finance.SalesOrderPayment>();
  const [uncertain, setUncertain] = useState(false);
  const [overpayRejected, setOverpayRejected] = useState(false);
  const submitted = useRef<
    Finance.SalesOrderPaymentForm | Finance.SalesOrderPaymentUpdate | undefined
  >(undefined);
  const inFlight = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [category, setCategory] = useState<Finance.SalesOrderPaymentCategory>(
    correct?.category ?? categories[order.paymentMethod][0],
  );
  useEffect(() => {
    setOrderSummary(order);
  }, [order]);
  useEffect(() => {
    let active = true;
    Promise.resolve(getOrder(order.id))
      .then((fresh) => {
        if (active && fresh) setOrderSummary(fresh);
      })
      .catch(() => {
        /* Keep the passed order summary if the refresh fails. */
      });
    return () => {
      active = false;
    };
  }, [order.id]);
  const [amount, setAmount] = useState(correct ? String(correct.amount) : '');
  const [accountId, setAccountId] = useState(correct?.paymentAccountId ?? '');
  const [paidAt, setPaidAt] = useState<Dayjs>(
    correct ? dayjs(correct.paidAt) : dayjs(),
  );
  const [remark, setRemark] = useState(correct?.remark ?? '');
  const initialFiles = (payment?: Finance.SalesOrderPayment): UploadFile[] =>
    payment?.status === 'PENDING'
      ? (payment.attachments ?? []).map((file) => ({
          uid: String(file.id),
          name: file.originalName,
          status: 'done',
          url: file.previewUrl ?? undefined,
          response: { id: file.id },
        }))
      : [];
  const [files, setFiles] = useState<UploadFile[]>(() => initialFiles(correct));
  const [error, setError] = useState<string>();
  const account = accounts.find(
    (item) => String(item.id) === String(accountId),
  );
  const doneIds = files
    .filter((file) => file.status === 'done' && file.response?.id)
    .map((file) => String(file.response.id));
  const vouchersReady = files.length > 0 && doneIds.length === files.length;
  const totalCents = toCents(orderSummary.totalAmount);
  const taxCents = toCents(orderSummary.taxAmount);
  const receivableCents =
    orderSummary.receivableAmount != null
      ? toCents(orderSummary.receivableAmount)
      : totalCents != null && taxCents != null
        ? totalCents + taxCents
        : null;
  const effectiveCents =
    toCents(orderSummary.effectivePaymentAmount ?? 0) ?? 0n;
  const pendingCents = toCents(orderSummary.pendingPaymentAmount ?? 0) ?? 0n;
  const selfPendingCents = editing && base ? (toCents(base.amount) ?? 0n) : 0n;
  const pendingOccupiedCents =
    editing && pendingCents > selfPendingCents
      ? pendingCents - selfPendingCents
      : editing
        ? 0n
        : pendingCents;
  const availableCents =
    receivableCents == null
      ? null
      : receivableCents - effectiveCents - pendingOccupiedCents;
  const availableDisplayCents =
    availableCents == null ? null : availableCents > 0n ? availableCents : 0n;
  const availableText =
    availableDisplayCents == null
      ? '—'
      : money(centsText(availableDisplayCents), orderSummary.currency);
  const amountCents = /^\d+(\.\d{1,2})?$/.test(amount.trim())
    ? toCents(amount.trim())
    : null;
  const limitError =
    availableCents != null &&
    amountCents != null &&
    amountCents > 0n &&
    amountCents > availableCents
      ? t(
          'order.paymentAmountExceeds',
          '本次收款金额超过本次最多可收金额 {amount}，请修改金额后再提交。',
          { amount: availableText },
        )
      : undefined;
  const overpayError = overpayRejected
    ? t(
        'order.paymentAmountExceeds',
        '本次收款金额超过本次最多可收金额 {amount}，请修改金额后再提交。',
        { amount: availableText },
      )
    : undefined;
  const shownError = limitError ?? overpayError ?? error;
  const mutation = useMutation({
    mutationFn: (
      input: Finance.SalesOrderPaymentForm | Finance.SalesOrderPaymentUpdate,
    ) => ('requestId' in input ? createPayment(input) : updatePayment(input)),
    onSettled: () => {
      inFlight.current = false;
    },
    onSuccess: (saved) => {
      message.success(
        saved.status === 'EFFECTIVE'
          ? t('order.paymentEffectiveSaved', '收款已生效，订单进度已更新。')
          : t(
              'order.paymentPendingSaved',
              '已提交财务审核，尚未计入生效收款。',
            ),
      );
      allowNavigation();
      onSaved();
    },
    onError: async (cause) => {
      if (isPaymentOverpayError(cause)) {
        setOverpayRejected(true);
        setError(undefined);
        setUncertain(false);
        void getOrder(order.id)
          .then((fresh) => setOrderSummary(fresh))
          .catch(() => {
            /* Keep the last backend summary if refresh fails. */
          });
        return;
      }
      setOverpayRejected(false);
      setError(
        errorMessage(cause, t('order.paymentFailed', '保存收款失败，请重试。')),
      );
      const unknown =
        !(cause instanceof Error) || cause.name !== 'BusinessError';
      setUncertain(unknown);
      if (!unknown && editing && base) {
        try {
          const fresh = await getPayment(base.id);
          if (String(fresh.version) !== String(base.version)) {
            setLatest(fresh);
            void getOrder(order.id)
              .then((latestOrder) => setOrderSummary(latestOrder))
              .catch(() => {
                /* Keep the last backend summary if refresh fails. */
              });
          }
        } catch {
          /* Preserve the submitted draft. */
        }
      }
    },
  });
  const { allowNavigation, close } = useDirtyClose(
    dirty || uncertain,
    mutation.isPending,
    onCancel,
    {
      discardTitle: t('order.discardDraft', '放弃未保存的修改？'),
      discardDescription: t(
        'order.discardDraftHint',
        '关闭后将丢失当前输入，提交结果不明时请先核对结果。',
      ),
      confirm: t('order.confirm', '确认'),
      cancel: t('order.cancel', '取消'),
    },
  );
  const reload = () => {
    if (latest?.status !== 'PENDING') return;
    setBase(latest);
    setAmount(String(latest.amount));
    setCategory(latest.category);
    setAccountId(latest.paymentAccountId);
    setPaidAt(dayjs(latest.paidAt));
    setRemark(latest.remark ?? '');
    setFiles(initialFiles(latest));
    setLatest(undefined);
    setDirty(false);
    setError(undefined);
    setOverpayRejected(false);
    void getOrder(order.id)
      .then((fresh) => setOrderSummary(fresh))
      .catch(() => {
        /* Keep the last backend summary if refresh fails. */
      });
  };
  const submit = () => {
    if (inFlight.current || mutation.isPending) return;
    if (uncertain && submitted.current) {
      inFlight.current = true;
      mutation.mutate(submitted.current);
      return;
    }
    const value = Number(amount);
    if (
      !/^\d+(\.\d{1,2})?$/.test(amount.trim()) ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      setOverpayRejected(false);
      setError(t('order.amountInvalid', '金额须大于 0，最多两位小数。'));
      return;
    }
    if (limitError) {
      setOverpayRejected(false);
      setError(undefined);
      return;
    }
    if (!account && !(editing && accountId === base?.paymentAccountId)) {
      setError(t('order.accountRequired', '请选择启用的收款账户。'));
      return;
    }
    if (!vouchersReady) {
      setError(
        t(
          'order.voucherRequired',
          '请至少上传一份凭证，并等待全部上传成功或移除失败文件。',
        ),
      );
      return;
    }
    const input = {
      orderId: order.id,
      category,
      amount: value,
      paidAt: paidAt.toISOString(),
      paymentAccountId: accountId,
      attachmentIds: doneIds,
      remark: remark.trim() || null,
    };
    if (editing && base) {
      submitted.current = { ...input, id: base.id, version: base.version };
    } else {
      let requestId: string;
      try {
        requestId = createUuidV4();
      } catch {
        setError(
          t(
            'order.secureRandomUnavailable',
            '当前环境缺少安全随机数能力，无法生成提交标识；请使用 HTTPS 或支持安全随机数的浏览器后重试。',
          ),
        );
        return;
      }
      submitted.current = {
        ...input,
        requestId,
        previousPaymentId: base?.id ?? null,
      };
    }
    inFlight.current = true;
    mutation.mutate(submitted.current);
  };
  return (
    <Modal
      open
      className={orderStyles.orderModal}
      styles={orderModalStyles}
      closeIcon={<span>{t('order.close', '关闭')}</span>}
      width="min(680px, calc(100vw - 32px))"
      title={
        editing
          ? order.orderNumber
            ? `${t('order.editPendingPayment', '修改待审收款')} · ${order.orderNumber}`
            : t('order.editPendingPayment', '修改待审收款')
          : correct
            ? order.orderNumber
              ? `${t('order.fixPayment', '补正并重新提交')} · ${order.orderNumber}`
              : t('order.fixPayment', '补正并重新提交')
            : order.orderNumber
              ? `${t('order.recordPayment', '录入收款')} · ${order.orderNumber}`
              : t('order.recordPayment', '录入收款')
      }
      onCancel={close}
      onOk={submit}
      okText={
        uncertain
          ? t('order.retrySubmission', '重试并核对提交结果')
          : t('order.savePayment', '保存收款')
      }
      cancelText={t('order.cancel', '取消')}
      confirmLoading={mutation.isPending}
      okButtonProps={{
        disabled:
          !uncertain &&
          (!vouchersReady || Boolean(latest) || Boolean(limitError)),
      }}
    >
      {uncertain && (
        <Alert
          showIcon
          type="warning"
          title={t(
            'order.submissionUncertain',
            '提交结果尚未确认，输入已保留并锁定。重试会核对同一次提交，不重复生成单据。',
          )}
        />
      )}
      {latest && (
        <Alert
          showIcon
          type="warning"
          title={t(
            'order.paymentVersionChanged',
            '收款资料可能已更新，请重新核对最新金额、账户与凭证。原输入已保留。',
          )}
          action={
            latest.status === 'PENDING' ? (
              <Button onClick={reload}>
                {t('order.reloadLatest', '读取最新资料')}
              </Button>
            ) : undefined
          }
        />
      )}
      <div
        className={styles.stack}
        inert={mutation.isPending || uncertain}
        onChange={() => setDirty(true)}
      >
        <Alert
          showIcon
          type="info"
          title={
            editing
              ? t(
                  'order.paymentFormHintPendingEdit',
                  '订单 {number} · 固定 {currency}。保存后仍为待审核状态，审核通过后计入生效收款。',
                  {
                    number: order.orderNumber,
                    currency: order.currency,
                  },
                )
              : isFinance === true
                ? t(
                    'order.paymentFormHintFinance',
                    '订单 {number} · 固定 {currency}。保存后直接生效，并立即更新订单收款进度。',
                    {
                      number: order.orderNumber,
                      currency: order.currency,
                    },
                  )
                : isFinance === false
                  ? t(
                      'order.paymentFormHintSales',
                      '订单 {number} · 固定 {currency}。提交后待审核，审核通过后计入生效收款。',
                      {
                        number: order.orderNumber,
                        currency: order.currency,
                      },
                    )
                  : t(
                      'order.paymentFormHint',
                      '订单 {number} · 固定 {currency}。按当前账号角色生效或提交审核。',
                      {
                        number: order.orderNumber,
                        currency: order.currency,
                      },
                    )
          }
        />
        {receivableCents != null && (
          <Alert
            showIcon
            type="info"
            title={
              editing
                ? t(
                    'order.paymentAvailableEditing',
                    '本次最多可收 {available}。含税应收 {receivable}，已生效 {effective}，其他待审占用 {pending}（不含本笔原金额）；本笔待审不计入已收，审核通过后才计入。',
                    {
                      available: availableText,
                      receivable: money(
                        centsText(receivableCents),
                        orderSummary.currency,
                      ),
                      effective: money(
                        centsText(effectiveCents),
                        orderSummary.currency,
                      ),
                      pending: money(
                        centsText(pendingOccupiedCents),
                        orderSummary.currency,
                      ),
                    },
                  )
                : t(
                    'order.paymentAvailable',
                    '本次最多可收 {available}。含税应收 {receivable}，已生效 {effective}，待审占用 {pending}；待审不计入已收，审核通过后才计入。',
                    {
                      available: availableText,
                      receivable: money(
                        centsText(receivableCents),
                        orderSummary.currency,
                      ),
                      effective: money(
                        centsText(effectiveCents),
                        orderSummary.currency,
                      ),
                      pending: money(
                        centsText(pendingOccupiedCents),
                        orderSummary.currency,
                      ),
                    },
                  )
            }
          />
        )}
        {correct?.status === 'REJECTED' && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.correctHint',
              '原驳回记录保留；补正重新提交后仍按规则审核。',
            )}
            description={
              <div className="grid gap-1">
                <span>
                  {t('order.rejectReasonLabel', '驳回原因')}:{' '}
                  {correct.rejectReason || '—'}
                </span>
                <span>
                  {t('order.paymentStatus', '状态')}:{' '}
                  <PaymentStatusTag status={correct.status} />
                </span>
              </div>
            }
          />
        )}
        {!accounts.length && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.noAccounts',
              '暂无启用账户，请由财务在「收款账户」中配置。',
            )}
          />
        )}
        <div className={styles.fields}>
          <Field label={t('order.paymentCategory', '收款分类')}>
            {(id) => (
              <Select
                id={id}
                disabled={editing}
                value={category}
                options={categories[order.paymentMethod].map((value) => ({
                  value,
                  label: t(
                    `order.${paymentCategoryKey(value)}`,
                    (orderZh as Record<string, string>)[
                      paymentCategoryKey(value)
                    ],
                  ),
                }))}
                onChange={(value) => {
                  setCategory(value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field
            label={t(
              'order.paymentAmountWithCurrency',
              '收款金额（{currency}）',
              { currency: order.currency },
            )}
          >
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                value={amount}
                prefix={order.currency === 'TWD' ? 'NT$' : '¥'}
                status={limitError ? 'error' : undefined}
                aria-invalid={Boolean(limitError)}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setOverpayRejected(false);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('order.accountLabel', '收款账户')}>
            {(id) => (
              <Select
                id={id}
                value={accountId || undefined}
                placeholder={t('order.selectAccount', '请选择启用的账户')}
                options={[
                  ...(editing &&
                  base &&
                  !accounts.some(
                    (item) => String(item.id) === String(base.paymentAccountId),
                  )
                    ? [
                        {
                          ...base,
                          id: base.paymentAccountId,
                          title: base.accountTitle,
                        },
                      ]
                    : []),
                  ...accounts,
                ].map((item) => ({
                  value: item.id,
                  label: `${item.title} · ${item.accountName} · ${item.accountNo}`,
                }))}
                onChange={(value) => {
                  setAccountId(value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field label={t('order.paidAt', '收款时间')}>
            {(id) => (
              <DatePicker
                id={id}
                showTime
                className="w-full"
                value={paidAt}
                onChange={(value) => {
                  if (value) {
                    setPaidAt(value);
                    setDirty(true);
                  }
                }}
              />
            )}
          </Field>
          <div className="col-span-2">
            <span className={styles.muted}>
              {t(
                'order.accountHint',
                '户名：{name} · 银行：{bank} {branch} · 账号：{no}。请核对该账户支持本次订单币种。',
                {
                  title: account?.title ?? '—',
                  name: account?.accountName ?? '—',
                  bank: account?.bankName ?? '—',
                  branch: account?.branchName ?? '—',
                  no: account?.accountNo ?? '—',
                },
              )}
            </span>
          </div>
          <div className="col-span-2">
            <Field label={t('order.paymentRemark', '收款备注')}>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                />
              )}
            </Field>
          </div>
          <div className={`${fieldStyles.field} col-span-2`}>
            <span>{t('order.voucher', '收款凭证')}</span>
            <Upload
              multiple
              disabled={mutation.isPending}
              accept="image/png,image/jpeg,image/webp,application/pdf"
              fileList={files}
              onChange={({ fileList }) => {
                setFiles(fileList);
                setDirty(true);
              }}
              customRequest={async ({ file, onSuccess, onError }) => {
                try {
                  const attachment = await uploadAttachment(
                    file as File,
                    ORDER_PAYMENT_VOUCHER_MODEL,
                  );
                  onSuccess?.(attachment);
                } catch (cause) {
                  setError(
                    errorMessage(
                      cause,
                      t('order.uploadFailed', '凭证上传失败，请重试。'),
                    ),
                  );
                  onError?.(cause as Error);
                }
              }}
            >
              <Button icon={<UploadOutlined aria-hidden="true" />}>
                {t('order.chooseFile', '选择凭证文件')}
              </Button>
            </Upload>
            <span className={styles.muted}>
              {t('order.voucherHint', '至少一份成功上传的图片或 PDF。')}
            </span>
          </div>
        </div>
        {shownError && <Alert showIcon type="error" title={shownError} />}
      </div>
    </Modal>
  );
}
