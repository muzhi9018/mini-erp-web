import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  history,
  Link,
  useAccess,
  useIntl,
  useModel,
  useParams,
} from '@umijs/max';
import { Alert, Button, Modal, Select } from 'antd';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import WorkspaceTabs from '@/components/WorkspaceTabs';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import {
  consumeOrderDetailReturn,
  rememberOrderDetailReturn,
} from '@/models/orderFilters';
import { payoutRoleLabel } from '@/pages/finance-manager/payouts/shared';
import PaymentReviewModal from '@/pages/finance-manager/sales-order-payment/PaymentReviewModal';
import ProviderRefundModal from '@/pages/finance-manager/sales-order-payment/ProviderRefundModal';
import { centsText, toCents } from '@/pages/finance-manager/shared';
import { purchaseDetailPath } from '@/pages/purchase-manager/shared/ui';
import { listCostItemOptions } from '@/services/finance/costItem';
import { listPaymentAccountOptions } from '@/services/finance/paymentAccount';
import {
  getCompletion,
  getCompletionEligibility,
  listOrderCosts,
} from '@/services/finance/salesOrderFinance';
import {
  listOrderPayments,
  listProviderRefunds,
} from '@/services/finance/salesOrderPayment';
import { getOrderPurchaseSummary } from '@/services/purchase/purchaseOrder';
import { getOrder, listOrderChanges } from '@/services/sales/salesOrder';
import { money } from '@/utils/money';
import { rateToFold, scaled, trimDecimal } from '../../shared/model';
import { useStyles } from '../../shared/style';
import { dateText, QueryStatus } from '../../shared/ui';
import { orderCostTotals } from '../completionShared';
import { summarizeOrderAmounts } from '../model';
import SalesOrderActions, {
  MaintenanceModal,
  useOrderPermissions,
} from '../SalesOrderActions';
import SalesOrderCompletionPanel from '../SalesOrderCompletionPanel';
import SalesOrderCostModal from '../SalesOrderCostModal';
import SalesOrderHistory from '../SalesOrderHistory';
import SalesOrderPaymentModal from '../SalesOrderPaymentModal';
import SalesOrderPurchasePanel from '../SalesOrderPurchasePanel';
import {
  orderCny,
  orderMoney,
  orderPath,
  PaymentStatusTag,
  paymentCategoryKey,
  paymentMethodKey,
  statusKey,
  Thumbnail,
} from '../shared';
import { useOrderStyles } from '../style';
import { DetailEmpty, DetailPanel, formatOrderStatusText } from './DetailPanel';
import { SalesOrderBasicInfo } from './SalesOrderBasicInfo';

const legacyTabs: Record<string, string> = {
  completion: 'closing',
  problems: 'closing',
  history: 'closing',
  receipts: 'payments',
};
const mainTabs = ['goods', 'payments', 'costs', 'purchases', 'closing'];
function normalizeTab(raw: string | null) {
  if (!raw) return 'goods';
  if (legacyTabs[raw]) return legacyTabs[raw];
  return mainTabs.includes(raw) ? raw : 'goods';
}

