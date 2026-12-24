import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useIntl, useParams } from '@umijs/max';
import { Alert, Button, Descriptions, Tag } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { ReviewModal } from '@/pages/finance-manager/sales-order-payment';
import { toCents, useFinanceText } from '@/pages/finance-manager/shared';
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
  useOrderText,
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
  const t = useOrderText();
  const f = useFinanceText();
  const intl = useIntl();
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
        title={t('orderDetail')}
        actions={
          <Button onClick={() => history.push(orderPath)}>{t('back')}</Button>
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
    ? t('confirmedBeforeCancel')
    : effective > receivable
      ? t('overpaid')
      : t('uncollected');
  const differenceValue = cancelled
    ? (order.confirmedBeforeCancel ?? 0)
    : Math.round(Math.abs(difference) * 100) / 100;
  const differenceNote = cancelled
    ? t('cancelled')
    : effective === receivable
      ? t('settled')
      : t(statusKey(order.status));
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
      subtitle={`${order.customerName || '—'} · ${t(
        order.source === 'QUOTATION' ? 'sourceQuotation' : 'sourceDirect',
      )} · ${t(statusKey(order.status))}`}
      badge={<OrderStatusTag status={order.status} />}
      actions={
        <>
          <Button onClick={() => history.push(orderPath)}>{t('back')}</Button>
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
              title={t('postingPendingAlert')}
              description={
                completion.data
                  ? t('postingPendingDescription', {
                      version: completion.data.version,
                      planAt: completion.data.autoPostAt
                        ? dateText(completion.data.autoPostAt)
                        : '—',
                      error:
                        completion.data.lastPostingFailure?.failureReason ?? '',
                    })
                  : undefined
              }
            />
          )}
        {order.status === 'COMPLETED' && order.postingStatus === 'POSTED' && (
          <Alert
            showIcon
            type="success"
            title={t('postingPostedAlert')}
            description={t('postingPostedDescription', {
              source: t(
                order.postingSource === 'AUTO'
                  ? 'postingSourceAuto'
                  : 'postingSourceManual',
              ),
              time: order.postedAt ? dateText(order.postedAt) : '—',
              version:
                completion.data?.version ?? order.completionVersion ?? '—',
            })}
          />
        )}
        {order.status === 'COMPLETED' && order.postingStatus === 'LEGACY' && (
          <Alert showIcon type="info" title={t('postingLegacyAlert')} />
        )}
        {cancelled && (
          <Alert
            showIcon
            type="warning"
            title={t('cancelledNotice')}
            description={
              <div className="grid gap-1">
                <p>
                  {t('cancelReason')}: {order.cancelReason}
                </p>
                <p>
                  {t('cancelledBy')}: {order.cancelledBy} ·{' '}
                  {order.cancelRoleCode} · {dateText(order.cancelledAt ?? '')}
                </p>
                <p>
                  {t('confirmedBeforeCancel')}:{' '}
                  {money(order.confirmedBeforeCancel ?? 0, order.currency)}
                </p>
                {order.statusBeforeCancel && (
                  <p>
                    {t('statusBeforeCancelLabel')}:{' '}
                    {t(statusKey(order.statusBeforeCancel))}
                  </p>
                )}
                <p>{t('cancelledReceiptBoundary')}</p>
              </div>
            }
          />
        )}
        <section className={styles.stats}>
          {[
            {
              label: t('totalSale'),
              value: money(order.totalAmount, order.currency),
              note: `${t('tax')} ${money(order.taxAmount, order.currency)}`,
            },
            {
              label: t('receivableTaxIncluded'),
              value: money(receivable, order.currency),
              note: `${t('totalSale')} + ${t('tax')}`,
            },
            {
              label: cancelled ? t('cancelledEffective') : t('effectivePaid'),
              value: money(effective, order.currency),
              note: cancelled
                ? t('allReceiptsVoidedNote')
                : `${t('pendingPaid')} ${money(pending, order.currency)}`,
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
        <nav className={styles.orderTabs} aria-label={t('sections')}>
          {[
            ['goods', t('goodsDetail')],
            ...(permissions.receipt
              ? [
                  [
                    'payments',
                    payments.data
                      ? `${t('paymentRecords')} (${payments.data.total})`
                      : t('paymentRecords'),
                  ],
                ]
              : []),
            ['costs', t('costRecords')],
            ['purchases', t('purchaseTab')],
            ['closing', t('closingTab')],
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
            <Panel title={t('goodsDetail')}>
              <GoodsTable order={order} />
            </Panel>
            <Panel title={t('customerShipping')}>
              <Descriptions
                layout="vertical"
                colon={false}
                size="small"
                column={{ xs: 1, sm: 2, xl: 4 }}
                styles={{ content: { overflowWrap: 'anywhere' } }}
                items={[
                  {
                    label: t('customerName'),
                    children: order.customerName,
                  },
                  {
                    label: t('contactName'),
                    children: order.contactName || '—',
                  },
                  {
                    label: t('contactPhone'),
                    children: order.contactPhone || '—',
                  },
                  {
                    label: t('recipient'),
                    children: order.shippingRecipient || '—',
                  },
                  {
                    label: t('recipientPhone'),
                    children: order.shippingPhone || '—',
                  },
                  {
                    label: t('address'),
                    children: order.shippingAddress || '—',
                  },
                ]}
              />
            </Panel>
          </>
        )}
        {tab === 'payments' && permissions.receipt && (
          <Panel
            title={t('paymentRecords')}
            action={
              canPay && !closed ? (
                <Button type="primary" onClick={() => setPaying(true)}>
                  {t('recordPayment')}
                </Button>
              ) : undefined
            }
          >
            <Alert
              showIcon
              type="info"
              title={
                cancelled
                  ? t('cancelledReceiptSummary', {
                      confirmed: money(
                        order.confirmedBeforeCancel ?? 0,
                        order.currency,
                      ),
                    })
                  : t('paymentSummary', {
                      receivable: money(receivable, order.currency),
                      effective: money(effective, order.currency),
                      pending: money(pending, order.currency),
                    })
              }
            />
            {payments.data?.records.length ? (
              <>
                <GridTable
                  minimum={920}
                  alignRight={[1]}
                  headers={[
                    t('paymentCategory'),
                    t('amount'),
                    t('account'),
                    t('paymentSource'),
                    t('paymentStatus'),
                    t('paidAt'),
                    t('actions'),
                  ]}
                >
                  {payments.data.records.map((payment) => (
                    <tr key={String(payment.id)}>
                      <td>{t(paymentCategoryKey(payment.category))}</td>
                      <td className="quote-right">
                        {money(payment.amount, order.currency)}
                      </td>
                      <td>
                        {payment.accountTitle}
                        <div className={styles.muted}>{payment.accountNo}</div>
                      </td>
                      <td>
                        {t(
                          payment.source === 'FINANCE'
                            ? 'paymentSourceFinance'
                            : 'paymentSourceSales',
                        )}
                        <div className={styles.muted}>
                          {payment.recorderName || '—'}
                        </div>
                      </td>
                      <td>
                        <PaymentStatusTag status={payment.status} />
                        <div className={styles.muted}>
                          {payment.status === 'VOIDED'
                            ? t('orderStatusCancelled')
                            : `V${payment.version}`}
                        </div>
                        {payment.status === 'EFFECTIVE' &&
                          (toCents(payment.providerRefundedAmount ?? 0) ?? 0n) >
                            0n && (
                            <div className="mt-1 text-xs tabular-nums text-[var(--ant-color-warning-text-active)]">
                              {f('providerRefundInlineTag', {
                                amount: money(
                                  payment.providerRefundedAmount ?? 0,
                                  order.currency,
                                ),
                              })}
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
                              ? f('providerRefundViewOrRecord')
                              : t('view')}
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
                                {t(
                                  payment.status === 'PENDING'
                                    ? 'editPendingPayment'
                                    : 'correctPayment',
                                )}
                              </Button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </GridTable>
                <footer className={styles.listPager}>
                  <span className={styles.muted}>
                    {t('recordCount', { count: payments.data.total })}
                  </span>
                  <Paginator
                    page={paymentPage}
                    total={payments.data.total}
                    onChange={setPaymentPage}
                  />
                </footer>
              </>
            ) : payments.data ? (
              <p className={`${styles.muted} py-6`}>{t('paymentsEmptyHint')}</p>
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
                      {f('providerRefundSectionTitle')}
                    </h3>
                    <span className={styles.muted}>
                      {f('providerRefundOrderNoLedgerHint', {
                        currency: order.currency,
                      })}
                    </span>
                  </div>
                  <GridTable
                    minimum={840}
                    alignRight={[1]}
                    headers={[
                      f('providerRefundTimeLabel'),
                      `${f('providerRefundAmountLabel')} (${order.currency})`,
                      f('account'),
                      f('providerRefundReasonLabel'),
                      f('recorder'),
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
              title={t('costRecords')}
              action={
                canCostCreate && !closed ? (
                  <Button onClick={() => setCosting(true)}>
                    {t('addCost')}
                  </Button>
                ) : undefined
              }
            >
              <Alert showIcon type="warning" title={t('noCostPermission')} />
            </Panel>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: t('purchaseCost'),
                    value: money(purchaseCost, 'CNY'),
                    note: t('purchaseCostHint'),
                  },
                  {
                    label: t('otherCost'),
                    value: money(otherCost, 'CNY'),
                    note: t('otherCostHint'),
                  },
                  {
                    label: t('totalCost'),
                    value: money(purchaseCost + otherCost, 'CNY'),
                    note: t('totalCostHint'),
                  },
                  {
                    label: t('profit'),
                    value: cancelled
                      ? '—'
                      : closed
                        ? money(completion.data?.profitAmount ?? 0, 'CNY')
                        : '—',
                    note: cancelled
                      ? t('profitCancelledHint')
                      : closed
                        ? t('profitHint')
                        : t('profitPendingHint'),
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
                title={t('costRecords')}
                action={
                  canCostCreate && !closed ? (
                    <Button onClick={() => setCosting(true)}>
                      {t('addCost')}
                    </Button>
                  ) : undefined
                }
              >
                {costs.data?.length ? (
                  <GridTable
                    minimum={760}
                    alignRight={[1]}
                    headers={[
                      t('costItem'),
                      t('costAmountCny'),
                      t('costSource'),
                      t('occurredAt'),
                      t('costRecorder'),
                    ]}
                  >
                    {costs.data.map((cost) => (
                      <tr key={String(cost.id)}>
                        <td>{cost.costItemName}</td>
                        <td className="quote-right">
                          {money(cost.amount, 'CNY')}
                        </td>
                        <td>
                          {t(
                            cost.source === 'PURCHASE'
                              ? 'costSourcePurchase'
                              : 'costSourceManual',
                          )}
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
                    {t('costsEmptyHint')}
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
            <Panel title={t('purchaseTab')}>
              <Alert
                showIcon
                type="warning"
                title={t('purchaseNoPermission')}
              />
            </Panel>
          ))}
        {tab === 'closing' &&
          (!canCost ? (
            <>
              <Alert showIcon type="warning" title={t('noCostPermission')} />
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
  const t = useOrderText();
  const { styles } = useStyles();
  return (
    <GridTable
      minimum={980}
      alignRight={[3, 4, 5]}
      headers={[
        t('productImage'),
        t('detailSourceProduct'),
        t('detailSpecSnapshot'),
        t('detailUnitPrice'),
        t('quantity'),
        t('dealAmount'),
        t('lineRemark'),
      ]}
    >
      {(order.items ?? []).map((line, index) => (
        <tr key={String(line.id ?? `${line.productName}-${index}`)}>
          <td>
            <Thumbnail
              images={
                line.itemSource === 'SKU' ? line.snapshot?.images : undefined
              }
              label={t('noImage')}
              size={48}
            />
          </td>
          <td>
            <Tag className="!me-0 mb-1">
              {t(line.itemSource === 'SKU' ? 'systemItem' : 'manualItem')}
            </Tag>
            <strong className="block">
              {line.itemSource === 'SKU'
                ? line.snapshot?.productName
                : line.productName}
            </strong>
            <div className={`${styles.muted} font-mono`}>
              {line.itemSource === 'SKU'
                ? line.snapshot?.skuCode || '—'
                : t('onlyForThisOrder')}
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
                      ? t('snapshotVersion', {
                          product: line.snapshot.version,
                          sku: line.snapshot.sourceSkuVersion ?? '—',
                        })
                      : null,
                    line.snapshot?.quantityScale != null
                      ? t('quantityScaleSnapshot', {
                          scale: line.snapshot.quantityScale,
                        })
                      : t('snapshotLocked'),
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : t('manualFilled')}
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
                {t('lineDiscountLabel')}{' '}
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
