import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess, useModel } from '@umijs/max';
import { Alert, App, Button, Input, Modal } from 'antd';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { QueryStatus } from '@/components/QueryStatus';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import orderZh from '@/locales/zh-CN/order';
import { toCents } from '@/pages/finance-manager/shared';
import SalesOrderPaymentModal from '@/pages/sales-manager/sales-order/SalesOrderPaymentModal';
import { isPaymentOverpayError } from '@/pages/sales-manager/sales-order/shared';
import { listPaymentAccountOptions } from '@/services/finance/paymentAccount';
import {
  approvePayment,
  getPayment,
  rejectPayment,
} from '@/services/finance/salesOrderPayment';
import { getOrder } from '@/services/sales/salesOrder';
import { errorMessage } from '@/utils/error';
import ProviderRefundModal from '../ProviderRefundModal';
import ReceiptDetail, { ReceiptFooter, ReceiptTitle } from './ReceiptDetail';
import { receiptModalStyles, useReceiptStyles } from './receipt.style';
import Voucher from './Voucher';

export type PaymentReviewModalProps = {
  order?: Sales.Order;
  onEdit?: (payment: Finance.SalesOrderPayment) => void;
  id: Finance.Id;
  canReview: boolean;
  onClose: () => void;
  onSaved?: () => void;
};

function hasCompleteOrder(order?: Sales.Order) {
  if (!order) return false;
  const hasDue =
    order.receivableAmount != null ||
    (order.totalAmount != null && order.taxAmount != null);
  const hasPaid =
    order.status === 'CANCELLED'
      ? order.confirmedBeforeCancel !== undefined
      : order.effectivePaymentAmount !== undefined;
  return Boolean(order.paymentMethod) && hasDue && hasPaid;
}

