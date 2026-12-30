import { DownOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useModel } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  Dropdown,
  Input,
  type MenuProps,
  Modal,
  Tooltip,
} from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import orderZh from '@/locales/zh-CN/order';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import PaymentReviewModal from '@/pages/finance-manager/sales-order-payment/PaymentReviewModal';
import PurchaseOrderFormModal from '@/pages/purchase-manager/purchase-order/PurchaseOrderFormModal';
import { listCostItemOptions } from '@/services/finance/costItem';
import { listPaymentAccountOptions } from '@/services/finance/paymentAccount';
import { getCompletion } from '@/services/finance/salesOrderFinance';
import {
  listOrderPayments,
  listPendingOrderPayments,
} from '@/services/finance/salesOrderPayment';
import {
  cancelOrder,
  getOrder,
  updateOrderRemarks,
} from '@/services/sales/salesOrder';
import { money } from '@/utils/money';
import { rateToFold } from '../shared/model';
import {
  errorMessage,
  Field,
  QueryStatus,
  splitRowActions,
} from '../shared/ui';
import { canCompleteOrder } from './completionShared';
import SalesOrderCompletionModal from './SalesOrderCompletionModal';
import SalesOrderCostModal from './SalesOrderCostModal';
import SalesOrderPaymentModal from './SalesOrderPaymentModal';
import SalesOrderPostingModal from './SalesOrderPostingModal';
import SalesOrderRevisionModal from './SalesOrderRevisionModal';
import {
  lineName,
  lineSpec,
  lineUnit,
  orderDetailPath,
  orderMoney,
  statusKey,
  type TextKey,
} from './shared';
import { orderModalStyles, useOrderStyles } from './style';

