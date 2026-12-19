import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useIntl, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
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
  invoiceKey,
  OrderStatusTag,
  orderPath,
  PaymentStatusTag,
  paymentCategoryKey,
  paymentMethodKey,
  statusKey,
  Thumbnail,
  useOrderText,
} from '../shared';

export default function OrderDetail() {
  const t = useOrderText();
  const f = useFinanceText();
  const intl = useIntl();
  const permissions = useOrderPermissions();
  const { styles } = useStyles();
  const client = useQueryClient();
  const { id = '' } = useParams<{ id: string }>();
  const [tab, setTab] = useState(
    () => new URLSearchParams(window.location.search).get('tab') ?? 'goods',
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
  const refresh = () => {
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
    client.invalidateQueries({ queryKey: ['order-purchase-summary', id] });
    client.invalidateQueries({ queryKey: ['order-purchase-changes', id] });
    client.invalidateQueries({ queryKey: ['orders'] });
    client.invalidateQueries({ queryKey: ['review-payments'] });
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
      subtitle={`${order.customerName || '—'} · ${t(paymentMethodKey(order.paymentMethod))}`}
      badge={<OrderStatusTag status={order.status} />}
      actions={
        <>
          <Button onClick={() => history.push(orderPath)}>{t('back')}</Button>
          <SalesOrderActions order={order} detail onSaved={refresh} />
        </>
      }
    >
      <div className={styles.stack}>
        {order.status === 'COMPLETED' &&
          order.postingStatus === 'PENDING_POSTING' && (
            <Alert showIcon type="info" title={t('postingPendingAlert')} />
          )}
        {order.status === 'COMPLETED' && order.postingStatus === 'POSTED' && (
          <Alert showIcon type="success" title={t('postingPostedAlert')} />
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
              </div>
            }
          />
        )}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label={t('totalSale')}
            value={money(order.totalAmount, order.currency)}
            note={`${t('tax')} ${money(order.taxAmount, order.currency)}`}
          />
          <Stat
            label={t('receivable')}
            value={money(receivable, order.currency)}
            note={`${t('totalSale')} + ${t('tax')}`}
          />
          <Stat
            label={t('effectivePaid')}
            value={money(effective, order.currency)}
            note={`${t('pendingPaid')} ${money(pending, order.currency)}`}
          />
          <Stat
            label={t(
              cancelled
                ? 'confirmedBeforeCancel'
                : difference > 0
                  ? 'uncollected'
                  : 'overpaid',
            )}
            value={money(
              cancelled
                ? (order.confirmedBeforeCancel ?? 0)
                : Math.abs(difference),
              order.currency,
            )}
            note={t(statusKey(order.status))}
          />
        </div>
        <section className={`${styles.panel} ${styles.padded}`}>
          <h2>{t('orderInfo')}</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Fact label={t('salesperson')} value={order.salespersonName} />
            <Fact label={t('agent')} value={order.agentName || t('noAgent')} />
            {order.salespersonCommissionRate != null && (
              <Fact
                label={t('commissionRate')}
                value={`${order.salespersonCommissionRate}%`}
              />
            )}
            {order.agentId &&
              order.agentCommissionShareRate != null &&
              order.agentProfitShareRate != null && (
                <Fact
                  label={t('agentRates')}
                  value={`${order.agentCommissionShareRate}% / ${order.agentProfitShareRate}%`}
                />
              )}
            <Fact label={t('creator')} value={order.creatorName || '—'} />
            <Fact label={t('createdAt')} value={dateText(order.gmtCreate)} />
            <Fact
              label={t('sourceQuote')}
              value={order.quotationNumber || t('sourceDirect')}
            />
            <Fact
              label={t('paymentMethodLabel')}
              value={t(paymentMethodKey(order.paymentMethod))}
            />
            <Fact
              label={t('invoiceType')}
              value={t(invoiceKey(order.invoiceType))}
            />
            <Fact
              label={t('tax')}
              value={money(order.taxAmount, order.currency)}
            />
          </dl>
          {order.remark && (
            <p className={`${styles.prose} mt-4`}>{order.remark}</p>
          )}
        </section>
        <nav className="flex flex-wrap gap-1" aria-label={t('sections')}>
          {[
            ['goods', t('goodsDetail')],
            ...(permissions.receipt
              ? [
                  [
                    'payments',
                    `${t('paymentRecords')} (${payments.data?.total ?? 0})`,
                  ],
                ]
              : []),
            ['costs', t('costRecords')],
            ['completion', t('completionRecord')],
            ['problems', `${t('problemRecords')} (${order.problemCount ?? 0})`],
            ['history', t('changeHistory')],
          ].map(([value, label]) => (
            <Button
              key={value}
              type={tab === value ? 'primary' : 'text'}
              onClick={() => setTab(value)}
            >
              {label}
            </Button>
          ))}
        </nav>
        {tab === 'goods' && (
          <>
            <Panel title={t('goodsDetail')}>
              <GoodsTable order={order} />
            </Panel>
            <Panel title={t('customerShipping')}>
              <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Fact label={t('customerName')} value={order.customerName} />
                <Fact
                  label={t('contactName')}
                  value={order.contactName || '—'}
                />
                <Fact
                  label={t('contactPhone')}
                  value={order.contactPhone || '—'}
                />
                <Fact
                  label={t('recipient')}
                  value={order.shippingRecipient || '—'}
                />
                <Fact
                  label={t('recipientPhone')}
                  value={order.shippingPhone || '—'}
                />
                <Fact
                  label={t('address')}
                  value={order.shippingAddress || '—'}
                />
              </dl>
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
                        <div className={styles.templateActions}>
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
                <footer className={styles.templatePager}>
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
                <Stat
                  label={t('purchaseCost')}
                  value={money(purchaseCost, 'CNY')}
                  note={t('purchaseCostHint')}
                />
                <Stat label={t('otherCost')} value={money(otherCost, 'CNY')} />
                <Stat
                  label={t('totalCost')}
                  value={money(purchaseCost + otherCost, 'CNY')}
                />
                <Stat
                  label={t('profit')}
                  value={
                    closed
                      ? money(completion.data?.profitAmount ?? 0, 'CNY')
                      : '—'
                  }
                  note={t('profitHint')}
                />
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
              <SalesOrderPurchasePanel order={order} onSaved={refresh} />
            </>
          ))}
        {tab === 'completion' &&
          (!canCost ? (
            <Alert showIcon type="warning" title={t('noCostPermission')} />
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
              <SalesOrderPurchasePanel order={order} onSaved={refresh} />
              <SalesOrderProblemPanel order={order} />
            </>
          ))}
        {tab === 'problems' && <SalesOrderProblemPanel order={order} />}
        {tab === 'history' && <SalesOrderHistory order={order} />}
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

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-solid border-current/10 bg-white/[0.02] px-4 py-3">
      <span className="text-[12px] opacity-65">{label}</span>
      <strong className="mt-1 block text-[19px]">{value}</strong>
      {note && (
        <small className="mt-1 block text-[12px] opacity-65">{note}</small>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] opacity-65">{label}</dt>
      <dd className="mt-1 break-words">{value}</dd>
    </div>
  );
}