export default function OrderDetail() {
  const intl = useIntl();
  const t = useI18n();
  const permissions = useOrderPermissions();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
  const client = useQueryClient();
  const { id = '' } = useParams<{ id: string }>();
  const returnStateRef = useRef<{
    tab: string;
    purchaseOrderId?: string;
  } | null>(null);
  const [tab, setTab] = useState(() => {
    const queryTab = new URLSearchParams(window.location.search).get('tab');
    if (queryTab) return normalizeTab(queryTab);
    const saved = consumeOrderDetailReturn(id);
    if (saved) {
      returnStateRef.current = saved;
      return normalizeTab(saved.tab);
    }
    return 'goods';
  });
  const [highlightPurchaseId, setHighlightPurchaseId] = useState<
    string | undefined
  >(() => returnStateRef.current?.purchaseOrderId);
  const tabsHostRef = useRef<HTMLDivElement>(null);
  const [paymentPage, setPaymentPage] = useState(1);
  const [paying, setPaying] = useState(false);
  const [correcting, setCorrecting] = useState<Finance.SalesOrderPayment>();
  const [costing, setCosting] = useState(false);
  const [remarking, setRemarking] = useState(false);
  const [viewingPayment, setViewingPayment] =
    useState<Finance.SalesOrderPayment>();
  const [pickingRefundPayment, setPickingRefundPayment] = useState(false);
  const [selectedRefundPaymentId, setSelectedRefundPaymentId] =
    useState<string>();
  const [refundingPayment, setRefundingPayment] =
    useState<Finance.SalesOrderPayment>();

  const roleCode = initialState?.currentUser?.roleCode?.toUpperCase();
  const isAgent = roleCode === 'AGENT';
  const isFinance = ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(
    roleCode ?? '',
  );
  const canPay = permissions.pay;
  const canCost = permissions.costRead;
  const canCostCreate = permissions.cost;
  const canPurchaseQuery =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all') ||
    hasPermission('purchase-manager:purchase-order:query');
  const canOpenPurchase = hasPermission(
    'purchase-manager:purchase-order:query',
  );

  const orderQuery = useQuery({
    queryKey: ['order', id],
    queryFn: () => getOrder(id),
    enabled: Boolean(id),
    retry: false,
  });
  const order = orderQuery.data;
  const cancelled = order?.status === 'CANCELLED';

  // 先确认本单可读，避免越权或已删除订单的每个分区重复报错。
  const readable = orderQuery.isSuccess && !!order;
  const payments = useQuery({
    queryKey: ['order-payments', id, paymentPage],
    queryFn: () => listOrderPayments(id, paymentPage, 15),
    enabled: readable && permissions.receipt,
    retry: false,
  });
  const providerRefundsQuery = useQuery({
    queryKey: ['order-provider-refunds', id],
    queryFn: () => listProviderRefunds({ orderId: id }),
    enabled: readable && permissions.receipt && tab === 'payments',
    retry: false,
  });
  const orderChangesQuery = useQuery({
    queryKey: ['order-changes', id, 1],
    queryFn: () => listOrderChanges(id, 1),
    enabled: readable && (tab === 'goods' || Boolean(cancelled)),
    retry: false,
  });
  const costs = useQuery({
    queryKey: ['order-costs', id, intl.locale],
    queryFn: () => listOrderCosts(id),
    enabled: readable && canCost,
    retry: false,
  });
  const completion = useQuery({
    queryKey: ['order-completion', id, intl.locale],
    queryFn: () => getCompletion(id),
    enabled: readable && canCost,
    retry: false,
  });
  const purchaseSummaryQuery = useQuery({
    queryKey: ['order-purchase-summary', id],
    queryFn: () => getOrderPurchaseSummary(id),
    enabled: readable && canPurchaseQuery,
    retry: false,
  });
  const eligibilityQuery = useQuery({
    queryKey: ['order-completion-eligibility', id],
    queryFn: () => getCompletionEligibility(id),
    enabled:
      readable &&
      !cancelled &&
      order?.status !== 'COMPLETED' &&
      !completion.data &&
      (canCost || permissions.complete),
    retry: false,
  });
  const accounts = useQuery({
    queryKey: ['payment-account-options'],
    queryFn: listPaymentAccountOptions,
    enabled: canPay,
  });
  const costItems = useQuery({
    queryKey: ['cost-item-options'],
    queryFn: listCostItemOptions,
    enabled: canCostCreate,
  });

  useEffect(() => {
    if (tab !== 'purchases') setHighlightPurchaseId(undefined);
    const activeTabEl = tabsHostRef.current?.querySelector<HTMLElement>(
      '.ant-tabs-tab-active',
    );
    activeTabEl?.scrollIntoView?.({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [tab]);

  // 操作组件已刷新自身负责的查询，详情只需补刷关联的采购与问题单。
  const refresh = (linkedOnly = false) => {
    if (!linkedOnly) {
      client.invalidateQueries({ queryKey: ['order', id] });
      client.invalidateQueries({ queryKey: ['order-payments', id] });
      client.invalidateQueries({ queryKey: ['order-provider-refunds', id] });
      client.invalidateQueries({ queryKey: ['order-costs', id] });
      client.invalidateQueries({ queryKey: ['order-completion', id] });
      client.invalidateQueries({
        queryKey: ['order-completion-eligibility', id],
      });
      client.invalidateQueries({
        queryKey: ['order-completion-revisions', id],
      });
      client.invalidateQueries({ queryKey: ['posting-failures', id] });
      client.invalidateQueries({ queryKey: ['order-posting-result', id] });
      client.invalidateQueries({ queryKey: ['sales-commissions'] });
      client.invalidateQueries({ queryKey: ['sales-commission-stat'] });
      client.invalidateQueries({ queryKey: ['agent-commissions'] });
      client.invalidateQueries({ queryKey: ['agent-commission-stat'] });
      client.invalidateQueries({ queryKey: ['order-changes', id] });
    }
    client.invalidateQueries({ queryKey: ['order-purchase-summary', id] });
    client.invalidateQueries({ queryKey: ['order-purchase-changes', id] });
    if (!linkedOnly) {
      client.invalidateQueries({ queryKey: ['orders'] });
      client.invalidateQueries({ queryKey: ['order-stat'] });
      client.invalidateQueries({ queryKey: ['review-payments'] });
    }
    client.invalidateQueries({ queryKey: ['sales-order-problems'] });
    client.invalidateQueries({ queryKey: ['sales-order-problem'] });
    client.invalidateQueries({ queryKey: ['sales-order-problem-stat'] });
  };

  if (!order) {
    return (
      <WorkspacePage
        title={t('order.orderDetail', '订单详情')}
        actions={
          <Button onClick={() => history.push(orderPath)}>
            {t('order.back', '返回列表')}
          </Button>
        }
      >
        <QueryStatus
          pending={orderQuery.isPending}
          error={orderQuery.error}
          retry={() => orderQuery.refetch()}
        />
      </WorkspacePage>
    );
  }

  const receivable =
    order.receivableAmount ?? order.totalAmount + order.taxAmount;
  const breakdown = summarizeOrderAmounts(order);
  const originalCents = toCents(breakdown.original) ?? 0n;
  const saleCents = toCents(breakdown.sale) ?? 0n;
  const totalSavedCents =
    originalCents > saleCents ? originalCents - saleCents : 0n;
  const orderDiscountTag =
    breakdown.discountRate != null
      ? t('order.foldShort', '{value} 折', {
          value: rateToFold(String(breakdown.discountRate)),
        })
      : breakdown.discountedAmount != null
        ? money(breakdown.discountedAmount, order.currency)
        : undefined;
  const effective = order.effectivePaymentAmount;
  const pending = eligibilityQuery.isEnabled
    ? eligibilityQuery.isSuccess
      ? eligibilityQuery.data?.pendingPaymentAmount
      : undefined
    : order.pendingPaymentAmount;
  const receivableCents = toCents(receivable) ?? 0n;
  const effectiveCents = toCents(effective) ?? 0n;
  const closed = order.status === 'COMPLETED' || Boolean(cancelled);
  const statusText = formatOrderStatusText(order, t);

  const saleStatNote =
    totalSavedCents > 0n
      ? t('order.saleDiscountSummary', '原价 {original} · 已优惠 {saved}', {
          original: money(breakdown.original, order.currency),
          saved: money(centsText(totalSavedCents), order.currency),
        })
      : `${t('order.tax', '税金')} ${orderMoney(order.taxAmount, order.currency)}`;

  const dueStatNote =
    order.invoiceType === 'NONE'
      ? t('order.taxFreeUninvoiced', '不含税 · 未开票')
      : order.invoiceType === 'TAX_RATE'
        ? t('order.withTaxRate', '含税金 {tax}（税点 {rate}%）', {
            tax: orderMoney(order.taxAmount, order.currency),
            rate: order.taxRate ?? '—',
          })
        : t('order.withTaxAmount', '含税金 {tax}（直接税额）', {
            tax: orderMoney(order.taxAmount, order.currency),
          });

  const paymentTotal = payments.data?.total;
  const differenceLabel = cancelled
    ? t('order.confirmedBeforeCancel', '取消前已确认收款')
    : effectiveCents > receivableCents
      ? t('order.overpaid', '超收金额')
      : t('order.uncollected', '未收金额');
  const differenceValue = cancelled
    ? orderMoney(order.confirmedBeforeCancel, order.currency)
    : orderMoney(
        centsText(
          effectiveCents > receivableCents
            ? effectiveCents - receivableCents
            : receivableCents - effectiveCents,
        ),
        order.currency,
      );
  const differenceNote = cancelled
    ? paymentTotal != null
      ? t('order.allReceiptsVoidedCount', '全部 {count} 笔收款已作废', {
          count: paymentTotal,
        })
      : t('order.allReceiptsVoidedNote', '订单取消后全部作废')
    : statusText;

  // 取消操作人：优先读取同一取消事件的授权记录快照，缺失再回退取消人编号。
  const cancelChange = (orderChangesQuery.data?.records ?? []).find(
    (entry) => entry.action === 'CANCEL',
  );
  const cancelActorName =
    cancelChange?.creatorName ||
    (order.cancelledBy != null ? String(order.cancelledBy) : '—');
  const cancelRoleCode = order.cancelRoleCode || cancelChange?.operatorRoleCode;
  const cancelRoleText = cancelRoleCode
    ? payoutRoleLabel(t, cancelRoleCode)
    : '';
  const cancelActorDisplay = cancelRoleText
    ? `${cancelActorName}（${cancelRoleText}）`
    : cancelActorName;

  const statusBeforeCancelText = order.statusBeforeCancel
    ? t(
        `order.${statusKey(order.statusBeforeCancel)}`,
        (orderZh as Record<string, string>)[
          statusKey(order.statusBeforeCancel)
        ],
      )
    : '—';

  // 取消前的历史状态仅在收款记录完整时汇总。
  const allPaymentsLoaded =
    cancelled &&
    payments.data != null &&
    payments.data.records.length === payments.data.total;
  const pendingBeforeCancelCents = allPaymentsLoaded
    ? payments.data.records
        .filter((p) => p.statusBeforeVoid === 'PENDING')
        .reduce((sum, p) => sum + (toCents(p.amount) ?? 0n), 0n)
    : null;
  const purchaseSummary =
    canPurchaseQuery && purchaseSummaryQuery.isSuccess
      ? purchaseSummaryQuery.data
      : undefined;
  const purchaseTabCount = purchaseSummary?.purchases?.length;

  const costTotals = costs.isSuccess ? orderCostTotals(costs.data) : undefined;

  const purchaseNumberById = new Map(
    (purchaseSummary?.purchases ?? [])
      .filter((p) => p.purchaseOrderId && p.purchaseNumber)
      .map((p) => [String(p.purchaseOrderId), p.purchaseNumber as string]),
  );

  // 汇总同单已返回的操作人/审核人姓名，避免历史快照回退展示 19 位内部主键。
  const knownUserNames: Record<string, string> = {};
  if (order.salespersonId && order.salespersonName) {
    knownUserNames[String(order.salespersonId)] = order.salespersonName;
  }
  for (const payment of payments.data?.records ?? []) {
    if (payment.createUser && payment.recorderName) {
      knownUserNames[String(payment.createUser)] = payment.recorderName;
    }
    if (payment.reviewedBy && payment.reviewerName) {
      knownUserNames[String(payment.reviewedBy)] = payment.reviewerName;
    }
  }

  const refundableEffectivePayments = (payments.data?.records ?? []).filter(
    (p) => {
      if (p.status !== 'EFFECTIVE') return false;
      const rem =
        toCents(
          p.providerRemainingRefundableAmount ??
            Math.max(0, p.amount - (p.providerRefundedAmount ?? 0)),
        ) ?? 0n;
      return rem > 0n;
    },
  );

  const openCustomerRefund = () => {
    if (refundableEffectivePayments.length === 1) {
      setRefundingPayment(refundableEffectivePayments[0]);
      return;
    }
    if (refundableEffectivePayments.length > 1) {
      setSelectedRefundPaymentId(String(refundableEffectivePayments[0].id));
      setPickingRefundPayment(true);
    }
  };

  const paymentColumns: ProColumns<Finance.SalesOrderPayment>[] = [
    {
      title: t('order.paymentCategory', '收款分类'),
      key: 'category',
      render: (_, payment) =>
        t(
          `order.${paymentCategoryKey(payment.category)}`,
          (orderZh as Record<string, string>)[
            paymentCategoryKey(payment.category)
          ],
        ),
    },
    {
      title: t('order.amount', '金额'),
      key: 'amount',
      align: 'right',
      render: (_, payment) => (
        <span className="font-semibold tabular-nums whitespace-nowrap">
          {orderMoney(payment.amount, order.currency)}
        </span>
      ),
    },
    {
      title: t('order.account', '收款账户'),
      key: 'account',
      render: (_, payment) => (
        <>
          {payment.accountTitle}
          <div className={styles.muted}>{payment.accountNo}</div>
        </>
      ),
    },
    {
      title: t('order.paymentSource', '来源 / 录入人'),
      key: 'source',
      render: (_, payment) => (
        <>
          {payment.source === 'FINANCE'
            ? t('order.paymentSourceFinance', '财务直接录入')
            : t('order.paymentSourceSales', '销售提交')}
          <div className={styles.muted}>{payment.recorderName || '—'}</div>
        </>
      ),
    },
    {
      title: t('order.paymentStatusVersion', '状态 / 版本'),
      key: 'status',
      render: (_, payment) => (
        <>
          <PaymentStatusTag status={payment.status} />
          <div className={styles.muted}>
            {payment.status === 'VOIDED'
              ? payment.statusBeforeVoid
                ? t('order.voidedBeforeShort', '取消前：{status}', {
                    status:
                      payment.statusBeforeVoid === 'EFFECTIVE'
                        ? t('order.paymentEffective', '已生效')
                        : payment.statusBeforeVoid === 'REJECTED'
                          ? t('order.paymentRejected', '已驳回')
                          : t('order.paymentPending', '待审核'),
                  })
                : t('order.orderStatusCancelled', '订单已取消')
              : `V${payment.version}`}
          </div>
          {payment.status === 'EFFECTIVE' &&
            (toCents(payment.providerRefundedAmount ?? 0) ?? 0n) > 0n && (
              <div className="mt-1 text-xs tabular-nums text-[var(--ant-color-warning-text-active)]">
                {t('finance.providerRefundInlineTag', '服务商侧已退 {amount}', {
                  amount: orderMoney(
                    payment.providerRefundedAmount,
                    order.currency,
                  ),
                })}
              </div>
            )}
          {payment.rejectReason && (
            <div className={styles.muted}>{payment.rejectReason}</div>
          )}
        </>
      ),
    },
    {
      title: t('order.paidAt', '收款时间'),
      key: 'paidAt',
      render: (_, payment) => (
        <span className={styles.muted}>{dateText(payment.paidAt)}</span>
      ),
    },
    {
      title: t('order.actions', '操作'),
      key: 'actions',
      valueType: 'option',
      render: (_, payment) => (
        <div className={styles.listRowActions}>
          <Button
            type="link"
            size="small"
            onClick={() => setViewingPayment(payment)}
          >
            {permissions.review && payment.status === 'PENDING' && !closed
              ? t('order.auditAction', '审核')
              : permissions.review &&
                  payment.status === 'EFFECTIVE' &&
                  (toCents(payment.providerRemainingRefundableAmount ?? 0) ??
                    0n) > 0n
                ? t('finance.providerRefundViewOrRecord', '查看 / 核对退款')
                : t('order.view', '查看详情')}
          </Button>
          {canPay &&
            !closed &&
            (payment.status === 'PENDING' ||
              (permissions.sales &&
                String(payment.createUser) === String(permissions.userId) &&
                payment.source === 'SALESPERSON' &&
                payment.status === 'REJECTED')) && (
              <Button
                type="link"
                size="small"
                onClick={() => {
                  setCorrecting(payment);
                }}
              >
                {payment.status === 'PENDING'
                  ? t('order.editPendingPayment', '修改待审收款')
                  : t('order.correctPayment', '补正重提')}
              </Button>
            )}
        </div>
      ),
    },
  ];

  const providerRefundColumns: ProColumns<
    NonNullable<typeof providerRefundsQuery.data>[number]
  >[] = [
    {
      title: t('order.refundCheckNo', '核对编号'),
      key: 'id',
      render: (_, ref) => (
        <span className="font-mono text-xs whitespace-nowrap">{ref.id}</span>
      ),
    },
    {
      title: t('order.refundOriginalPayment', '关联原收款'),
      key: 'paymentId',
      render: (_, ref) => (
        <div className="text-xs">
          <div className="font-mono">
            {ref.paymentId}
            {ref.paymentCategory
              ? ` · ${t(
                  `order.${paymentCategoryKey(ref.paymentCategory)}`,
                  (orderZh as Record<string, string>)[
                    paymentCategoryKey(ref.paymentCategory)
                  ],
                )}`
              : ''}
          </div>
          {ref.paymentAmount != null && (
            <div className={styles.muted}>
              {t('order.originalReceiptAmount', '原收款 {amount}', {
                amount: orderMoney(ref.paymentAmount, ref.currency),
              })}
            </div>
          )}
        </div>
      ),
    },
    {
      title: `${t('order.refundOriginalCurrencyAmount', '原币退款金额')}（${order.currency}）`,
      key: 'amount',
      align: 'right',
      render: (_, ref) => (
        <div className="whitespace-nowrap">
          <span className="font-semibold tabular-nums">
            {orderMoney(ref.amount, ref.currency)}
          </span>
          <div className={styles.muted}>
            {t('order.noCompanyCnyLedger', '无公司 CNY 流水')}
          </div>
        </div>
      ),
    },
    {
      title: t('finance.providerRefundTimeLabel', '服务商侧实际退款时间'),
      key: 'refundedAt',
      render: (_, ref) => (
        <span className="whitespace-nowrap text-xs tabular-nums">
          {dateText(ref.refundedAt)}
        </span>
      ),
    },
    {
      title: t('finance.account', '收款账户'),
      key: 'account',
      render: (_, ref) => (
        <div className="text-xs">
          <div>{ref.accountTitle || '—'}</div>
          <div className={`${styles.muted} font-mono`}>
            {ref.accountNo || '—'}
          </div>
        </div>
      ),
    },
    {
      title: t('order.refundActorReason', '核对人 / 说明'),
      key: 'reason',
      render: (_, ref) => (
        <div className="text-xs whitespace-normal">
          <div>
            {ref.operatorName || '—'}
            {ref.gmtCreate ? ` · ${dateText(ref.gmtCreate)}` : ''}
          </div>
          <div className={styles.muted}>
            {ref.reason}
            {ref.remark ? `（${ref.remark}）` : ''}
          </div>
        </div>
      ),
    },
  ];

  const costColumns: ProColumns<Finance.SalesOrderCost>[] = [
    {
      title: t('order.costItem', '成本项'),
      dataIndex: 'costItemName',
      key: 'costItemName',
    },
    {
      title: t('order.costAmountCny', '金额（CNY）'),
      key: 'amount',
      align: 'right',
      render: (_, cost) => (
        <span className="font-semibold tabular-nums whitespace-nowrap">
          {orderCny(cost.amount)}
        </span>
      ),
    },
    {
      title: t('order.costSource', '来源'),
      key: 'source',
      render: (_, cost) => {
        if (cost.source !== 'PURCHASE') {
          return t('order.costSourceManual', '人工录入');
        }
        const poNo = cost.purchaseOrderId
          ? purchaseNumberById.get(String(cost.purchaseOrderId))
          : undefined;
        if (poNo && cost.purchaseOrderId && canOpenPurchase) {
          return (
            <Link
              className="font-mono"
              to={purchaseDetailPath(cost.purchaseOrderId)}
              onClick={() =>
                rememberOrderDetailReturn({
                  orderId: String(order.id),
                  tab: 'costs',
                })
              }
            >
              {poNo}
            </Link>
          );
        }
        if (poNo) return <span className="font-mono">{poNo}</span>;
        return t('order.costSourcePurchase', '采购归集');
      },
    },
    {
      title: t('order.occurredAt', '发生时间'),
      key: 'occurredAt',
      render: (_, cost) => (
        <span className={styles.muted}>{dateText(cost.occurredAt)}</span>
      ),
    },
    {
      title: t('order.costRecorder', '记录人 / 备注'),
      key: 'recorder',
      render: (_, cost) => (
        <>
          {cost.creatorName || '—'}
          {cost.remark && (
            <div className={`${styles.muted} whitespace-normal`}>
              {cost.remark}
            </div>
          )}
        </>
      ),
    },
  ];

  const remarkLogs = (orderChangesQuery.data?.records ?? []).filter(
    (entry) => entry.action === 'UPDATE_REMARK',
  );
  const remarkLogColumns: ProColumns<Sales.OrderChange>[] = [
    {
      title: t('order.remarkLogTime', '修改时间'),
      key: 'gmtCreate',
      width: 170,
      render: (_, entry) => (
        <span className="whitespace-nowrap">{dateText(entry.gmtCreate)}</span>
      ),
    },
    {
      title: t('order.remarkLogOperator', '操作人 / 角色'),
      key: 'operator',
      width: 180,
      render: (_, entry) => (
        <>
          <div>{entry.creatorName || entry.createUser || '—'}</div>
          <div className={styles.muted}>
            {entry.operatorRoleCode
              ? payoutRoleLabel(t, entry.operatorRoleCode)
              : '—'}
          </div>
        </>
      ),
    },
    {
      title: t('order.remarkLogTarget', '变更对象'),
      key: 'target',
      width: 140,
      render: (_, entry) =>
        entry.targetType === 'ORDER_ITEM'
          ? t('order.lineRemark', '行备注')
          : t('order.orderNote', '订单备注'),
    },
    {
      title: t('order.remarkLogContent', '变更内容（修改前 → 修改后）'),
      key: 'content',
      render: (_, entry) => (
        <span className="whitespace-pre-wrap break-words">
          {entry.beforeRemark || '—'} → {entry.afterRemark || '—'}
        </span>
      ),
    },
  ];

  const invoiceDisplay =
    order.invoiceType === 'NONE'
      ? t('order.invoiceNone', '不开票')
      : order.invoiceType === 'TAX_RATE'
        ? t('order.invoiceRateWithPercent', '开票 · 按税金点（{rate}%）', {
            rate: order.taxRate ?? '—',
          })
        : t('order.invoiceAmount', '开票 · 直接税额');

  const customerMetadata: [string, string][] = [
    [t('order.customerName', '客户名称'), order.customerName || '—'],
    [t('order.contactName', '客户联系人'), order.contactName || '—'],
    [t('order.contactPhone', '客户联系电话'), order.contactPhone || '—'],
    [t('order.recipient', '收货人'), order.shippingRecipient || '—'],
    [t('order.recipientPhone', '收货电话'), order.shippingPhone || '—'],
    [t('order.address', '收货地址'), order.shippingAddress || '—'],
    [
      t('order.paymentMethodLabel', '付款方式'),
      t(
        `order.${paymentMethodKey(order.paymentMethod)}`,
        (orderZh as Record<string, string>)[
          paymentMethodKey(order.paymentMethod)
        ],
      ),
    ],
    [t('order.invoiceType', '开票方式'), invoiceDisplay],
    [
      t('order.orderDiscount', '整单优惠'),
      orderDiscountTag || t('order.discountNone', '无优惠'),
    ],
    [t('order.orderNote', '订单备注'), order.remark || '—'],
  ];

  const preCommissionProfitValue = cancelled
    ? t('order.profitCancelledValue', '已取消 · 不计提')
    : completion.data
      ? orderCny(completion.data.profitAmount)
      : '—';
  const preCommissionProfitNote = cancelled
    ? t('order.profitCancelledHint', '取消订单不再新增成本或提成')
    : !completion.data
      ? t('order.profitPendingHint', '财务完结后预览，入账后锁定')
      : completion.data.postingStatus === 'PENDING_POSTING'
        ? t(
            'order.profitPendingPostingHint',
            '待入账预览（入账前修订可同步调整人工成本）',
          )
        : completion.data.postingStatus === 'LEGACY'
          ? t('order.postingLegacy', '历史完结')
          : t('order.profitPostedLockedHint', '已入账锁定');

  const costPanelHint =
    order.status === 'COMPLETED' &&
    order.postingStatus === 'PENDING_POSTING' &&
    permissions.revise
      ? t(
          'order.costPendingReviseHint',
          '已完结待入账期间，如需修订人工成本请前往「完结与入账」分区使用「修订入账前数据」留痕保存。',
        )
      : t(
          'order.costPanelHint',
          '成本不代表公司付款；采购与其他成本分开汇总。',
        );

  const summaryNoticeText = cancelled
    ? pendingBeforeCancelCents != null
      ? t(
          'order.cancelledReceiptSummaryFull',
          '本单已取消，全部销售收款已统一作废（共 {count} 笔；取消前已确认收款 {confirmed}，取消前待审 {pending}）。原金额、取消前状态、凭证及审核历史完整保留，不生成退款、公司资金冲销或提成。',
          {
            count: paymentTotal ?? 0,
            confirmed: orderMoney(order.confirmedBeforeCancel, order.currency),
            pending: orderMoney(
              centsText(pendingBeforeCancelCents),
              order.currency,
            ),
          },
        )
      : t(
          'order.cancelledReceiptSummary',
          '本单已取消，全部销售收款已统一作废（共 {count} 笔；取消前已确认收款 {confirmed}）。原金额、取消前状态、凭证及审核历史完整保留，不生成退款、公司资金冲销或提成。',
          {
            count: paymentTotal ?? 0,
            confirmed: orderMoney(order.confirmedBeforeCancel, order.currency),
          },
        )
    : effectiveCents > receivableCents
      ? t(
          'order.paymentSummaryOverpaid',
          '含税应收 {receivable} · 生效 {effective} · 待审 {pending} · 超收 {diff}。待审及驳回金额不计入收齐；待审收款审批前可修改留痕，通过后锁定。',
          {
            receivable: orderMoney(receivable, order.currency),
            effective: orderMoney(order.effectivePaymentAmount, order.currency),
            pending: orderMoney(pending, order.currency),
            diff: orderMoney(
              centsText(effectiveCents - receivableCents),
              order.currency,
            ),
          },
        )
      : t(
          'order.paymentSummary',
          '含税应收 {receivable} · 生效 {effective} · 待审 {pending} · 未收 {diff}。待审及驳回金额不计入收齐；待审收款审批前可修改留痕，通过后锁定。',
          {
            receivable: orderMoney(receivable, order.currency),
            effective: orderMoney(order.effectivePaymentAmount, order.currency),
            pending: orderMoney(pending, order.currency),
            diff: orderMoney(
              centsText(receivableCents - effectiveCents),
              order.currency,
            ),
          },
        );

  return (
    <WorkspacePage
      title={order.orderNumber}
      subtitle={`${order.customerName || t('order.list.noCustomer', '未填写客户')} · ${
        order.source === 'QUOTATION'
          ? t('order.sourceQuotation', '报价转入')
          : t('order.sourceDirect', '直接创建')
      } · ${statusText}`}
      actions={
        <>
          <Button onClick={() => history.push(orderPath)}>
            {t('order.back', '返回列表')}
          </Button>
          <SalesOrderActions
            order={order}
            detail
            paymentCount={paymentTotal}
            eligibility={
              eligibilityQuery.isSuccess ? eligibilityQuery.data : undefined
            }
            eligibilityLoading={
              eligibilityQuery.isPending || eligibilityQuery.isFetching
            }
            eligibilityError={eligibilityQuery.isError}
            pendingPaymentId={
              payments.data?.records.find(
                (payment) => payment.status === 'PENDING',
              )?.id
            }
            onShowPayments={() => setTab('payments')}
            onSaved={() => refresh(true)}
          />
        </>
      }
    >
      <div className={`${styles.stack} ${orderStyles.detailActions}`}>
        {isAgent && (
          <div className={orderStyles.detailNotice} role="note">
            {t(
              'order.agentDetailReadonlyNotice',
              '代理本人只读视角（建单冻结归属：{agent}）。可查看订单明细、成本、利润及关联问题依据，不能修改、取消、录收款、审核、入账或付款。',
              { agent: order.agentName || t('order.noAgent', '无代理') },
            )}
          </div>
        )}
        {order.status === 'COMPLETED' &&
          order.postingStatus === 'PENDING_POSTING' && (
            <Alert
              showIcon
              type="info"
              title={t(
                'order.postingPendingAlert',
                '订单已完结，当前为待入账状态；尚未增加公司账户余额，也未生成正式计提。',
              )}
              description={
                completion.data
                  ? t(
                      'order.postingPendingDescription',
                      '当前版本 V{version}；计划入账时间 {planAt}，满 10 个自然日自动入账或由财务手动入账。{error}',
                      {
                        version: completion.data.version,
                        planAt: completion.data.autoPostAt
                          ? dateText(completion.data.autoPostAt)
                          : '—',
                        error:
                          completion.data.lastPostingFailure?.failureReason ??
                          '',
                      },
                    )
                  : undefined
              }
            />
          )}
        {order.status === 'COMPLETED' && order.postingStatus === 'POSTED' && (
          <div className={orderStyles.detailNotice} role="note">
            {t(
              'order.bookedNotice',
              '已完结 · 已入账（{source} · {time} · V{version}）。财务结果及正式商品已锁定，可按权限补充备注。',
              {
                source:
                  order.postingSource === 'AUTO'
                    ? t('order.postingSourceAuto', '自动入账')
                    : order.postingSource === 'MANUAL'
                      ? t('order.postingSourceManual', '手动入账')
                      : '—',
                time: order.postedAt ? dateText(order.postedAt) : '—',
                version:
                  completion.data?.version ?? order.completionVersion ?? '—',
              },
            )}
          </div>
        )}
        {order.status === 'COMPLETED' && order.postingStatus === 'LEGACY' && (
          <Alert
            showIcon
            type="info"
            title={t(
              'order.postingLegacyAlert',
              '历史完结记录只读；不参与自动入账和正式计提。',
            )}
          />
        )}
        {cancelled && (
          <div className={orderStyles.cancelBanner} role="alert">
            <strong>
              {t('order.cancelledBannerTitle', '订单已取消 · 永久不可恢复')}
            </strong>
            <p>
              {t('order.cancelReason', '取消原因')}：{order.cancelReason || '—'}
            </p>
            <small>
              {t(
                'order.cancelledBannerMeta',
                '操作人：{actor} · 取消时间：{time} · 取消前状态：{beforeStatus} · 取消前已确认收款：{confirmed} · 本单全部销售收款已作废（不生成退款或公司资金冲销），原报价保持锁定，关联采购独立跟进。',
                {
                  actor: cancelActorDisplay,
                  time: dateText(order.cancelledAt ?? ''),
                  beforeStatus: statusBeforeCancelText,
                  confirmed: orderMoney(
                    order.confirmedBeforeCancel,
                    order.currency,
                  ),
                },
              )}
            </small>
          </div>
        )}
        <section className={orderStyles.detailStats}>
          {[
            {
              label: t('order.totalSale', '总售价'),
              value: orderMoney(order.totalAmount, order.currency),
              note: saleStatNote,
            },
            {
              label: t('order.receivableTaxIncluded', '含税订单应收'),
              value: orderMoney(receivable, order.currency),
              note: dueStatNote,
            },
            {
              label: cancelled
                ? t('order.cancelledEffective', '当前有效收款')
                : t('order.effectivePaid', '生效收款'),
              value: orderMoney(order.effectivePaymentAmount, order.currency),
              note: cancelled
                ? t('order.allReceiptsVoidedNote', '订单取消后全部作废')
                : `${t('order.pendingPaid', '待审核')} ${orderMoney(pending, order.currency)}`,
            },
            {
              label: differenceLabel,
              value: differenceValue,
              note: differenceNote,
            },
          ].map((item) => (
            <div key={item.label} className={orderStyles.detailStat}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.note}</small>
            </div>
          ))}
        </section>
        <SalesOrderBasicInfo order={order} />
        <div ref={tabsHostRef}>
          <WorkspaceTabs
            className={orderStyles.detailTabs}
            activeKey={tab}
            aria-label={t('order.sections', '订单详情分区')}
            items={[
              { key: 'goods', label: t('order.goodsDetail', '商品与客户') },
              ...(permissions.receipt
                ? [
                    {
                      key: 'payments',
                      label: t('order.paymentRecords', '收款记录'),
                      count: payments.data?.total,
                    },
                  ]
                : []),
              { key: 'costs', label: t('order.costRecords', '订单成本') },
              {
                key: 'purchases',
                label: t('order.purchaseTab', '关联采购'),
                count:
                  purchaseTabCount && purchaseTabCount > 0
                    ? purchaseTabCount
                    : undefined,
              },
              { key: 'closing', label: t('order.closingTab', '完结与入账') },
            ]}
            onChange={setTab}
          />
        </div>
        {tab === 'goods' && (
          <>
            <DetailPanel
              title={`${t('order.goodsListTitle', '商品明细')} · ${order.currency}`}
              description={t(
                'order.goodsLockedDescription',
                '正式商品、SKU、快照、规格、数量、单价、币种、优惠及金额已锁定；备注维护不影响业务状态或财务结果。',
              )}
              action={
                permissions.remark ? (
                  <Button onClick={() => setRemarking(true)}>
                    {t('order.maintainRemarks', '维护备注')}
                  </Button>
                ) : undefined
              }
            >
              <GoodsTable order={order} />
              <div className={orderStyles.detailSummaryBar}>
                <div className={orderStyles.detailSummaryMeta}>
                  <strong>
                    {t('order.dealDiscountExplanation', '成交与优惠说明')}
                  </strong>
                  <p>
                    {t(
                      'order.dealSummaryLine',
                      '共 {count} 项商品 · 订单来源：{source} · 整单优惠：{discount}。',
                      {
                        count: (order.items ?? []).length,
                        source:
                          order.source === 'QUOTATION'
                            ? order.quotationNumber
                              ? t(
                                  'order.sourceQuotationWithNo',
                                  '报价转入（{number}）',
                                  { number: order.quotationNumber },
                                )
                              : t('order.sourceQuotation', '报价转入')
                            : t('order.sourceDirect', '直接创建'),
                        discount:
                          orderDiscountTag || t('order.discountNone', '无优惠'),
                      },
                    )}
                  </p>
                  <p>
                    {t(
                      'order.dealLockedExplanation',
                      '正式订单的商品快照、规格、数量、单价、币种、两级优惠与开票税金已锁定，不可通过普通编辑改写；仅订单备注与行备注可按权限维护并留痕。',
                    )}
                  </p>
                </div>
                <aside className={orderStyles.summaryCard}>
                  <header className={orderStyles.summaryHead}>
                    <strong>{t('order.amountSummary', '金额汇总')}</strong>
                    <span className={orderStyles.summaryCurrency}>
                      {order.currency}
                    </span>
                  </header>
                  <dl className={orderStyles.summaryList}>
                    {breakdown.hasDiscount && (
                      <>
                        <div>
                          <dt>{t('order.originalAmount', '商品原价')}</dt>
                          <dd>{money(breakdown.original, order.currency)}</dd>
                        </div>
                        {breakdown.hasLineDiscount && (
                          <div>
                            <dt>
                              {t('order.lineDiscountTotal', '商品行优惠')}
                            </dt>
                            <dd className={orderStyles.summaryDiscountMinus}>
                              − {money(breakdown.lineDiscount, order.currency)}
                            </dd>
                          </div>
                        )}
                        {breakdown.hasOrderDiscount && (
                          <>
                            <div>
                              <dt>
                                {t(
                                  'order.subtotalBeforeOrderDiscount',
                                  '整单优惠前',
                                )}
                              </dt>
                              <dd>
                                {money(breakdown.subtotal, order.currency)}
                              </dd>
                            </div>
                            <div>
                              <dt>
                                {t('order.orderDiscount', '整单优惠')}
                                {orderDiscountTag
                                  ? ` · ${orderDiscountTag}`
                                  : ''}
                              </dt>
                              <dd className={orderStyles.summaryDiscountMinus}>
                                −{' '}
                                {money(breakdown.orderDiscount, order.currency)}
                              </dd>
                            </div>
                          </>
                        )}
                      </>
                    )}
                    <div>
                      <dt>
                        {order.source === 'QUOTATION'
                          ? `${t('order.totalSale', '总售价')} · ${t('order.afterQuoteDiscount', '原报价优惠后')}`
                          : breakdown.hasDiscount
                            ? t(
                                'order.totalSaleAfterDiscount',
                                '总售价 · 优惠后',
                              )
                            : t('order.totalSale', '总售价')}
                      </dt>
                      <dd>{money(order.totalAmount, order.currency)}</dd>
                    </div>
                    <div>
                      <dt>
                        {t('order.tax', '税金')}
                        {order.invoiceType === 'TAX_RATE' &&
                        order.taxRate != null
                          ? ` · ${order.taxRate}%`
                          : ''}
                      </dt>
                      <dd>{money(order.taxAmount, order.currency)}</dd>
                    </div>
                    <div className={orderStyles.detailSummaryTotalRow}>
                      <dt>{t('order.receivable', '订单应收')}</dt>
                      <dd>{money(receivable, order.currency)}</dd>
                    </div>
                  </dl>
                </aside>
              </div>
            </DetailPanel>
            <DetailPanel
              title={t('order.customerShipping', '客户与收货')}
              padded
            >
              <dl className={orderStyles.detailMetadata}>
                {customerMetadata.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </DetailPanel>
            <DetailPanel
              title={t('order.remarkHistoryTitle', '备注修改记录')}
              action={
                permissions.remark ? (
                  <Button onClick={() => setRemarking(true)}>
                    {t('order.maintainOrderAndLineRemarks', '维护订单与行备注')}
                  </Button>
                ) : undefined
              }
            >
              {orderChangesQuery.isPending || orderChangesQuery.isError ? (
                <div className={orderStyles.detailPanelBody}>
                  <QueryStatus
                    pending={orderChangesQuery.isPending}
                    error={orderChangesQuery.error}
                    retry={() => void orderChangesQuery.refetch()}
                  />
                </div>
              ) : remarkLogs.length > 0 ? (
                <ProTable<Sales.OrderChange>
                  rowKey={(entry) => String(entry.id)}
                  columns={remarkLogColumns}
                  dataSource={remarkLogs}
                  search={false}
                  options={false}
                  dateFormatter="string"
                  pagination={false}
                  toolBarRender={false}
                  cardProps={false}
                  scroll={{ x: 720 }}
                />
              ) : (
                <DetailEmpty
                  title={t('order.remarkHistoryEmptyTitle', '暂无备注修改记录')}
                  description={t(
                    'order.remarkHistoryEmptyDesc',
                    '正式订单的商品、数量、单价、币种、优惠、税金及状态均已锁定；订单备注与行备注可按权限补充说明并留痕。',
                  )}
                />
              )}
            </DetailPanel>
          </>
        )}
        {tab === 'payments' && permissions.receipt && (
          <>
            <div className={orderStyles.detailNotice} role="note">
              {summaryNoticeText}
            </div>
            <DetailPanel
              title={t('order.paymentsListTitle', '逐笔收款')}
              action={
                canPay ? (
                  <Button
                    type="primary"
                    disabled={closed}
                    title={
                      closed
                        ? t(
                            'order.closedReason',
                            '订单已完结或已取消，不能新增记录。',
                          )
                        : undefined
                    }
                    onClick={() => setPaying(true)}
                  >
                    {t('order.recordPayment', '录入收款')}
                  </Button>
                ) : undefined
              }
            >
              {payments.data?.records.length ? (
                <ProTable<Finance.SalesOrderPayment>
                  rowKey={(payment) => String(payment.id)}
                  columns={paymentColumns}
                  dataSource={payments.data.records}
                  loading={payments.isFetching}
                  search={false}
                  options={false}
                  dateFormatter="string"
                  toolBarRender={false}
                  cardProps={false}
                  pagination={{
                    current: paymentPage,
                    pageSize: 15,
                    total: payments.data.total,
                    showSizeChanger: false,
                    showTotal: (count) =>
                      t('order.recordCount', '共 {count} 条', { count }),
                    onChange: setPaymentPage,
                  }}
                  scroll={{ x: 920 }}
                />
              ) : payments.data ? (
                <DetailEmpty
                  title={
                    cancelled
                      ? t(
                          'order.cancelledPaymentsEmptyTitle',
                          '本单已取消，暂无收款记录',
                        )
                      : t('order.paymentsEmptyTitle', '暂无收款')
                  }
                  description={
                    cancelled
                      ? t(
                          'order.cancelledPaymentsEmptyDesc',
                          '订单已永久取消，不可继续录入或审核收款；历史收款与作废记录在此只读留痕。',
                        )
                      : t(
                          'order.paymentsEmptyDesc',
                          '每次收款须选择账户并上传至少一份凭证。',
                        )
                  }
                />
              ) : (
                <div className={orderStyles.detailPanelBody}>
                  <QueryStatus
                    pending={payments.isPending}
                    error={payments.error}
                    retry={() => payments.refetch()}
                  />
                </div>
              )}
            </DetailPanel>
            <DetailPanel
              title={t(
                'order.customerRefundPanelTitle',
                '客户侧退款核对（服务商原币 · 不入公司 CNY 账）',
              )}
              action={
                !cancelled && permissions.review ? (
                  <Button
                    disabled={refundableEffectivePayments.length === 0}
                    onClick={openCustomerRefund}
                  >
                    {t('order.recordCustomerRefund', '登记客户退款核对')}
                  </Button>
                ) : undefined
              }
            >
              {cancelled ? (
                <DetailEmpty
                  title={t(
                    'order.cancelledRefundEmptyTitle',
                    '订单取消审批作废不等于已退款',
                  )}
                  description={t(
                    'order.cancelledRefundBoundary',
                    '已取消订单的全部销售收款均已统一作废并保留取消前历史，不显示为已退款，也不生成公司 CNY 资金流水或余额变动。',
                  )}
                />
              ) : (
                <>
                  <div className={orderStyles.detailPanelBody}>
                    <div className={orderStyles.detailNotice} role="note">
                      {t(
                        'order.customerRefundNotice',
                        '客户侧服务商退款核对固定使用订单原币（{currency}），保留原收款历史；不自动生成公司 CNY 资金流水、不自动换汇、不改变公司账户余额。若涉及公司实际 CNY 差额退款，请另在财务管理「资金流水」登记。',
                        { currency: order.currency },
                      )}
                    </div>
                  </div>
                  {providerRefundsQuery.isPending ||
                  providerRefundsQuery.isError ? (
                    <div className={orderStyles.detailPanelBody}>
                      <QueryStatus
                        pending={providerRefundsQuery.isPending}
                        error={providerRefundsQuery.error}
                        retry={() => void providerRefundsQuery.refetch()}
                      />
                    </div>
                  ) : providerRefundsQuery.data &&
                    providerRefundsQuery.data.length > 0 ? (
                    <ProTable<
                      NonNullable<typeof providerRefundsQuery.data>[number]
                    >
                      rowKey={(ref) => String(ref.id)}
                      columns={providerRefundColumns}
                      dataSource={providerRefundsQuery.data}
                      search={false}
                      options={false}
                      dateFormatter="string"
                      pagination={false}
                      toolBarRender={false}
                      cardProps={false}
                      scroll={{ x: 900 }}
                    />
                  ) : (
                    <DetailEmpty
                      title={t(
                        'order.providerRefundEmptyTitle',
                        '暂无服务商客户退款核对记录',
                      )}
                      description={
                        refundableEffectivePayments.length > 0
                          ? t(
                              'order.providerRefundEmptyHasEffective',
                              '有权财务／管理员可关联已生效原收款登记服务商原币退款核对，仅留核对轨迹，不改变公司 CNY 资金或原收款历史。',
                            )
                          : t(
                              'order.providerRefundEmptyNoEffective',
                              '需存在已生效的客户原收款后，才可关联登记客户侧退款核对。',
                            )
                      }
                    />
                  )}
                </>
              )}
            </DetailPanel>
          </>
        )}
        {tab === 'costs' &&
          (!canCost ? (
            <DetailPanel
              title={t('order.costRecords', '订单成本')}
              action={
                canCostCreate && !closed ? (
                  <Button type="primary" onClick={() => setCosting(true)}>
                    {t('order.addCost', '录入成本')}
                  </Button>
                ) : undefined
              }
            >
              <DetailEmpty
                title={t('order.noCostPermissionTitle', '无成本查看权限')}
                description={t(
                  'order.noCostPermission',
                  '无成本及利润查看权限。',
                )}
              />
            </DetailPanel>
          ) : (
            <>
              <section className={orderStyles.detailStats}>
                {[
                  {
                    label: t('order.purchaseCost', '采购成本（CNY）'),
                    value: orderCny(costTotals?.purchase),
                    note: t('order.purchaseCostHint', '按已完成采购来源归集'),
                  },
                  {
                    label: t('order.otherCost', '其他成本（CNY）'),
                    value: orderCny(costTotals?.other),
                    note: t('order.otherCostHint', '人工成本项'),
                  },
                  {
                    label: t('order.totalCost', '总成本（CNY）'),
                    value: orderCny(costTotals?.total),
                    note: t('order.totalCostHint', '采购成本仅计入一次'),
                  },
                  {
                    label: t('order.preCommissionProfit', '提成前利润（CNY）'),
                    value: preCommissionProfitValue,
                    note: preCommissionProfitNote,
                  },
                ].map((item) => (
                  <div key={item.label} className={orderStyles.detailStat}>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                    <small>{item.note}</small>
                  </div>
                ))}
              </section>
              <DetailPanel
                title={t('order.costDetailTitle', '成本明细')}
                description={costPanelHint}
                action={
                  canCostCreate ? (
                    <Button
                      type="primary"
                      disabled={closed}
                      title={
                        closed
                          ? t(
                              'order.closedReason',
                              '订单已完结或已取消，不能新增记录。',
                            )
                          : undefined
                      }
                      onClick={() => setCosting(true)}
                    >
                      {t('order.addCost', '录入成本')}
                    </Button>
                  ) : undefined
                }
              >
                {costs.data?.length ? (
                  <ProTable<Finance.SalesOrderCost>
                    rowKey={(cost) => String(cost.id)}
                    columns={costColumns}
                    dataSource={costs.data}
                    search={false}
                    options={false}
                    dateFormatter="string"
                    pagination={false}
                    toolBarRender={false}
                    cardProps={false}
                    scroll={{ x: 760 }}
                  />
                ) : costs.data ? (
                  <DetailEmpty
                    title={t('order.costsEmptyTitle', '暂无成本')}
                    description={
                      cancelled
                        ? t(
                            'order.costsCancelledEmptyDesc',
                            '订单已取消，不再新增订单成本或提成。',
                          )
                        : t(
                            'order.costsEmptyHint',
                            '从启用的成本项中选择；采购成本由采购完成操作按来源归集。',
                          )
                    }
                  />
                ) : (
                  <div className={orderStyles.detailPanelBody}>
                    <QueryStatus
                      pending={costs.isPending}
                      error={costs.error}
                      retry={() => costs.refetch()}
                    />
                  </div>
                )}
              </DetailPanel>
            </>
          ))}
        {tab === 'purchases' &&
          (canPurchaseQuery ? (
            <SalesOrderPurchasePanel
              order={order}
              highlightPurchaseId={highlightPurchaseId}
              onClearHighlight={() => setHighlightPurchaseId(undefined)}
              summaryQuery={purchaseSummaryQuery}
            />
          ) : (
            <DetailPanel title={t('order.purchaseTab', '关联采购')}>
              <DetailEmpty
                title={t(
                  'order.purchaseNoPermission',
                  '当前账号无权查看关联采购。',
                )}
              />
            </DetailPanel>
          ))}
        {tab === 'closing' &&
          (!canCost ? (
            <>
              <DetailPanel
                title={t('order.completionRecord', '完结与入账记录')}
              >
                <DetailEmpty
                  title={t('order.noCostPermission', '无成本及利润查看权限。')}
                />
              </DetailPanel>
              <SalesOrderHistory
                order={order}
                knownUserNames={knownUserNames}
              />
            </>
          ) : (
            <SalesOrderCompletionPanel
              order={order}
              cancelActorText={cancelActorDisplay}
              completion={completion.data}
              completionPending={completion.isPending}
              completionError={completion.error}
              retryCompletion={() => void completion.refetch()}
              costs={costs.data}
              costTotals={costTotals}
              costsPending={costs.isPending}
              costsError={costs.error}
              retryCosts={() => void costs.refetch()}
              refresh={refresh}
              onShowPayments={() => setTab('payments')}
              onShowPurchases={
                canPurchaseQuery ? () => setTab('purchases') : undefined
              }
              onShowCosts={() => setTab('costs')}
              onLocatePurchase={
                canPurchaseQuery
                  ? (purchaseOrderId) => {
                      setHighlightPurchaseId(purchaseOrderId);
                      setTab('purchases');
                    }
                  : undefined
              }
              purchaseNumbers={purchaseNumberById}
              purchaseSummary={purchaseSummary}
              eligibilityQuery={eligibilityQuery}
              canReadPayments={permissions.receipt}
              knownUserNames={knownUserNames}
            />
          ))}
      </div>
      {(paying || correcting) && (
        <SalesOrderPaymentModal
          order={order}
          accounts={accounts.data ?? []}
          correct={correcting}
          isFinance={isFinance}
          onCancel={() => {
            setPaying(false);
            setCorrecting(undefined);
          }}
          onSaved={() => {
            setPaying(false);
            setCorrecting(undefined);
            setTab('payments');
            refresh();
          }}
        />
      )}
      {costing && (
        <SalesOrderCostModal
          order={order}
          items={(costItems.data ?? []).filter(
            (item) => item.source === 'MANUAL',
          )}
          onCancel={() => setCosting(false)}
          onSaved={() => {
            setCosting(false);
            setTab('costs');
            refresh();
          }}
        />
      )}
      {remarking && (
        <MaintenanceModal
          order={order}
          operation="remark"
          onClose={() => setRemarking(false)}
          onSaved={() => {
            setRemarking(false);
            refresh();
          }}
        />
      )}
      {viewingPayment && (
        <PaymentReviewModal
          id={viewingPayment.id}
          order={order}
          onEdit={
            canPay && !closed
              ? (payment) => {
                  setViewingPayment(undefined);
                  setCorrecting(payment);
                }
              : undefined
          }
          canReview={permissions.review}
          onSaved={refresh}
          onClose={() => setViewingPayment(undefined)}
        />
      )}
      {pickingRefundPayment && (
        <Modal
          open
          className={orderStyles.orderModal}
          width="min(680px, calc(100vw - 32px))"
          title={t(
            'order.selectRefundPaymentTitle',
            '选择关联原收款 · {number}',
            { number: order.orderNumber },
          )}
          onCancel={() => setPickingRefundPayment(false)}
          onOk={() => {
            const target = refundableEffectivePayments.find(
              (p) => String(p.id) === String(selectedRefundPaymentId),
            );
            setPickingRefundPayment(false);
            if (target) setRefundingPayment(target);
          }}
          okText={t('order.continueRecordRefund', '下一步：登记核对')}
          cancelText={t('order.cancel', '取消')}
          okButtonProps={{ disabled: !selectedRefundPaymentId }}
        >
          <div className="grid gap-3">
            <div className={orderStyles.detailNotice}>
              {t(
                'order.selectRefundPaymentHint',
                '请选择要核对服务商原币退款的已生效原收款记录。',
              )}
            </div>
            <Select
              className="w-full"
              value={selectedRefundPaymentId}
              options={refundableEffectivePayments.map((p) => {
                const rem =
                  toCents(
                    p.providerRemainingRefundableAmount ??
                      Math.max(0, p.amount - (p.providerRefundedAmount ?? 0)),
                  ) ?? 0n;
                return {
                  value: String(p.id),
                  label: `${dateText(p.paidAt)} · ${t(
                    `order.${paymentCategoryKey(p.category)}`,
                    (orderZh as Record<string, string>)[
                      paymentCategoryKey(p.category)
                    ],
                  )} · ${orderMoney(p.amount, order.currency)}（${t('order.remainingRefundable', '剩余可核对 {amount}', { amount: orderMoney(centsText(rem), order.currency) })}）`,
                };
              })}
              onChange={(val) => setSelectedRefundPaymentId(String(val))}
            />
          </div>
        </Modal>
      )}
      {refundingPayment && (
        <ProviderRefundModal
          payment={refundingPayment}
          onCancel={() => setRefundingPayment(undefined)}
          onSaved={() => {
            setRefundingPayment(undefined);
            setTab('payments');
            refresh();
          }}
        />
      )}
    </WorkspacePage>
  );
}

function GoodsTable({ order }: { order: Sales.Order }) {
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
  const items = order.items ?? [];
  type GoodsRow = (typeof items)[number] & { _rowKey: string };
  const rows: GoodsRow[] = items.map((line, idx) => ({
    ...line,
    _rowKey: String(line.id ?? `${line.productName ?? 'line'}-${idx}`),
  }));
  const columns: ProColumns<GoodsRow>[] = [
    {
      title: t('order.productImage', '商品图片'),
      key: 'image',
      width: 96,
      align: 'center',
      className: 'detail-goods-photo',
      render: (_, line) => (
        <Thumbnail
          images={line.itemSource === 'SKU' ? line.snapshot?.images : undefined}
          label={t('order.noImage', '暂无图片')}
          size={48}
        />
      ),
    },
    {
      title: t('order.detailSourceProduct', '来源 / 商品'),
      key: 'product',
      render: (_, line) => (
        <>
          <span className={orderStyles.detailSourceBadge}>
            {line.itemSource === 'SKU'
              ? t('order.systemItem', '系统商品')
              : t('order.manualItem', '手动录入')}
          </span>
          <div>
            {line.itemSource === 'SKU'
              ? line.snapshot?.productName
              : line.productName}
          </div>
          <div className={`${styles.muted} font-mono`}>
            {line.itemSource === 'SKU'
              ? line.snapshot?.skuCode || '—'
              : t('order.onlyForThisOrder', '仅用于本订单')}
          </div>
        </>
      ),
    },
    {
      title: t('order.detailSpecSnapshot', '规格 / 快照'),
      key: 'spec',
      render: (_, line) => (
        <>
          {line.itemSource === 'SKU'
            ? line.snapshot?.specificationText || '—'
            : line.specification || '—'}
          <div className={styles.muted}>
            {line.itemSource === 'SKU'
              ? [
                  line.snapshot?.version != null
                    ? t(
                        'order.snapshotVersion',
                        '商品 V{product} / SKU V{sku}',
                        {
                          product: line.snapshot.version,
                          sku: line.snapshot.sourceSkuVersion ?? '—',
                        },
                      )
                    : null,
                  line.snapshot?.quantityScale != null
                    ? t('order.scale', '精度 {count} 位', {
                        count: line.snapshot.quantityScale,
                      })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'
              : t('order.manualFilled', '手动填写')}
          </div>
        </>
      ),
    },
    {
      title: t('order.detailUnitPrice', '单价'),
      key: 'unitPrice',
      align: 'right',
      className: 'detail-goods-number',
      render: (_, line) => (
        <span className="whitespace-nowrap">
          {money(line.unitPrice, order.currency)}
        </span>
      ),
    },
    {
      title: t('order.quantity', '数量'),
      key: 'quantity',
      align: 'left',
      render: (_, line) => (
        <span className="whitespace-nowrap">
          {line.quantity}{' '}
          {line.itemSource === 'SKU' ? line.snapshot?.unitName : line.unitName}
        </span>
      ),
    },
    {
      title: t('order.discount', '优惠'),
      key: 'discount',
      render: (_, line) => (
        <span className="whitespace-nowrap">
          {line.discountRate != null
            ? t('order.foldShort', '{value} 折', {
                value: rateToFold(String(line.discountRate)),
              })
            : line.discountedAmount != null
              ? money(line.discountedAmount, order.currency)
              : '—'}
        </span>
      ),
    },
    {
      title: t('order.dealAmount', '成交金额'),
      key: 'dealAmount',
      align: 'right',
      className: 'detail-goods-number',
      render: (_, line) => {
        const origCents =
          line.originalAmount != null
            ? scaled(trimDecimal(String(line.originalAmount)), 2, 18)
            : undefined;
        const dealCents =
          line.lineAmount != null
            ? scaled(trimDecimal(String(line.lineAmount)), 2, 18)
            : undefined;
        const showOrig =
          origCents !== undefined &&
          dealCents !== undefined &&
          origCents > dealCents;
        return (
          <>
            {money(line.lineAmount ?? line.originalAmount, order.currency)}
            {showOrig && (
              <div className={`${styles.muted} font-normal line-through`}>
                {t('order.originalShort', '原价 {amount}', {
                  amount: money(line.originalAmount, order.currency),
                })}
              </div>
            )}
          </>
        );
      },
    },
    {
      title: t('order.remarkCol', '备注'),
      key: 'remark',
      className: 'detail-goods-wrap',
      render: (_, line) => (
        <span className="whitespace-pre-wrap break-words">
          {line.remark || '—'}
        </span>
      ),
    },
  ];
  return (
    <div className={orderStyles.detailGoodsTable}>
      <ProTable<GoodsRow>
        rowKey="_rowKey"
        columns={columns}
        dataSource={rows}
        search={false}
        options={false}
        dateFormatter="string"
        pagination={false}
        toolBarRender={false}
        cardProps={false}
        scroll={{ x: 1020 }}
      />
    </div>
  );
}
