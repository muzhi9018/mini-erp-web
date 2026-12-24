import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useModel } from '@umijs/max';
import { Alert, App, Button, Dropdown, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import { ReviewModal } from '@/pages/finance-manager/sales-order-payment';
import { listCostItemOptions } from '@/services/finance/costItem';
import { listPaymentAccountOptions } from '@/services/finance/paymentAccount';
import { getCompletion } from '@/services/finance/salesOrderFinance';
import { listPendingOrderPayments } from '@/services/finance/salesOrderPayment';
import {
  cancelOrder,
  getOrder,
  updateOrderRemarks,
} from '@/services/sales/salesOrder';
import {
  errorMessage,
  Field,
  money,
  QueryStatus,
  splitRowActions,
} from '../shared/ui';
import SalesOrderCompletionModal from './SalesOrderCompletionModal';
import SalesOrderCostModal from './SalesOrderCostModal';
import SalesOrderPaymentModal from './SalesOrderPaymentModal';
import SalesOrderPostingModal from './SalesOrderPostingModal';
import SalesOrderRevisionModal from './SalesOrderRevisionModal';
import { lineName, orderDetailPath, statusKey, type TextKey } from './shared';

type Operation =
  | 'payment'
  | 'cost'
  | 'complete'
  | 'revise'
  | 'post'
  | 'result'
  | 'cancel'
  | 'remark';

export function useOrderPermissions() {
  const { hasPermission: has } = useAccess();
  const { initialState } = useModel('@@initialState');
  const role = initialState?.currentUser?.roleCode?.toUpperCase();
  const finance = ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(role ?? '');
  const writer = finance || role === 'SALES';
  return {
    receipt: role !== 'AGENT',
    sales: role === 'SALES',
    userId: initialState?.currentUser?.id,
    costRead:
      has('finance-manager:sales-order-cost:query') ||
      has('sales-manager:sales-order:query') ||
      has('sales-manager:sales-order:query-all'),
    pay: finance
      ? has('finance-manager:sales-order-payment:create')
      : role === 'SALES' && has('sales-manager:sales-order:payment-create'),
    review:
      finance &&
      has('finance-manager:sales-order-payment:query') &&
      has('finance-manager:sales-order-payment:review'),
    cost: finance && has('finance-manager:sales-order-cost:create'),
    complete: finance && has('finance-manager:sales-order-completion:create'),
    revise: finance && has('finance-manager:sales-order-completion:revise'),
    post: finance && has('finance-manager:sales-order-completion:post'),
    postingQuery:
      finance && has('finance-manager:sales-order-completion:posting-query'),
    completionHistory:
      finance && has('finance-manager:sales-order-completion:history'),
    cancel: writer && has('sales-manager:sales-order:cancel'),
    remark: writer && has('sales-manager:sales-order:update'),
  };
}

export default function SalesOrderActions({
  order,
  detail = false,
  onSaved,
  onShowPayments,
}: {
  order: Sales.Order;
  detail?: boolean;
  onSaved?: () => void;
  onShowPayments?: () => void;
}) {
  const t = useI18n();
  const permissions = useOrderPermissions();
  const client = useQueryClient();
  const [operation, setOperation] = useState<Operation>();
  const [reviewId, setReviewId] = useState<Finance.Id>();
  const [pendingErrorOpen, setPendingErrorOpen] = useState(false);
  const container = useRef<HTMLSpanElement>(null);
  const moreTrigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const restoreFocus = (afterSave = false) =>
    requestAnimationFrame(() => {
      const target =
        !afterSave && returnFocus.current?.isConnected
          ? returnFocus.current
          : container.current?.querySelector('button');
      target?.focus();
    });
  const open =
    order.status === 'RECEIVING' || order.status === 'PENDING_COMPLETION';
  const needsPendingCheck =
    open && permissions.review && (order.pendingPaymentAmount ?? 0) > 0;
  const pendingQuery = useQuery({
    queryKey: ['order-pending-payments', order.id],
    queryFn: () => listPendingOrderPayments(order.id),
    enabled: needsPendingCheck,
    retry: false,
  });
  const pendingPayments = pendingQuery.data;
  const actions: {
    key: Operation | 'detail' | 'review';
    label: string;
    danger?: boolean;
    run: () => void;
  }[] = [];
  if (!detail)
    actions.push({
      key: 'detail',
      label: t('order.view', '查看详情'),
      run: () => history.push(orderDetailPath(order.id)),
    });
  const add = (key: Operation, label: TextKey, danger = false) =>
    actions.push({
      key,
      label: t(`order.${label}`, (orderZh as Record<string, string>)[label]),
      danger,
      run: () => setOperation(key),
    });
  // 优先核对待审收款；1 笔直接核对最新版，多笔进入该订单收款区，0 笔隐藏。
  if (
    needsPendingCheck &&
    (pendingQuery.isError || (pendingPayments && pendingPayments.length > 0))
  ) {
    const count = pendingPayments?.length;
    actions.push({
      key: 'review',
      label: pendingQuery.isError
        ? t('order.reviewQueryFailed', '待审收款查询失败，请重试。')
        : count && count > 1
          ? `${t('order.reviewPayments', '审核收款')} (${count})`
          : t('order.reviewPayments', '审核收款'),
      run: () => {
        if (pendingQuery.isError) {
          setPendingErrorOpen(true);
          return;
        }
        if (count === 1 && pendingPayments?.[0]) {
          setReviewId(pendingPayments[0].id);
          return;
        }
        setOperation(undefined);
        if (onShowPayments) onShowPayments();
        else history.push(`${orderDetailPath(order.id)}?tab=payments`);
      },
    });
  }
  if (
    order.status === 'PENDING_COMPLETION' &&
    permissions.complete &&
    !(order.pendingPaymentAmount ?? 0)
  )
    add('complete', 'completeOrder');
  if (open && permissions.pay) add('payment', 'recordPayment');
  if (open && permissions.cost) add('cost', 'addCost');
  if (order.status === 'COMPLETED') {
    const pendingPosting = order.postingStatus === 'PENDING_POSTING';
    const retry =
      Boolean(order.canRetryPosting) || Boolean(order.hasPostingFailure);
    if (pendingPosting && permissions.post && order.canPost)
      add('post', retry ? 'retryPosting' : 'manualPost');
    if (pendingPosting && permissions.revise && order.canRevise)
      add('revise', 'reviseBeforePosting');
    if (order.postingStatus)
      add(
        'result',
        order.postingStatus === 'LEGACY'
          ? 'viewCompletionResult'
          : 'postingResult',
      );
  }
  if (permissions.remark) add('remark', 'maintainRemarks');
  if (open && permissions.cancel) add('cancel', 'cancelOrder', true);
  const { visible, more } = splitRowActions(actions, detail ? 1 : 2);
  const saved = async () => {
    setOperation(undefined);
    await Promise.all(
      [
        'orders',
        'order',
        'order-payments',
        'order-costs',
        'order-completion',
        'order-completion-eligibility',
        'order-completion-revisions',
        'posting-failures',
        'order-posting-result',
        'sales-commissions',
        'sales-commission-stat',
        'agent-commissions',
        'agent-commission-stat',
        'order-changes',
        'review-payments',
        'order-pending-payments',
      ].map((key) => client.invalidateQueries({ queryKey: [key] })),
    );
    onSaved?.();
    restoreFocus(true);
  };
  return (
    <span
      ref={container}
      className={`inline-flex items-center gap-1 ${
        detail ? 'flex-wrap' : 'flex-nowrap'
      }`}
    >
      {visible.map((action) => (
        <Button
          key={action.key}
          type={detail && action === actions[0] ? 'primary' : 'link'}
          size={detail ? 'middle' : 'small'}
          danger={action.danger}
          onClick={(event) => {
            returnFocus.current = event.currentTarget;
            action.run();
          }}
        >
          {action.label}
        </Button>
      ))}
      {more.length > 0 && (
        <Dropdown
          trigger={['click']}
          menu={{
            items: more.map((action) => ({
              key: action.key,
              label: action.label,
              danger: action.danger,
              onClick: () => {
                returnFocus.current = moreTrigger.current;
                action.run();
              },
            })),
          }}
        >
          <Button
            ref={moreTrigger}
            type="link"
            size={detail ? 'middle' : 'small'}
          >
            {t('order.more', '更多')}
          </Button>
        </Dropdown>
      )}
      {operation && (
        <OrderOperation
          key={`${order.id}-${operation}`}
          id={order.id}
          operation={operation}
          onClose={() => {
            setOperation(undefined);
            restoreFocus();
          }}
          onSaved={saved}
        />
      )}
      {reviewId && (
        <ReviewModal
          id={reviewId}
          canReview
          onClose={() => {
            setReviewId(undefined);
            restoreFocus();
          }}
          onSaved={() => {
            setReviewId(undefined);
            void saved();
          }}
        />
      )}
      {pendingErrorOpen && (
        <Modal
          open
          title={t('order.reviewQueryFailed', '待审收款查询失败，请重试。')}
          onCancel={() => {
            setPendingErrorOpen(false);
            restoreFocus();
          }}
          footer={
            <Button
              onClick={() => {
                setPendingErrorOpen(false);
                restoreFocus();
              }}
            >
              {t('order.close', '关闭')}
            </Button>
          }
        >
          <QueryStatus
            error={pendingQuery.error}
            retry={() => void pendingQuery.refetch()}
          />
        </Modal>
      )}
    </span>
  );
}

function OrderOperation({
  id,
  operation,
  onClose,
  onSaved,
}: {
  id: Sales.Id;
  operation: Operation;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useI18n();
  const query = useQuery({
    queryKey: ['order-operation', id],
    queryFn: () => getOrder(id),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const accounts = useQuery({
    queryKey: ['payment-account-options'],
    queryFn: listPaymentAccountOptions,
    enabled: operation === 'payment',
    retry: false,
  });
  const items = useQuery({
    queryKey: ['cost-item-options'],
    queryFn: listCostItemOptions,
    enabled: operation === 'cost',
    retry: false,
  });
  const completion = useQuery({
    queryKey: ['order-completion', id],
    queryFn: () => getCompletion(id),
    enabled: operation === 'revise',
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const pending =
    query.isFetching ||
    (operation === 'payment' && accounts.isPending) ||
    (operation === 'cost' && items.isPending) ||
    (operation === 'revise' && completion.isPending);
  const error =
    query.error ||
    (operation === 'payment' && accounts.error) ||
    (operation === 'cost' && items.error) ||
    (operation === 'revise' && completion.error);
  const retry = () => {
    void query.refetch();
    if (operation === 'payment') void accounts.refetch();
    if (operation === 'cost') void items.refetch();
    if (operation === 'revise') void completion.refetch();
  };
  if (pending || error || !query.data)
    return (
      <Modal
        open
        title={t('order.orderDetail', '订单详情')}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('order.close', '关闭')}</Button>}
      >
        <QueryStatus pending={pending} error={error} retry={retry} />
      </Modal>
    );
  const order = query.data;
  if (operation === 'remark' || operation === 'cancel')
    return (
      <MaintenanceModal
        order={order}
        operation={operation}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
  if (operation === 'post' || operation === 'result')
    return (
      <SalesOrderPostingModal
        orderId={order.id}
        orderNumber={order.orderNumber}
        customerName={order.customerName}
        readOnly={operation === 'result'}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
  if (operation === 'revise') {
    if (completion.data?.postingStatus !== 'PENDING_POSTING')
      return (
        <Modal
          open
          title={t('order.reviseBeforePosting', '修订入账前数据')}
          onCancel={onClose}
          footer={<Button onClick={onClose}>{t('order.close', '关闭')}</Button>}
        >
          <Alert
            showIcon
            type="warning"
            title={
              completion.data?.postingStatus === 'POSTED'
                ? t(
                    'order.revisionLockedPosted',
                    '订单已入账，财务字段已锁定，不能再修订。',
                  )
                : completion.data?.postingStatus === 'LEGACY'
                  ? t(
                      'order.revisionLockedLegacy',
                      '历史完结记录只读，不能修订。',
                    )
                  : t(
                      'order.orderNoLongerOpen',
                      '订单已完结或取消，请关闭并刷新后核对。',
                    )
            }
          />
        </Modal>
      );
    return (
      <SalesOrderRevisionModal
        order={order}
        completion={completion.data}
        onCancel={onClose}
        onSaved={onSaved}
      />
    );
  }
  if (
    (operation === 'payment' ||
      operation === 'cost' ||
      operation === 'complete') &&
    (order.status === 'COMPLETED' || order.status === 'CANCELLED')
  )
    return (
      <Modal
        open
        title={t('order.orderDetail', '订单详情')}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('order.close', '关闭')}</Button>}
      >
        <Alert
          showIcon
          type="warning"
          title={t(
            'order.orderNoLongerOpen',
            '订单已完结或取消，请关闭并刷新后核对。',
          )}
        />
      </Modal>
    );
  if (operation === 'payment')
    return (
      <SalesOrderPaymentModal
        order={order}
        accounts={accounts.data ?? []}
        onCancel={onClose}
        onSaved={onSaved}
      />
    );
  if (operation === 'cost')
    return (
      <SalesOrderCostModal
        order={order}
        items={(items.data ?? []).filter((item) => item.source === 'MANUAL')}
        onCancel={onClose}
        onSaved={onSaved}
      />
    );
  return (
    <SalesOrderCompletionModal
      order={order}
      onCancel={onClose}
      onSaved={onSaved}
    />
  );
}

function MaintenanceModal({
  order,
  operation,
  onClose,
  onSaved,
}: {
  order: Sales.Order;
  operation: 'cancel' | 'remark';
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { message } = App.useApp();
  const [base, setBase] = useState(order);
  const [reason, setReason] = useState('');
  const [remark, setRemark] = useState(order.remark ?? '');
  const [lines, setLines] = useState(
    (order.items ?? []).flatMap((line) =>
      line.id
        ? [{ id: line.id, remark: line.remark ?? '', name: lineName(line) }]
        : [],
    ),
  );
  const [error, setError] = useState<string>();
  const [latest, setLatest] = useState<Sales.Order>();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const cancelling = operation === 'cancel';
  const dirty = cancelling
    ? Boolean(reason)
    : remark !== (base.remark ?? '') ||
      lines.some(
        (line, index) => line.remark !== (base.items?.[index]?.remark ?? ''),
      );
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onClose, {
    discardTitle: t('order.discardDraft', '放弃未保存的修改？'),
    discardDescription: t(
      'order.discardDraftHint',
      '关闭后将丢失当前输入，提交结果不明时请先核对结果。',
    ),
    confirm: t('order.confirm', '确认'),
    cancel: t('order.cancel', '取消'),
  });
  const save = async () => {
    if (inFlight.current || latest) return;
    if (cancelling && !reason.trim()) {
      setError(t('order.cancelReasonRequired', '请填写取消原因。'));
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      if (cancelling)
        await cancelOrder({
          id: base.id,
          version: base.version,
          cancelReason: reason.trim(),
        });
      else
        await updateOrderRemarks({
          id: base.id,
          version: base.version,
          remark,
          items: lines.map(({ id, remark }) => ({ id, remark })),
        });
      allowNavigation();
      message.success(
        cancelling
          ? t('order.orderCancelled', '订单已取消，收款已作废，历史记录保留。')
          : t('order.remarksSaved', '备注已保存。'),
      );
      onSaved();
    } catch (cause) {
      setError(
        errorMessage(cause, t('order.saveFailed', '保存失败，请重试。')),
      );
      try {
        const current = await getOrder(base.id);
        if (String(current.version) !== String(base.version))
          setLatest(current);
      } catch {
        /* Preserve input and the original error. */
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      width={680}
      title={
        cancelling
          ? t('order.cancelOrder', '取消订单')
          : t('order.maintainRemarks', '维护备注')
      }
      onCancel={close}
      onOk={() => void save()}
      okText={
        cancelling
          ? t('order.confirmCancelOrder', '确认永久取消订单')
          : t('order.saveRemarks', '保存备注')
      }
      cancelText={t('order.cancel', '取消')}
      confirmLoading={busy}
      okButtonProps={{
        danger: cancelling,
        disabled:
          Boolean(latest) ||
          (cancelling &&
            (base.status === 'CANCELLED' || base.status === 'COMPLETED')),
      }}
    >
      <div className="grid gap-4" inert={busy}>
        <Alert
          showIcon
          type={cancelling ? 'warning' : 'info'}
          title={
            cancelling
              ? t(
                  'order.cancelNotice',
                  '取消后永久不可恢复。全部收款作废留痕，不自动退款；原报价仍锁定，关联采购独立处理。',
                )
              : t(
                  'order.remarksNotice',
                  '仅维护订单和商品行备注；正式商品、成交金额、归属及收款保持锁定。',
                )
          }
          description={
            cancelling
              ? t(
                  'order.cancelSummary',
                  '取消前已确认收款 {effective}，待审核 {pending}。',
                  {
                    effective: money(
                      base.effectivePaymentAmount ?? 0,
                      base.currency,
                    ),
                    pending: money(
                      base.pendingPaymentAmount ?? 0,
                      base.currency,
                    ),
                  },
                )
              : undefined
          }
        />
        {cancelling ? (
          <Field label={t('order.cancelReason', '取消原因')} required>
            {(id) => (
              <Input.TextArea
                id={id}
                autoFocus
                rows={3}
                maxLength={1024}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
          </Field>
        ) : (
          <>
            <Field label={t('order.orderNote', '订单备注')}>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={3}
                  maxLength={1024}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                />
              )}
            </Field>
            {lines.map((line, index) => (
              <Field
                key={line.id}
                label={`${index + 1}. ${line.name} · ${t('order.lineRemark', '行备注')}`}
              >
                {(id) => (
                  <Input.TextArea
                    id={id}
                    rows={2}
                    maxLength={1024}
                    value={line.remark}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((item) =>
                          item.id === line.id
                            ? { ...item, remark: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                )}
              </Field>
            ))}
          </>
        )}
        {error && <Alert showIcon type="error" title={error} />}
        {latest && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.orderVersionChanged',
              '订单已更新，本次保存未确认。请核对最新状态及收款汇总后再提交，当前备注和原因已保留。',
            )}
            description={
              <div className="grid gap-2">
                <p>
                  {t('order.state', '订单状态')}:{' '}
                  {t(
                    `order.${statusKey(latest.status)}`,
                    (orderZh as Record<string, string>)[
                      statusKey(latest.status)
                    ],
                  )}{' '}
                  · V{latest.version}
                </p>
                <p>
                  {t(
                    'order.cancelSummary',
                    '取消前已确认收款 {effective}，待审核 {pending}。',
                    {
                      effective: money(
                        latest.effectivePaymentAmount ?? 0,
                        latest.currency,
                      ),
                      pending: money(
                        latest.pendingPaymentAmount ?? 0,
                        latest.currency,
                      ),
                    },
                  )}
                </p>
                {!cancelling && (
                  <>
                    <p className="whitespace-pre-wrap">
                      {t('order.orderNote', '订单备注')} ·{' '}
                      {t('order.afterChange', '变更后')}: {latest.remark || '—'}
                    </p>
                    {latest.items?.map((line) => (
                      <p key={line.id} className="whitespace-pre-wrap">
                        {lineName(line)} · {t('order.lineRemark', '行备注')}:{' '}
                        {line.remark || '—'}
                      </p>
                    ))}
                  </>
                )}
              </div>
            }
            action={
              <Button
                onClick={() => {
                  setBase(latest);
                  setLatest(undefined);
                  setError(undefined);
                }}
              >
                {t('order.confirmLatestVersion', '已核对最新资料')}
              </Button>
            }
          />
        )}
      </div>
    </Modal>
  );
}