export default function PaymentReviewModal({
  order,
  onEdit,
  id,
  canReview,
  onClose,
  onSaved,
}: PaymentReviewModalProps) {
  const t = useI18n();
  const { message } = App.useApp();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const client = useQueryClient();
  const { styles: receiptStyles } = useReceiptStyles();
  useRestoreFocus();

  const currentUser = initialState?.currentUser;
  const roleCode = currentUser?.roleCode?.toUpperCase() ?? '';
  const isFinance = ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(roleCode);
  const canOrderQuery =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canPay = isFinance
    ? hasPermission('finance-manager:sales-order-payment:create')
    : roleCode === 'SALES' &&
      hasPermission('sales-manager:sales-order:payment-create');

  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(false);
  const [needsReview, setNeedsReview] = useState(false);
  const [reviewedVersion, setReviewedVersion] = useState<string>();
  const [error, setError] = useState<string>();
  const [voucherAttempt, setVoucherAttempt] = useState(0);
  const [readyVouchers, setReadyVouchers] = useState<Record<string, boolean>>(
    {},
  );
  const [recordingProviderRefund, setRecordingProviderRefund] = useState(false);
  const [editingPayment, setEditingPayment] = useState(false);
  const inFlight = useRef(false);
  const reasonRef = useRef<ComponentRef<typeof Input.TextArea>>(null);

  const query = useQuery({
    queryKey: ['payment', id],
    queryFn: () => getPayment(id),
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const payment = query.data;

  const orderQuery = useQuery({
    queryKey: ['order', payment?.orderId],
    queryFn: () => getOrder(payment?.orderId ?? ''),
    enabled:
      Boolean(payment?.orderId) && canOrderQuery && !hasCompleteOrder(order),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const resolvedOrder = orderQuery.data ?? order;

  const accountsQuery = useQuery({
    queryKey: ['payment-account-options'],
    queryFn: listPaymentAccountOptions,
    enabled: editingPayment,
    retry: false,
  });

  useEffect(() => {
    if (
      payment &&
      query.isSuccess &&
      !query.isFetching &&
      reviewedVersion === undefined
    ) {
      setReviewedVersion(String(payment.version));
    }
  }, [payment, query.isSuccess, query.isFetching, reviewedVersion]);

  const versionChanged =
    reviewedVersion !== undefined &&
    String(payment?.version) !== reviewedVersion;

  const invalidateRelated = (orderId?: Finance.Id) => {
    const keys: unknown[][] = [
      ['payment', id],
      ['review-payments'],
      ['review-payment-stats'],
      ['orders'],
      ['order-stat'],
      ['order-payments'],
      ['order-pending-payments'],
      ['order-completion-eligibility'],
      ['order-changes'],
      ['order-provider-refunds'],
    ];
    if (orderId) {
      keys.push(['order', orderId]);
    }
    for (const queryKey of keys) {
      void client.invalidateQueries({ queryKey });
    }
  };

  const finish = () => {
    invalidateRelated(payment?.orderId);
    allowNavigation();
    onSaved?.();
    onClose();
  };

  const reviewFailed = (cause: unknown) => {
    setReasonError(false);
    setError(
      isPaymentOverpayError(cause)
        ? t(
            'order.paymentAmountExceedsApprove',
            '本次收款金额已超过订单目前可收金额，不能审核通过；请驳回或待销售修改后重新审核。',
          )
        : errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
    );
    setNeedsReview(true);
    setReadyVouchers({});
    setVoucherAttempt((value) => value + 1);
    void query.refetch();
  };

  const approve = useMutation({
    mutationFn: () => {
      if (!payment)
        throw new Error(t('order.paymentFailed', '保存收款失败，请重试。'));
      return approvePayment({ id, version: payment.version });
    },
    onSuccess: () => {
      inFlight.current = false;
      message.success(t('finance.approveSuccess', '审核通过，收款已生效。'));
      finish();
    },
    onError: (cause) => {
      inFlight.current = false;
      reviewFailed(cause);
    },
  });

  const reject = useMutation({
    mutationFn: () => {
      if (!payment)
        throw new Error(t('order.paymentFailed', '保存收款失败，请重试。'));
      return rejectPayment({ id, version: payment.version }, reason.trim());
    },
    onSuccess: () => {
      inFlight.current = false;
      message.success(t('finance.rejectSuccess', '已驳回，原内容与原因保留。'));
      finish();
    },
    onError: (cause) => {
      inFlight.current = false;
      reviewFailed(cause);
    },
  });

  const voucherKey = (file: Finance.Attachment) =>
    `${payment?.version}:${file.id}:${file.previewUrl ?? ''}:${voucherAttempt}`;
  const vouchersReady =
    Boolean(payment?.attachments?.length) &&
    payment?.attachments?.every((file) => readyVouchers[voucherKey(file)]);
  const busy =
    approve.isPending ||
    reject.isPending ||
    query.isFetching ||
    query.isError ||
    needsReview ||
    versionChanged;
  const submitting = approve.isPending || reject.isPending;

  const { allowNavigation, close } = useDirtyClose(
    Boolean(reason),
    submitting,
    onClose,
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

  const actionable =
    canReview &&
    payment?.status === 'PENDING' &&
    payment.orderStatus !== 'COMPLETED' &&
    payment.orderStatus !== 'CANCELLED';

  const canSelfEdit =
    canPay &&
    (isFinance ||
      (resolvedOrder?.salespersonId != null
        ? String(resolvedOrder.salespersonId) === String(currentUser?.id)
        : payment?.createUser != null &&
          String(payment.createUser) === String(currentUser?.id)));

  const canEditPending =
    payment?.status === 'PENDING' &&
    payment.orderStatus !== 'CANCELLED' &&
    payment.orderStatus !== 'COMPLETED' &&
    (Boolean(onEdit) || canSelfEdit);

  const providerRemainingCents =
    payment?.status === 'EFFECTIVE'
      ? (toCents(
          payment.providerRemainingRefundableAmount ??
            Math.max(0, payment.amount - (payment.providerRefundedAmount ?? 0)),
        ) ?? 0n)
      : 0n;
  const canRecordProviderRefund =
    canReview && payment?.status === 'EFFECTIVE' && providerRemainingCents > 0n;

  const proofs =
    payment &&
    (payment.attachments?.length ? (
      <div className="proof-list">
        {payment.attachments.map((file) => {
          const key = voucherKey(file);
          return (
            <Voucher
              key={key}
              file={file}
              onStatus={(ready) =>
                setReadyVouchers((current) =>
                  current[key] === ready
                    ? current
                    : { ...current, [key]: ready },
                )
              }
              onRetry={() => {
                setReadyVouchers({});
                setVoucherAttempt((current) => current + 1);
                void query.refetch();
              }}
            />
          );
        })}
      </div>
    ) : (
      <Alert
        showIcon
        type="warning"
        title={t('finance.noVoucher', '缺少凭证，不能审核通过。')}
      />
    ));

  const decision = actionable && (
    <Field label={t('finance.rejectReason', '驳回原因（驳回时必填）')}>
      {(fieldId) => (
        <Input.TextArea
          ref={reasonRef}
          id={fieldId}
          rows={2}
          status={reasonError ? 'error' : undefined}
          placeholder={t('order.receiptReasonHint', orderZh.receiptReasonHint)}
          maxLength={512}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            if (reasonError) {
              setReasonError(false);
              setError(undefined);
            }
          }}
        />
      )}
    </Field>
  );

  const footer = (
    <>
      {payment && <ReceiptFooter payment={payment} actionable={actionable} />}
      <Button disabled={submitting} onClick={close}>
        {actionable ? t('order.cancel', '取消') : t('finance.close', '关闭')}
      </Button>
      {canEditPending && payment && (
        <Button
          disabled={busy || !!reason}
          onClick={() => {
            if (onEdit) {
              onEdit(payment);
            } else {
              setEditingPayment(true);
            }
          }}
        >
          {t('order.editPendingPayment', '修改待审收款')}
        </Button>
      )}
      {actionable && payment && (
        <>
          <Button
            className="reject-btn"
            danger
            loading={reject.isPending}
            disabled={busy}
            onClick={() => {
              if (busy) return;
              if (!reason.trim()) {
                setReasonError(true);
                setError(t('finance.reasonRequired', '请填写驳回原因。'));
                reasonRef.current?.focus();
                return;
              }
              if (inFlight.current) return;
              setReasonError(false);
              setError(undefined);
              inFlight.current = true;
              reject.mutate();
            }}
          >
            {t('finance.reject', '驳回')}
          </Button>
          <Button
            type="primary"
            loading={approve.isPending}
            disabled={!vouchersReady || busy}
            onClick={() => {
              if (!vouchersReady || busy || inFlight.current) return;
              inFlight.current = true;
              approve.mutate();
            }}
          >
            {t('order.receiptApprove', orderZh.receiptApprove, {
              version: payment.version,
            })}
          </Button>
        </>
      )}
    </>
  );

  // 无订单详情时构造最小上下文供待审修改弹窗使用，保留未加载金额为 undefined 以避免误触发超收校验。
  const editOrder: Sales.Order | undefined =
    resolvedOrder ??
    (payment
      ? ({
          id: payment.orderId,
          orderNumber: payment.orderNumber,
          status: payment.orderStatus,
          currency: payment.orderCurrency,
          paymentMethod: 'FULL',
        } as Sales.Order)
      : undefined);

  return (
    <>
      <Modal
        open
        width={860}
        className={receiptStyles.modal}
        styles={receiptModalStyles}
        closeIcon={<span aria-hidden="true">×</span>}
        title={<ReceiptTitle payment={payment} actionable={actionable} />}
        onCancel={close}
        footer={footer}
      >
        {!payment ? (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        ) : (
          <div className="layout">
            {(needsReview || versionChanged) && (
              <Alert
                showIcon
                type="warning"
                title={t(
                  'order.paymentVersionChanged',
                  '收款资料可能已更新，请重新核对最新金额、账户与凭证。原输入已保留。',
                )}
                action={
                  <Button
                    disabled={query.isFetching || query.isError}
                    onClick={() => {
                      setReviewedVersion(String(payment.version));
                      setNeedsReview(false);
                      setError(undefined);
                    }}
                  >
                    {t('order.confirmLatestVersion', '已核对最新资料')}
                  </Button>
                }
              />
            )}
            {payment.status === 'VOIDED' && (
              <Alert
                showIcon
                type="warning"
                title={t('order.paymentVoided', '已作废（订单取消）')}
                description={t(
                  'order.statusBeforeVoid',
                  '作废前状态：{status}；保留原收款事实，不代表已退款。',
                  {
                    status:
                      payment.statusBeforeVoid === 'EFFECTIVE'
                        ? t('order.paymentEffective', '已生效')
                        : payment.statusBeforeVoid === 'REJECTED'
                          ? t('order.paymentRejected', '已驳回')
                          : t('order.paymentPending', '待审核'),
                  },
                )}
              />
            )}
            {payment.orderStatus === 'CANCELLED' &&
              payment.status !== 'VOIDED' && (
                <Alert
                  showIcon
                  type="warning"
                  title={t(
                    'finance.orderCancelledReadonly',
                    '订单已取消，收款记录只读，不可再审核生效。',
                  )}
                />
              )}
            {payment.rejectReason && (
              <Alert showIcon type="error" title={payment.rejectReason} />
            )}
            <ReceiptDetail
              order={resolvedOrder}
              payment={payment}
              proofs={proofs}
              decision={decision}
              canOrderQuery={canOrderQuery}
              canRecordProviderRefund={canRecordProviderRefund}
              onRecordProviderRefund={() => setRecordingProviderRefund(true)}
              onRetryRefundVoucher={() => void query.refetch()}
            />
            {query.isError && (
              <QueryStatus error={query.error} retry={() => query.refetch()} />
            )}
            {error && <Alert showIcon type="error" title={error} />}
          </div>
        )}
      </Modal>
      {payment && recordingProviderRefund && (
        <ProviderRefundModal
          payment={payment}
          onCancel={() => setRecordingProviderRefund(false)}
          onSaved={() => {
            setRecordingProviderRefund(false);
            invalidateRelated(payment.orderId);
            void query.refetch();
            onSaved?.();
          }}
        />
      )}
      {payment &&
        editingPayment &&
        editOrder &&
        (accountsQuery.isPending || accountsQuery.isError ? (
          <Modal
            open
            width={520}
            title={t('order.editPendingPayment', '修改待审收款')}
            onCancel={() => setEditingPayment(false)}
            footer={
              <Button onClick={() => setEditingPayment(false)}>
                {t('finance.close', '关闭')}
              </Button>
            }
          >
            <QueryStatus
              pending={accountsQuery.isPending}
              error={accountsQuery.error}
              retry={() => void accountsQuery.refetch()}
            />
          </Modal>
        ) : (
          <SalesOrderPaymentModal
            order={editOrder}
            accounts={accountsQuery.data ?? []}
            correct={payment}
            isFinance={isFinance}
            onCancel={() => setEditingPayment(false)}
            onSaved={() => {
              setEditingPayment(false);
              setReviewedVersion(undefined);
              setNeedsReview(false);
              setReasonError(false);
              setError(undefined);
              setReadyVouchers({});
              setVoucherAttempt((value) => value + 1);
              invalidateRelated(payment.orderId);
              void query.refetch();
              onSaved?.();
            }}
          />
        ))}
    </>
  );
}