function GoodsTable({ order }: { order: Sales.Order }) {
  const t = useOrderText();
  const { styles } = useStyles();
  return (
    <GridTable
      minimum={900}
      alignRight={[3, 4]}
      headers={[
        t('productInfo'),
        t('source'),
        t('quantity'),
        t('unitPrice'),
        t('subtotal'),
        t('lineRemark'),
      ]}
    >
      {(order.items ?? []).map((line, index) => (
        <tr key={String(line.id ?? `${line.productName}-${index}`)}>
          <td>
            <div className="flex gap-3">
              <Thumbnail
                images={
                  line.itemSource === 'SKU' ? line.snapshot?.images : undefined
                }
                label={t('noImage')}
                size={48}
              />
              <div className="min-w-0">
                <strong>
                  {line.itemSource === 'SKU'
                    ? line.snapshot?.productName
                    : line.productName}
                </strong>
                <div className={`${styles.muted} font-mono`}>
                  {line.itemSource === 'SKU'
                    ? [line.snapshot?.skuCode, line.snapshot?.specificationText]
                        .filter(Boolean)
                        .join(' · ')
                    : [line.specification].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
          </td>
          <td>{t(line.itemSource === 'SKU' ? 'systemItem' : 'manualItem')}</td>
          <td>
            {line.quantity}{' '}
            {line.itemSource === 'SKU'
              ? line.snapshot?.unitName
              : line.unitName}
          </td>
          <td className="quote-right">
            {money(line.unitPrice, order.currency)}
          </td>
          <td className="quote-right">
            {money(line.lineAmount ?? line.originalAmount, order.currency)}
          </td>
          <td>{line.remark || '—'}</td>
        </tr>
      ))}
    </GridTable>
  );
}