type Operation =
  | 'payment'
  | 'purchase'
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
    finance,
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
    purchase: role !== 'AGENT' && has('purchase-manager:purchase-order:create'),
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
  paymentCount,
  pendingPaymentId,
  eligibility,
  eligibilityLoading = false,
  eligibilityError = false,
  onSaved,
  onShowPayments,
}: {
  order: Sales.Order;
  detail?: boolean;
  paymentCount?: number;
  pendingPaymentId?: Finance.Id;
  eligibility?: Finance.OrderCompletionEligibility;
  eligibilityLoading?: boolean;
  eligibilityError?: boolean;
  onSaved?: () => void;
  onShowPayments?: () => void;
}) {
  const t = useI18n();
  const { styles: orderStyles } = useOrderStyles();
  const permissions = useOrderPermissions();
  const client = useQueryClient();
  const refreshFinance = useFinanceRefresh();
  const [moreOpen, setMoreOpen] = useState(false);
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
    enabled: !detail && needsPendingCheck,
    retry: false,
  });
  const pendingPayments = pendingQuery.data;
  const actions: {
    key: Operation | 'detail' | 'review';
    label: string;
    danger?: boolean;
    primary?: boolean;
    disabled?: boolean;
    disabledReason?: string;
    run: () => void;
  }[] = [];
  if (!detail)
    actions.push({
      key: 'detail',
      label: t('order.rowDetail', '详情'),
      run: () => history.push(orderDetailPath(order.id)),
    });
  const add = (
    key: Operation,
    label: TextKey,
    options: {
      danger?: boolean;
      primary?: boolean;
      disabled?: boolean;
      disabledReason?: string;
    } = {},
  ) =>
    actions.push({
      key,
      label: t(`order.${label}`, (orderZh as Record<string, string>)[label]),
      ...options,
      run: () => setOperation(key),
    });

  if (detail) {
    // 详情页头对齐原型直列布局（不折进“更多”）：保留既有收款与审核入口，按角色与状态裁剪。
    const count = eligibility?.pendingPaymentCount;
    if (
      open &&
      permissions.review &&
      (count != null ? count > 0 : needsPendingCheck)
    ) {
      actions.push({
        key: 'review',
        label:
          count && count > 1
            ? `${t('order.reviewPayments', '审核收款')} (${count})`
            : t('order.reviewPayments', '审核收款'),
        disabled: pendingQuery.isFetching,
        run: async () => {
          if (count === 1) {
            if (pendingPaymentId != null) {
              setReviewId(pendingPaymentId);
              return;
            }
            // 仅当唯一待审记录不在当前页时，按需查找审核所需的 ID。
            const result = await pendingQuery.refetch();
            if (result.isError) {
              setPendingErrorOpen(true);
              return;
            }
            if (result.data?.length === 1) {
              setReviewId(result.data[0].id);
              return;
            }
          }
          onShowPayments?.();
        },
      });
    }
    if (
      open &&
      permissions.pay &&
      (order.status === 'PENDING_COMPLETION' || !permissions.receipt)
    )
      add('payment', 'recordPayment');
    if (permissions.remark) add('remark', 'maintainRemarks');
    if (open && permissions.cancel)
      add('cancel', 'cancelOrder', { danger: true });
    if (open && permissions.complete) {
      const blockers = eligibility?.blockers ?? [];
      const hasPendingPay = Boolean(
        eligibility?.pendingPaymentCount || eligibility?.pendingPaymentAmount,
      );
      const isReceiving =
        order.status !== 'PENDING_COMPLETION' ||
        blockers.some((b) => b.code === 'PAYMENT_UNPAID');
      const canCompleteNow =
        !eligibilityLoading &&
        !eligibilityError &&
        canCompleteOrder(order, eligibility);
      const purchaseBlockCount = new Set(
        blockers
          .filter((b) => b.type === 'PURCHASE')
          .map((b) => String(b.purchaseOrderId ?? b.purchaseNumber ?? b.code)),
      ).size;
      const firstNonPaymentBlocker = blockers.find((b) => b.type !== 'PAYMENT');
      add('complete', 'completeOrder', {
        primary: true,
        disabled: !canCompleteNow,
        disabledReason: canCompleteNow
          ? undefined
          : eligibilityLoading
            ? t('order.checkingEligibility', '正在核对完结条件…')
            : eligibilityError
              ? t(
                  'order.eligibilityLoadFailed',
                  '完结资格核对失败，请重试后再执行完结。',
                )
              : hasPendingPay
                ? t(
                    'order.pendingReviewBlocksCompletion',
                    '仍有待审核收款，核对完成后才能完结。',
                  )
                : isReceiving
                  ? t(
                      'order.completeDisabledUncollected',
                      '同币种生效收款达到含税订单应收后，方可进入财务完结。',
                    )
                  : purchaseBlockCount > 0
                    ? t(
                        'order.completeDisabledPurchases',
                        '尚有 {count} 张关联采购未完成闭环，全部闭环后才可完结。',
                        { count: purchaseBlockCount },
                      )
                    : firstNonPaymentBlocker?.message ||
                      t(
                        'order.completeDisabledByEligibility',
                        '尚有未满足的完结条件，请逐项核对后再执行完结。',
                      ),
      });
    }
    if (order.status === 'COMPLETED') {
      const pendingPosting = order.postingStatus === 'PENDING_POSTING';
      const retry =
        Boolean(order.canRetryPosting) || Boolean(order.hasPostingFailure);
      if (pendingPosting && permissions.post && order.canPost)
        add('post', retry ? 'retryPosting' : 'manualPost', { primary: true });
      if (
        !pendingPosting &&
        order.postingStatus &&
        (permissions.costRead || permissions.postingQuery)
      )
        add(
          'result',
          order.postingStatus === 'LEGACY'
            ? 'viewCompletionResult'
            : 'postingResult',
        );
    }
  } else {
    // 列表行操作保留既有两项直列 + 更多规则。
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
    if (open && permissions.purchase) add('purchase', 'rowPurchase');
    if (order.status === 'COMPLETED') {
      const pendingPosting = order.postingStatus === 'PENDING_POSTING';
      const retry =
        Boolean(order.canRetryPosting) || Boolean(order.hasPostingFailure);
      if (pendingPosting && permissions.post && order.canPost)
        add('post', retry ? 'rowRetryPosting' : 'manualPost');
      if (pendingPosting && permissions.revise && order.canRevise)
        add('revise', 'rowRevise');
      if (order.postingStatus)
        add(
          'result',
          order.postingStatus === 'LEGACY'
            ? 'viewCompletionResult'
            : 'postingResult',
        );
    }
    if (permissions.remark) add('remark', 'maintainRemarks');
    if (open && permissions.cancel)
      add('cancel', 'cancelOrder', { danger: true });
  }
  const { visible, more } = detail
    ? { visible: actions, more: [] }
    : splitRowActions(actions, 2);
  const moreLabel = t('order.rowMore', '更多操作 · {number}', {
    number: order.orderNumber,
  });
  const menuItems: MenuProps['items'] = more.map((action) => ({
    key: action.key,
    label: action.label,
    danger: action.danger,
    onClick: () => {
      returnFocus.current = moreTrigger.current;
      action.run();
    },
  }));
  const dangerIndex = more.findIndex((action) => action.danger);
  if (dangerIndex > 0) menuItems.splice(dangerIndex, 0, { type: 'divider' });

  const saved = async () => {
    setOperation(undefined);
    if (operation === 'purchase') {
      await Promise.all([
        refreshFinance(['purchase']),
        client.invalidateQueries({ queryKey: ['orders'] }),
        client.invalidateQueries({ queryKey: ['order-stat'] }),
      ]);
      restoreFocus(true);
      return;
    }
    await Promise.all(
      [
        'orders',
        'order-stat',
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
      className={`inline-flex items-center ${
        detail
          ? `flex-wrap gap-2 ${orderStyles.detailActions}`
          : orderStyles.rowActions
      }`}
    >
      {visible.map((action) => {
        const button = (
          <Button
            key={action.key}
            type={detail ? (action.primary ? 'primary' : 'default') : 'link'}
            size={detail ? 'middle' : 'small'}
            danger={action.danger}
            disabled={action.disabled}
            onClick={(event) => {
              returnFocus.current = event.currentTarget;
              action.run();
            }}
          >
            {action.label}
          </Button>
        );
        return action.disabled && action.disabledReason ? (
          <Tooltip key={action.key} title={action.disabledReason}>
            <span className="inline-flex">{button}</span>
          </Tooltip>
        ) : (
          button
        );
      })}
      {more.length > 0 && (
        <Dropdown
          autoFocus
          placement="bottomRight"
          trigger={['click']}
          onOpenChange={setMoreOpen}
          menu={{
            'aria-label': moreLabel,
            className: orderStyles.rowMenu,
            items: menuItems,
            onKeyDown: (event) => {
              // Menu 已处理回车，阻止浏览器再次点击刚获焦的弹窗关闭按钮。
              if (event.key === 'Enter') event.preventDefault();
              if (event.key === 'Escape') moreTrigger.current?.focus();
            },
          }}
        >
          <Button
            ref={moreTrigger}
            type="link"
            size="small"
            aria-label={moreLabel}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            icon={<DownOutlined aria-hidden="true" />}
            iconPlacement="end"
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
          isFinance={permissions.finance}
          paymentCount={paymentCount}
          onClose={() => {
            setOperation(undefined);
            restoreFocus();
          }}
          onSaved={saved}
        />
      )}
      {reviewId && (
        <PaymentReviewModal
          id={reviewId}
          order={order}
          canReview
          onClose={() => {
            setReviewId(undefined);
            restoreFocus();
          }}
          onSaved={() => {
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
  isFinance,
  paymentCount,
  onClose,
  onSaved,
}: {
  id: Sales.Id;
  operation: Operation;
  isFinance?: boolean;
  paymentCount?: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { styles: orderStyles } = useOrderStyles();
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
        className={orderStyles.orderModal}
        styles={orderModalStyles}
        closeIcon={<span>{t('order.close', '关闭')}</span>}
        width={operation === 'complete' ? 880 : 680}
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
        paymentCount={paymentCount}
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
      operation === 'purchase' ||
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
  if (operation === 'purchase')
    return (
      <PurchaseOrderFormModal
        mode="create"
        presetOrder={order}
        onCancel={onClose}
        onSaved={onSaved}
      />
    );
  if (operation === 'payment')
    return (
      <SalesOrderPaymentModal
        order={order}
        accounts={accounts.data ?? []}
        isFinance={isFinance}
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

export function MaintenanceModal({
  order,
  operation,
  paymentCount,
  onClose,
  onSaved,
}: {
  order: Sales.Order;
  operation: 'cancel' | 'remark';
  paymentCount?: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles: orderStyles } = useOrderStyles();
  const { message } = App.useApp();
  const [base, setBase] = useState(order);
  const [reason, setReason] = useState('');
  const [remark, setRemark] = useState(order.remark ?? '');
  const [lines, setLines] = useState(
    (order.items ?? []).flatMap((line) =>
      line.id
        ? [
            {
              id: line.id,
              remark: line.remark ?? '',
              name: lineName(line),
              spec: lineSpec(line),
              quantity: line.quantity,
              unit: lineUnit(line),
              discountRate: line.discountRate,
              discountedAmount: line.discountedAmount,
              dealAmount: line.lineAmount ?? line.originalAmount,
            },
          ]
        : [],
    ),
  );
  const [error, setError] = useState<string>();
  const [latest, setLatest] = useState<Sales.Order>();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const cancelling = operation === 'cancel';
  const paymentsCountQuery = useQuery({
    queryKey: ['order-cancel-payment-count', base.id],
    queryFn: () => listOrderPayments(base.id, 1, 1),
    enabled:
      cancelling &&
      paymentCount === undefined &&
      typeof listOrderPayments === 'function',
    retry: false,
  });
  const resolvedPaymentCount = paymentCount ?? paymentsCountQuery.data?.total;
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
  const currentStatusText = t(
    `order.${statusKey(base.status)}`,
    (orderZh as Record<string, string>)[statusKey(base.status)],
  );
  const modalTitle = cancelling
    ? base.orderNumber
      ? `${t('order.cancelOrder', '取消订单')} · ${base.orderNumber}`
      : t('order.cancelOrder', '取消订单')
    : base.orderNumber
      ? `${t('order.maintainOrderAndLineRemarks', '维护订单与行备注')} · ${base.orderNumber}`
      : t('order.maintainOrderAndLineRemarks', '维护订单与行备注');
  return (
    <Modal
      open
      className={orderStyles.orderModal}
      styles={orderModalStyles}
      closeIcon={<span>{t('order.close', '关闭')}</span>}
      width="min(680px, calc(100vw - 32px))"
      title={modalTitle}
      onCancel={close}
      onOk={() => void save()}
      okText={
        cancelling
          ? t('order.confirmCancelOrder', '确认永久取消订单')
          : t('order.saveRemarks', '保存备注修改')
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
        {cancelling ? (
          <div className={orderStyles.cancelBanner} role="alert">
            <strong>
              {t('order.cancelPermanentTitle', '取消后永久不可恢复')}
            </strong>
            <p>
              {resolvedPaymentCount != null
                ? t(
                    'order.cancelBannerDescWithCount',
                    '本单当前状态：{status}。取消后将同步作废本单全部 {count} 笔销售收款（取消前有效 {effective}，待审 {pending}），保留取消前金额、状态、凭证及审核历史，不生成退款、公司资金冲销或提成。',
                    {
                      status: currentStatusText,
                      count: resolvedPaymentCount,
                      effective: orderMoney(
                        base.effectivePaymentAmount,
                        base.currency,
                      ),
                      pending: orderMoney(
                        base.pendingPaymentAmount,
                        base.currency,
                      ),
                    },
                  )
                : t(
                    'order.cancelBannerDesc',
                    '本单当前状态：{status}。取消后将同步作废本单全部销售收款（取消前有效 {effective}，待审 {pending}），保留取消前金额、状态、凭证及审核历史，不生成退款、公司资金冲销或提成。',
                    {
                      status: currentStatusText,
                      effective: orderMoney(
                        base.effectivePaymentAmount,
                        base.currency,
                      ),
                      pending: orderMoney(
                        base.pendingPaymentAmount,
                        base.currency,
                      ),
                    },
                  )}
            </p>
            <small>
              {base.quotationNumber
                ? t(
                    'order.cancelQuoteAndPurchaseHint',
                    '原报价 {quote} 将保持锁定；如需重新交易请在报价页点击「生成新报价」。关联采购单将保持独立继续执行，不自动暂停或作废。',
                    { quote: base.quotationNumber },
                  )
                : t(
                    'order.cancelPurchaseHint',
                    '关联采购单将保持独立继续执行，不自动暂停或作废，后续可在采购详情显式解除关联。',
                  )}
            </small>
          </div>
        ) : (
          <div className={orderStyles.detailNotice} role="note">
            {t(
              'order.remarksModalNotice',
              '当前订单状态：{status}。正式商品、SKU、快照、规格、数量、单价、币种、优惠、金额、付款及税金条件均已锁定；备注修改仅留痕记录前后值，不改变业务状态或财务结果。',
              { status: currentStatusText },
            )}
          </div>
        )}
        {cancelling ? (
          <Field label={t('order.cancelReason', '取消原因')} required>
            {(id) => (
              <Input.TextArea
                id={id}
                autoFocus
                rows={3}
                maxLength={1024}
                placeholder={t(
                  'order.cancelReasonPlaceholder',
                  '请说明订单取消的具体业务原因（必填，不能仅填空格）',
                )}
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
                  placeholder={t(
                    'order.orderNoteModalPlaceholder',
                    '补充整单说明（选填，最多 1024 字）',
                  )}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                />
              )}
            </Field>
            {lines.length > 0 && (
              <div className={orderStyles.noteRows}>
                {lines.map((line, index) => {
                  const rowDiscount =
                    line.discountRate != null
                      ? t('order.foldShort', '{value} 折', {
                          value: rateToFold(String(line.discountRate)),
                        })
                      : line.discountedAmount != null
                        ? money(line.discountedAmount, base.currency)
                        : undefined;
                  return (
                    <div key={line.id} className={orderStyles.noteRow}>
                      <div className={orderStyles.noteRowMeta}>
                        <strong>
                          {t(
                            'order.lineNoteRowTitle',
                            '第 {index} 行 · {name}',
                            {
                              index: index + 1,
                              name: line.name || '—',
                            },
                          )}
                        </strong>
                        <small>
                          {line.spec || t('order.noSpec', '无规格')} ·{' '}
                          {t('order.quantity', '数量')} {line.quantity}{' '}
                          {line.unit || ''}
                          {rowDiscount
                            ? ` · ${t('order.lineDiscountLabel', '行优惠')} ${rowDiscount}`
                            : ''}
                          {line.dealAmount != null
                            ? ` · ${t('order.dealAmount', '成交金额')} ${money(line.dealAmount, base.currency)}`
                            : ''}
                        </small>
                      </div>
                      <Field
                        label={`${index + 1}. ${line.name} · ${t('order.lineRemark', '行备注')}`}
                      >
                        {(id) => (
                          <Input.TextArea
                            id={id}
                            rows={2}
                            maxLength={1024}
                            placeholder={t(
                              'order.lineNotePlaceholder',
                              '补充本行说明（选填）',
                            )}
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
                    </div>
                  );
                })}
              </div>
            )}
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
                      effective: orderMoney(
                        latest.effectivePaymentAmount,
                        latest.currency,
                      ),
                      pending: orderMoney(
                        latest.pendingPaymentAmount,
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
