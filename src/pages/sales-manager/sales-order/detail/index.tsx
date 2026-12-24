import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useIntl, useParams } from '@umijs/max';
import { Alert, Button, Descriptions, Tag } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import { ReviewModal } from '@/pages/finance-manager/sales-order-payment';
import { toCents } from '@/pages/finance-manager/shared';
import { listCostItemOptions } from '@/services/finance/costItem';
import { listPaymentAccountOptions } from '@/services/finance/paymentAccount';
import {
  getCompletion,
  listOrderCosts,
} from '@/services/finance/salesOrderFinance';
import {
  listOrderPayments,
  listProviderRefunds,
} from '@/services/finance/salesOrderPayment';
import { getOrder } from '@/services/sales/salesOrder';
import { useStyles } from '../../shared/style';
import {
  dateText,
  GridTable,
  money,
  Paginator,
  Panel,
  QueryStatus,
} from '../../shared/ui';
import SalesOrderActions, { useOrderPermissions } from '../SalesOrderActions';
import SalesOrderCompletionPanel from '../SalesOrderCompletionPanel';
import SalesOrderCostModal from '../SalesOrderCostModal';
import SalesOrderHistory from '../SalesOrderHistory';
import SalesOrderPaymentModal from '../SalesOrderPaymentModal';
import SalesOrderProblemPanel from '../SalesOrderProblemPanel';
import SalesOrderPurchasePanel from '../SalesOrderPurchasePanel';
import {
  OrderStatusTag,
  orderPath,
  PaymentStatusTag,
  paymentCategoryKey,
  statusKey,
  Thumbnail,
} from '../shared';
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
  const { styles } = useStyles();
  const client = useQueryClient();
  const { id = '' } = useParams<{ id: string }>();
  const [tab, setTab] = useState(() =>
    normalizeTab(new URLSearchParams(window.location.search).get('tab')),
  );
  const [paymentPage, setPaymentPage] = useState(1);
  const [paying, setPaying] = useState(false);
  const [correcting, setCorrecting] = useState<Finance.SalesOrderPayment>();
  const [costing, setCosting] = useState(false);
  const [viewingPayment, setViewingPayment] =
    useState<Finance.SalesOrderPayment>();
  const canPay = permissions.pay;
  const canCost = permissions.costRead;
  const canCostCreate = permissions.cost;
  const canPurchaseQuery =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all') ||
    hasPermission('purchase-manager:purchase-order:query');
  const orderQuery = useQuery({
    queryKey: ['order', id],
    queryFn: () => getOrder(id),
    enabled: Boolean(id),
    retry: false,
  });
  const order = orderQuery.data;
  const payments = useQuery({
    queryKey: ['order-payments', id, paymentPage],
    queryFn: () => listOrderPayments(id, paymentPage, 15),
    enabled: Boolean(id) && permissions.receipt,
    retry: false,
  });
  const providerRefundsQuery = useQuery({
    queryKey: ['order-provider-refunds', id],
    queryFn: () => listProviderRefunds({ orderId: id }),
    enabled: Boolean(id) && permissions.receipt && tab === 'payments',
    retry: false,
  });
  const costs = useQuery({
    queryKey: ['order-costs', id, intl.locale],
    queryFn: () => listOrderCosts(id),
    enabled: Boolean(id) && canCost,
    retry: false,
  });
  const completion = useQuery({
    queryKey: ['order-completion', id, intl.locale],
    queryFn: () => getCompletion(id),
    enabled: Boolean(id) && canCost,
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
  // 操作组件已刷新自身负责的查询，详情只需补刷关联的采购与问题单。
  const refresh = (linkedOnly = false) => {
    if (!linkedOnly) {
      client.invalidateQueries({ queryKey: ['order', id] });
      client.invalidateQueries({ queryKey: ['order-payments', id] });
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
  const effective = order.effectivePaymentAmount ?? 0;
  const pending = order.pendingPaymentAmount ?? 0;
  const difference = receivable - effective;
  const cancelled = order.status === 'CANCELLED';
  const closed = order.status === 'COMPLETED' || cancelled;
  const differenceLabel = cancelled
    ? t('order.confirmedBeforeCancel', '取消前已确认收款')
    : effective > receivable
      ? t('order.overpaid', '超收金额')
      : t('order.uncollected', '未收金额');
  const differenceValue = cancelled
    ? (order.confirmedBeforeCancel ?? 0)
    : Math.round(Math.abs(difference) * 100) / 100;
  const differenceNote = cancelled
    ? t('order.cancelled', '已取消')
    : effective === receivable
      ? t('order.settled', '已收齐')
      : t(
          `order.${statusKey(order.status)}`,
          (orderZh as Record<string, string>)[statusKey(order.status)],
        );
  const cents = (
    costs: Finance.SalesOrderCost[] | undefined,
    purchase: boolean,
  ) =>
    (costs ?? [])
      .filter((cost) => (cost.source === 'PURCHASE') === purchase)
      .reduce((sum, cost) => sum + Math.round(cost.amount * 100), 0) / 100;
  const purchaseCost = cents(costs.data, true);
  const otherCost = cents(costs.data, false);
  return (
    <WorkspacePage
      title={order.orderNumber}
      subtitle={`${order.customerName || '—'} · ${order.source === 'QUOTATION' ? t('order.sourceQuotation', '报价转入') : t('order.sourceDirect', '直接创建')} · ${t(`order.${statusKey(order.status)}`, (orderZh as Record<string, string>)[statusKey(order.status)])}`}
      badge={<OrderStatusTag status={order.status} />}
      actions={
        <>
          <Button onClick={() => history.push(orderPath)}>
            {t('order.back', '返回列表')}
          </Button>
          <SalesOrderActions
            order={order}
            detail
            onShowPayments={() => setTab('payments')}
            onSaved={() => refresh(true)}
          />
        </>
      }
    >
      <div className={styles.stack}>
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
          <Alert
            showIcon
            type="success"
            title={t(
              'order.postingPostedAlert',
              '订单已入账，收入流水、销售提成、代理佣金与公司最终利润已冻结。',
            )}
            description={t(
              'order.postingPostedDescription',
              '{source} · {time} · V{version}，财务结果与正式商品字段已锁定。',
              {
                source:
                  order.postingSource === 'AUTO'
                    ? t('order.postingSourceAuto', '自动入账')
                    : t('order.postingSourceManual', '手动入账'),
                time: order.postedAt ? dateText(order.postedAt) : '—',
                version:
                  completion.data?.version ?? order.completionVersion ?? '—',
              },
            )}
          />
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
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.cancelledNotice',
              '订单已永久取消，收款及审批已作废；不自动退款，报价保持锁定。',
            )}
            description={
              <div className="grid gap-1">
                <p>
                  {t('order.cancelReason', '取消原因')}: {order.cancelReason}
                </p>
                <p>
                  {t('order.cancelledBy', '取消人员 / 角色 / 时间')}:{' '}
                  {order.cancelledBy} · {order.cancelRoleCode} ·{' '}
                  {dateText(order.cancelledAt ?? '')}
                </p>
                <p>
                  {t('order.confirmedBeforeCancel', '取消前已确认收款')}:{' '}
                  {money(order.confirmedBeforeCancel ?? 0, order.currency)}
                </p>
                {order.statusBeforeCancel && (
                  <p>
                    {t('order.statusBeforeCancelLabel', '取消前状态')}:{' '}
                    {t(
                      `order.${statusKey(order.statusBeforeCancel)}`,
                      (orderZh as Record<string, string>)[
                        statusKey(order.statusBeforeCancel)
                      ],
                    )}
                  </p>
                )}
                <p>
                  {t(
                    'order.cancelledReceiptBoundary',
                    '本单全部销售收款已作废并留痕，不生成退款或公司资金冲销；原报价保持锁定，关联采购独立跟进。',
                  )}
                </p>
              </div>
            }
          />
        )}
        <section className={styles.stats}>
          {[
            {
              label: t('order.totalSale', '总售价'),
              value: money(order.totalAmount, order.currency),
              note: `${t('order.tax', '税金')} ${money(order.taxAmount, order.currency)}`,
            },
            {
              label: t('order.receivableTaxIncluded', '含税订单应收'),
              value: money(receivable, order.currency),
              note: `${t('order.totalSale', '总售价')} + ${t('order.tax', '税金')}`,
            },
            {
              label: cancelled
                ? t('order.cancelledEffective', '当前有效收款')
                : t('order.effectivePaid', '生效收款'),
              value: money(effective, order.currency),
              note: cancelled
                ? t('order.allReceiptsVoidedNote', '订单取消后全部作废')
                : `${t('order.pendingPaid', '待审核')} ${money(pending, order.currency)}`,
            },
            {
              label: differenceLabel,
              value: money(differenceValue, order.currency),
              note: differenceNote,
            },
          ].map((item) => (
            <div key={item.label} className={styles.stat}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.note}</small>
            </div>
          ))}
        </section>
        <SalesOrderBasicInfo order={order} />
        <nav
          className={styles.orderTabs}
          aria-label={t('order.sections', '订单详情分区')}
        >
          {[
            ['goods', t('order.goodsDetail', '商品与客户')],
            ...(permissions.receipt
              ? [
                  [
                    'payments',
                    payments.data
                      ? `${t('order.paymentRecords', '收款记录')} (${payments.data.total})`
                      : t('order.paymentRecords', '收款记录'),
                  ],
                ]
              : []),
            ['costs', t('order.costRecords', '订单成本')],
            ['purchases', t('order.purchaseTab', '关联采购')],
            ['closing', t('order.closingTab', '完结与入账')],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </nav>
        {tab === 'goods' && (
          <>
            <Panel title={t('order.goodsDetail', '商品与客户')}>
              <GoodsTable order={order} />
            </Panel>
            <Panel title={t('order.customerShipping', '客户与收货')}>
              <Descriptions
                layout="vertical"
                colon={false}
                size="small"
                column={{ xs: 1, sm: 2, xl: 4 }}
                styles={{ content: { overflowWrap: 'anywhere' } }}
                items={[
                  {
                    label: t('order.customerName', '客户名称'),
                    children: order.customerName,
                  },
                  {
                    label: t('order.contactName', '客户联系人'),
                    children: order.contactName || '—',
                  },
                  {
                    label: t('order.contactPhone', '客户联系电话'),
                    children: order.contactPhone || '—',
                  },
                  {
                    label: t('order.recipient', '收货人'),
                    children: order.shippingRecipient || '—',
                  },
                  {
                    label: t('order.recipientPhone', '收货电话'),
                    children: order.shippingPhone || '—',
                  },
                  {
                    label: t('order.address', '收货地址'),
                    children: order.shippingAddress || '—',
                  },
                ]}
              />
            </Panel>
          </>
        )}
        {tab === 'payments' && permissions.receipt && (
          <Panel
            title={t('order.paymentRecords', '收款记录')}
            action={
              canPay && !closed ? (
                <Button type="primary" onClick={() => setPaying(true)}>
                  {t('order.recordPayment', '录入收款')}
                </Button>
              ) : undefined
            }
          >
            <Alert
              showIcon
              type="info"
              title={
                cancelled
                  ? t(
                      'order.cancelledReceiptSummary',
                      '已取消，全部收款已作废。取消前已确认收款 {confirmed}，不代表已退款。',
                      {
                        confirmed: money(
                          order.confirmedBeforeCancel ?? 0,
                          order.currency,
                        ),
                      },
                    )
                  : t(
                      'order.paymentSummary',
                      '含税应收 {receivable} · 生效 {effective} · 待审 {pending}。待审及驳回金额不计入收齐。',
                      {
                        receivable: money(receivable, order.currency),
                        effective: money(effective, order.currency),
                        pending: money(pending, order.currency),
                      },
                    )
              }
            />
            {payments.data?.records.length ? (
              <>
                <GridTable
                  minimum={920}
                  alignRight={[1]}
                  headers={[
                    t('order.paymentCategory', '收款分类'),
                    t('order.amount', '金额'),
                    t('order.account', '收款账户'),
                    t('order.paymentSource', '来源 / 录入人'),
                    t('order.paymentStatus', '状态'),
                    t('order.paidAt', '收款时间'),
                    t('order.actions', '操作'),
                  ]}
                >
                  {payments.data.records.map((payment) => (
                    <tr key={String(payment.id)}>
                      <td>
                        {t(
                          `order.${paymentCategoryKey(payment.category)}`,
                          (orderZh as Record<string, string>)[
                            paymentCategoryKey(payment.category)
                          ],
                        )}
                      </td>
                      <td className="quote-right">
                        {money(payment.amount, order.currency)}
                      </td>
                      <td>
                        {payment.accountTitle}
                        <div className={styles.muted}>{payment.accountNo}</div>
                      </td>
                      <td>
                        {payment.source === 'FINANCE'
                          ? t('order.paymentSourceFinance', '财务直接录入')
                          : t('order.paymentSourceSales', '销售提交')}
                        <div className={styles.muted}>
                          {payment.recorderName || '—'}
                        </div>
                      </td>
                      <td>
                        <PaymentStatusTag status={payment.status} />
                        <div className={styles.muted}>
                          {payment.status === 'VOIDED'
                            ? t('order.orderStatusCancelled', '订单已取消')
                            : `V${payment.version}`}
                        </div>
                        {payment.status === 'EFFECTIVE' &&
                          (toCents(payment.providerRefundedAmount ?? 0) ?? 0n) >
                            0n && (
                            <div className="mt-1 text-xs tabular-nums text-[var(--ant-color-warning-text-active)]">
                              {t(
                                'finance.providerRefundInlineTag',
                                '服务商侧已退 {amount}',
                                {
                                  amount: money(
                                    payment.providerRefundedAmount ?? 0,
                                    order.currency,
                                  ),
                                },
                              )}
                            </div>
                          )}
                        {payment.rejectReason && (
                          <div className={styles.muted}>
                            {payment.rejectReason}
                          </div>
                        )}
                      </td>
                      <td className={styles.muted}>
                        {dateText(payment.paidAt)}
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setViewingPayment(payment)}
                          >
                            {permissions.review &&
                            payment.status === 'EFFECTIVE' &&
                            (toCents(
                              payment.providerRemainingRefundableAmount ?? 0,
                            ) ?? 0n) > 0n
                              ? t(
                                  'finance.providerRefundViewOrRecord',
                                  '查看 / 核对退款',
                                )
                              : t('order.view', '查看详情')}
                          </Button>
                          {canPay &&
                            !closed &&
                            (payment.status === 'PENDING' ||
                              (permissions.sales &&
                                String(payment.createUser) ===
                                  String(permissions.userId) &&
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
                                  ? t(
                                      'order.editPendingPayment',
                                      '修改待审收款',
                                    )
                                  : t('order.correctPayment', '补正重提')}
                              </Button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </GridTable>
                <footer className={styles.listPager}>
                  <span className={styles.muted}>
                    {t('order.recordCount', '共 {count} 条', {
                      count: payments.data.total,
                    })}
                  </span>
                  <Paginator
                    page={paymentPage}
                    total={payments.data.total}
                    onChange={setPaymentPage}
                  />
                </footer>
              </>
            ) : payments.data ? (
              <p className={`${styles.muted} py-6`}>
                {t(
                  'order.paymentsEmptyHint',
                  '暂无收款。每次收款须选择账户并上传至少一份凭证。',
                )}
              </p>
            ) : (
              <QueryStatus
                pending={payments.isPending}
                error={payments.error}
                retry={() => payments.refetch()}
              />
            )}
            {providerRefundsQuery.data &&
              providerRefundsQuery.data.length > 0 && (
                <div className="mt-4 grid gap-2 border-t border-[var(--ant-color-border-secondary)] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="m-0 text-sm font-semibold">
                      {t(
                        'finance.providerRefundSectionTitle',
                        '服务商侧原币退款核对',
                      )}
                    </h3>
                    <span className={styles.muted}>
                      {t(
                        'finance.providerRefundOrderNoLedgerHint',
                        '原币（{currency}）独立核对记录，不产生公司 CNY 资金流水',
                        {
                          currency: order.currency,
                        },
                      )}
                    </span>
                  </div>
                  <GridTable
                    minimum={840}
                    alignRight={[1]}
                    headers={[
                      t(
                        'finance.providerRefundTimeLabel',
                        '服务商侧实际退款时间',
                      ),
                      `${t('finance.providerRefundAmountLabel', '服务商侧原币退款金额')} (${order.currency})`,
                      t('finance.account', '收款账户'),
                      t(
                        'finance.providerRefundReasonLabel',
                        '退款原因及核对依据',
                      ),
                      t('finance.recorder', '录入人'),
                    ]}
                  >
                    {providerRefundsQuery.data.map((ref) => (
                      <tr key={String(ref.id)}>
                        <td className="whitespace-nowrap text-xs tabular-nums">
                          {dateText(ref.refundedAt)}
                        </td>
                        <td className="quote-right font-semibold tabular-nums">
                          {money(ref.amount, ref.currency)}
                        </td>
                        <td className="text-xs">
                          <div>{ref.accountTitle || '—'}</div>
                          <div className={`${styles.muted} font-mono`}>
                            {ref.accountNo || '—'}
                          </div>
                        </td>
                        <td className="text-xs">
                          <div>{ref.reason}</div>
                          {ref.remark && (
                            <div className={styles.muted}>{ref.remark}</div>
                          )}
                        </td>
                        <td className="text-xs">
                          <div>{ref.operatorName || '—'}</div>
                          <div className={styles.muted}>
                            {ref.gmtCreate ? dateText(ref.gmtCreate) : '—'}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </GridTable>
                </div>
              )}
          </Panel>
        )}
        {tab === 'costs' &&
          (!canCost ? (
            <Panel
              title={t('order.costRecords', '订单成本')}
              action={
                canCostCreate && !closed ? (
                  <Button onClick={() => setCosting(true)}>
                    {t('order.addCost', '录入成本')}
                  </Button>
                ) : undefined
              }
            >
              <Alert
                showIcon
                type="warning"
                title={t('order.noCostPermission', '无成本及利润查看权限。')}
              />
            </Panel>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: t('order.purchaseCost', '采购成本'),
                    value: money(purchaseCost, 'CNY'),
                    note: t('order.purchaseCostHint', '按已完成采购来源归集'),
                  },
                  {
                    label: t('order.otherCost', '其他成本'),
                    value: money(otherCost, 'CNY'),
                    note: t('order.otherCostHint', '人工成本项'),
                  },
                  {
                    label: t('order.totalCost', '总成本'),
                    value: money(purchaseCost + otherCost, 'CNY'),
                    note: t('order.totalCostHint', '采购成本仅计入一次'),
                  },
                  {
                    label: t('order.profit', '利润'),
                    value: cancelled
                      ? '—'
                      : closed
                        ? money(completion.data?.profitAmount ?? 0, 'CNY')
                        : '—',
                    note: cancelled
                      ? t(
                          'order.profitCancelledHint',
                          '取消订单不再新增成本或提成',
                        )
                      : closed
                        ? t('order.profitHint', '财务完结后确认')
                        : t(
                            'order.profitPendingHint',
                            '财务完结后预览，入账后锁定',
                          ),
                  },
                ].map((item) => (
                  <div key={item.label} className={styles.stat}>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                    <small>{item.note}</small>
                  </div>
                ))}
              </div>
              <Panel
                title={t('order.costRecords', '订单成本')}
                action={
                  canCostCreate && !closed ? (
                    <Button onClick={() => setCosting(true)}>
                      {t('order.addCost', '录入成本')}
                    </Button>
                  ) : undefined
                }
              >
                {costs.data?.length ? (
                  <GridTable
                    minimum={760}
                    alignRight={[1]}
                    headers={[
                      t('order.costItem', '成本项'),
                      t('order.costAmountCny', '金额 · CNY'),
                      t('order.costSource', '来源'),
                      t('order.occurredAt', '发生时间'),
                      t('order.costRecorder', '记录人 / 备注'),
                    ]}
                  >
                    {costs.data.map((cost) => (
                      <tr key={String(cost.id)}>
                        <td>{cost.costItemName}</td>
                        <td className="quote-right">
                          {money(cost.amount, 'CNY')}
                        </td>
                        <td>
                          {cost.source === 'PURCHASE'
                            ? t('order.costSourcePurchase', '采购归集')
                            : t('order.costSourceManual', '人工录入')}
                        </td>
                        <td className={styles.muted}>
                          {dateText(cost.occurredAt)}
                        </td>
                        <td>
                          {cost.creatorName || '—'}
                          {cost.remark && (
                            <div className={styles.muted}>{cost.remark}</div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </GridTable>
                ) : costs.data ? (
                  <p className={`${styles.muted} py-6`}>
                    {t(
                      'order.costsEmptyHint',
                      '暂无成本；从启用的成本项中选择。',
                    )}
                  </p>
                ) : (
                  <QueryStatus
                    pending={costs.isPending}
                    error={costs.error}
                    retry={() => costs.refetch()}
                  />
                )}
              </Panel>
            </>
          ))}
        {tab === 'purchases' &&
          (canPurchaseQuery ? (
            <SalesOrderPurchasePanel order={order} onSaved={refresh} />
          ) : (
            <Panel title={t('order.purchaseTab', '关联采购')}>
              <Alert
                showIcon
                type="warning"
                title={t(
                  'order.purchaseNoPermission',
                  '当前账号无权查看关联采购。',
                )}
              />
            </Panel>
          ))}
        {tab === 'closing' &&
          (!canCost ? (
            <>
              <Alert
                showIcon
                type="warning"
                title={t('order.noCostPermission', '无成本及利润查看权限。')}
              />
              <SalesOrderProblemPanel order={order} />
              <SalesOrderHistory order={order} />
            </>
          ) : (
            <>
              <SalesOrderCompletionPanel
                order={order}
                completion={completion.data}
                completionPending={completion.isPending}
                completionError={completion.error}
                retryCompletion={() => void completion.refetch()}
                costs={costs.data}
                costsPending={costs.isPending}
                costsError={costs.error}
                retryCosts={() => void costs.refetch()}
                refresh={refresh}
                onShowPayments={() => setTab('payments')}
              />
              <SalesOrderProblemPanel order={order} />
              <SalesOrderHistory order={order} />
            </>
          ))}
      </div>
      {(paying || correcting) && (
        <SalesOrderPaymentModal
          order={order}
          accounts={accounts.data ?? []}
          correct={correcting}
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
            refresh();
          }}
        />
      )}
      {viewingPayment && (
        <ReviewModal
          id={viewingPayment.id}
          canReview={permissions.review}
          onSaved={refresh}
          onClose={() => setViewingPayment(undefined)}
        />
      )}
    </WorkspacePage>
  );
}

function GoodsTable({ order }: { order: Sales.Order }) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <GridTable
      minimum={980}
      alignRight={[3, 4, 5]}
      headers={[
        t('order.productImage', '商品图片'),
        t('order.detailSourceProduct', '来源 / 商品'),
        t('order.detailSpecSnapshot', '规格 / 快照'),
        t('order.detailUnitPrice', '单价'),
        t('order.quantity', '数量'),
        t('order.dealAmount', '成交金额'),
        t('order.lineRemark', '行备注'),
      ]}
    >
      {(order.items ?? []).map((line, index) => (
        <tr key={String(line.id ?? `${line.productName}-${index}`)}>
          <td>
            <Thumbnail
              images={
                line.itemSource === 'SKU' ? line.snapshot?.images : undefined
              }
              label={t('order.noImage', '暂无图片')}
              size={48}
            />
          </td>
          <td>
            <Tag className="!me-0 mb-1">
              {line.itemSource === 'SKU'
                ? t('order.systemItem', '系统商品')
                : t('order.manualItem', '手动录入')}
            </Tag>
            <strong className="block">
              {line.itemSource === 'SKU'
                ? line.snapshot?.productName
                : line.productName}
            </strong>
            <div className={`${styles.muted} font-mono`}>
              {line.itemSource === 'SKU'
                ? line.snapshot?.skuCode || '—'
                : t('order.onlyForThisOrder', '仅用于本订单')}
            </div>
          </td>
          <td>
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
                      ? t(
                          'order.quantityScaleSnapshot',
                          '快照锁定 · 精度 {scale} 位',
                          {
                            scale: line.snapshot.quantityScale,
                          },
                        )
                      : t('order.snapshotLocked', '快照锁定'),
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : t('order.manualFilled', '手动填写')}
            </div>
          </td>
          <td className="quote-right whitespace-nowrap">
            {money(line.unitPrice, order.currency)}
          </td>
          <td className="whitespace-nowrap">
            {line.quantity}{' '}
            {line.itemSource === 'SKU'
              ? line.snapshot?.unitName
              : line.unitName}
          </td>
          <td className="quote-right">
            {money(line.lineAmount ?? line.originalAmount, order.currency)}
            {(line.discountRate != null || line.discountedAmount != null) && (
              <div className={styles.muted}>
                {t('order.lineDiscountLabel', '行优惠')}{' '}
                {line.discountRate != null
                  ? line.discountRate / 10
                  : money(line.discountedAmount, order.currency)}
              </div>
            )}
          </td>
          <td className="whitespace-normal">{line.remark || '—'}</td>
        </tr>
      ))}
    </GridTable>
  );
}
