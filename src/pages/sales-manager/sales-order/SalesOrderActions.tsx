import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useModel } from '@umijs/max';
import { Alert, App, Button, Dropdown, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { ReviewModal } from '@/pages/finance-manager/sales-order-payment';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { listCostItemOptions } from '@/services/finance/costItem';
import { listPaymentAccountOptions } from '@/services/finance/paymentAccount';
import { getCompletion } from '@/services/finance/salesOrderFinance';
import { listOrderPayments } from '@/services/finance/salesOrderPayment';
import {
  cancelOrder,
  getOrder,
  updateOrderRemarks,
} from '@/services/sales/salesOrder';
import {
  errorMessage,
  Field,
  money,
  Paginator,
  QueryStatus,
} from '../shared/ui';
import SalesOrderCompletionModal from './SalesOrderCompletionModal';
import SalesOrderCostModal from './SalesOrderCostModal';
import SalesOrderPaymentModal from './SalesOrderPaymentModal';
import SalesOrderPostingModal from './SalesOrderPostingModal';
import SalesOrderRevisionModal from './SalesOrderRevisionModal';
import {
  lineName,
  orderDetailPath,
  paymentCategoryKey,
  statusKey,
  useOrderText,
} from './shared';

type Operation =
  | 'payment'
  | 'review'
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
}: {
  order: Sales.Order;
  detail?: boolean;
  onSaved?: () => void;
}) {
  const t = useOrderText();
  const permissions = useOrderPermissions();
  const client = useQueryClient();
  const [operation, setOperation] = useState<Operation>();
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
  const actions: {
    key: Operation | 'detail';
    label: string;
    danger?: boolean;
    run: () => void;
  }[] = [];
  if (!detail)
    actions.push({
      key: 'detail',
      label: t('view'),
      run: () => history.push(orderDetailPath(order.id)),
    });
  const add = (
    key: Operation,
    label: Parameters<typeof t>[0],
    danger = false,
  ) =>
    actions.push({
      key,
      label: t(label),
      danger,
      run: () => setOperation(key),
    });
  // 优先核对待审收款；收齐但尚有待审时不提供完结主操作。
  if (open && permissions.review && (order.pendingPaymentAmount ?? 0) > 0)
    add('review', 'reviewPayments');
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
  const visible =
    actions.length > 3 ? actions.slice(0, detail ? 1 : 2) : actions;
  const more = actions.slice(visible.length);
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
      ].map((key) => client.invalidateQueries({ queryKey: [key] })),
    );
    onSaved?.();
    restoreFocus(true);
  };
  return (
    <span ref={container} className="inline-flex flex-wrap items-center gap-1">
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
            {t('more')}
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
  const t = useOrderText();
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
        title={t('orderDetail')}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('close')}</Button>}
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
  if (operation === 'review')
    return <OrderReviews order={order} onClose={onClose} onSaved={onSaved} />;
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
          title={t('reviseBeforePosting')}
          onCancel={onClose}
          footer={<Button onClick={onClose}>{t('close')}</Button>}
        >
          <Alert
            showIcon
            type="warning"
            title={t(
              completion.data?.postingStatus === 'POSTED'
                ? 'revisionLockedPosted'
                : completion.data?.postingStatus === 'LEGACY'
                  ? 'revisionLockedLegacy'
                  : 'orderNoLongerOpen',
            )}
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
        title={t('orderDetail')}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('close')}</Button>}
      >
        <Alert showIcon type="warning" title={t('orderNoLongerOpen')} />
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
  const t = useOrderText();
  const { modal, message } = App.useApp();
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
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);
  const close = () => {
    if (busy) return;
    const leave = () => {
      allowNavigation();
      onClose();
    };
    if (dirty)
      modal.confirm({
        title: t('discardDraft'),
        content: t('discardDraftHint'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: leave,
      });
    else leave();
  };
  const save = async () => {
    if (inFlight.current || latest) return;
    if (cancelling && !reason.trim()) {
      setError(t('cancelReasonRequired'));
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
      message.success(t(cancelling ? 'orderCancelled' : 'remarksSaved'));
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause, t('saveFailed')));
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
      title={t(cancelling ? 'cancelOrder' : 'maintainRemarks')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close}>{t('cancel')}</Button>
          <Button
            type="primary"
            danger={cancelling}
            loading={busy}
            disabled={
              Boolean(latest) ||
              (cancelling &&
                (base.status === 'CANCELLED' || base.status === 'COMPLETED'))
            }
            onClick={() => void save()}
          >
            {t(cancelling ? 'confirmCancelOrder' : 'saveRemarks')}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4" inert={busy}>
        <Alert
          showIcon
          type={cancelling ? 'warning' : 'info'}
          title={t(cancelling ? 'cancelNotice' : 'remarksNotice')}
          description={
            cancelling
              ? t('cancelSummary', {
                  effective: money(
                    base.effectivePaymentAmount ?? 0,
                    base.currency,
                  ),
                  pending: money(base.pendingPaymentAmount ?? 0, base.currency),
                })
              : undefined
          }
        />
        {cancelling ? (
          <Field label={t('cancelReason')} required>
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
            <Field label={t('orderNote')}>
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
                label={`${index + 1}. ${line.name} · ${t('lineRemark')}`}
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
            title={t('orderVersionChanged')}
            description={
              <div className="grid gap-2">
                <p>
                  {t('state')}: {t(statusKey(latest.status))} · V
                  {latest.version}
                </p>
                <p>
                  {t('cancelSummary', {
                    effective: money(
                      latest.effectivePaymentAmount ?? 0,
                      latest.currency,
                    ),
                    pending: money(
                      latest.pendingPaymentAmount ?? 0,
                      latest.currency,
                    ),
                  })}
                </p>
                {!cancelling && (
                  <>
                    <p className="whitespace-pre-wrap">
                      {t('orderNote')} · {t('afterChange')}:{' '}
                      {latest.remark || '—'}
                    </p>
                    {latest.items?.map((line) => (
                      <p key={line.id} className="whitespace-pre-wrap">
                        {lineName(line)} · {t('lineRemark')}:{' '}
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
                {t('confirmLatestVersion')}
              </Button>
            }
          />
        )}
      </div>
    </Modal>
  );
}

function OrderReviews({
  order,
  onClose,
  onSaved,
}: {
  order: Sales.Order;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useOrderText();
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<string>();
  const query = useQuery({
    queryKey: ['order-payments', order.id, page],
    queryFn: () => listOrderPayments(order.id, page),
    retry: false,
  });
  return (
    <>
      <Modal
        open
        title={t('reviewPayments')}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('close')}</Button>}
      >
        {query.isPending || query.isError ? (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        ) : (
          <div className="grid gap-3">
            {query.data.records.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  {t(paymentCategoryKey(payment.category))} ·{' '}
                  {money(payment.amount, order.currency)}
                </span>
                <Button onClick={() => setOpened(payment.id)}>
                  {t(payment.status === 'PENDING' ? 'reviewPayments' : 'view')}
                </Button>
              </div>
            ))}
            <Paginator
              page={page}
              total={query.data.total}
              onChange={setPage}
            />
          </div>
        )}
      </Modal>
      {opened && (
        <ReviewModal
          id={opened}
          canReview
          onClose={() => setOpened(undefined)}
          onSaved={onSaved}
        />
      )}
    </>
  );
}
