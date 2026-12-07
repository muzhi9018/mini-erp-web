import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Modal } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { listCostItemOptions } from '@/services/finance/costItem';
import { getCompletion, listOrderCosts } from '@/services/finance/orderFinance';
import { listOrderPayments } from '@/services/finance/orderPayment';
import { listPaymentAccountOptions } from '@/services/finance/paymentAccount';
import { getOrder } from '@/services/sales/order';
import { useStyles } from '../../shared/style';
import {
  dateText,
  GridTable,
  money,
  Paginator,
  Panel,
  QueryStatus,
} from '../../shared/ui';
import CompletionModal from '../CompletionModal';
import CostModal from '../CostModal';
import PaymentModal from '../PaymentModal';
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
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const client = useQueryClient();
  const { id = '' } = useParams<{ id: string }>();
  const [tab, setTab] = useState('goods');
  const [paymentPage, setPaymentPage] = useState(1);
  const [paying, setPaying] = useState(false);
  const [correcting, setCorrecting] = useState<Finance.Payment>();
  const [costing, setCosting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [viewingPayment, setViewingPayment] = useState<Finance.Payment>();
  const canFinancePay = hasPermission('finance-manager:order-payment:create');
  const canSalesPay = hasPermission('sales-manager:order:payment-create');
  const canPay = canSalesPay || canFinancePay;
  const canCost = hasPermission('finance-manager:order-cost:query');
  const canCostCreate = hasPermission('finance-manager:order-cost:create');
  const canComplete = hasPermission('finance-manager:order-completion:create');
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
    enabled: Boolean(id),
    retry: false,
  });
  const costs = useQuery({
    queryKey: ['order-costs', id],
    queryFn: () => listOrderCosts(id),
    enabled: Boolean(id) && canCost,
    retry: false,
  });
  const completion = useQuery({
    queryKey: ['order-completion', id],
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
  const closed = order.status === 'COMPLETED';
  const cents = (costs: Finance.OrderCost[] | undefined, purchase: boolean) =>
    (costs ?? [])
      .filter((cost) => (cost.source === 'PURCHASE') === purchase)
      .reduce((sum, cost) => sum + Math.round(cost.amount * 100), 0) / 100;
  const purchaseCost = cents(costs.data, true);
  const otherCost = cents(costs.data, false);
  return (
    <WorkspacePage
      title={order.orderNumber}
      subtitle={`${order.customerName} · ${t(paymentMethodKey(order.paymentMethod))}`}
      badge={<OrderStatusTag status={order.status} />}
      actions={
        <>
          <Button onClick={() => history.push(orderPath)}>{t('back')}</Button>
          {canComplete && order.status === 'PENDING_COMPLETION' && (
            <Button type="primary" onClick={() => setCompleting(true)}>
              {t('completeOrder')}
            </Button>
          )}
        </>
      }
    >
      <div className={styles.stack}>
        {closed && <Alert showIcon type="success" title={t('closedNotice')} />}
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
            label={t(difference > 0 ? 'uncollected' : 'overpaid')}
            value={money(Math.abs(difference), order.currency)}
            note={t(statusKey(order.status))}
          />
        </div>
        <section className={`${styles.panel} ${styles.padded}`}>
          <h2>{t('orderInfo')}</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Fact label={t('salesperson')} value={order.salespersonName} />
            <Fact label={t('agent')} value={order.agentName || t('noAgent')} />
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
            [
              'payments',
              `${t('paymentRecords')} (${payments.data?.total ?? 0})`,
            ],
            ['costs', t('costRecords')],
            ['completion', t('completionRecord')],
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
        {tab === 'payments' && (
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
              title={t('paymentSummary', {
                receivable: money(receivable, order.currency),
                effective: money(effective, order.currency),
                pending: money(pending, order.currency),
              })}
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
                            {t('view')}
                          </Button>
                          {canSalesPay &&
                            !canFinancePay &&
                            !closed &&
                            payment.source === 'SALESPERSON' &&
                            payment.status === 'REJECTED' && (
                              <Button
                                type="link"
                                size="small"
                                onClick={() => setCorrecting(payment)}
                              >
                                {t('correctPayment')}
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
                <Alert
                  className="mt-4"
                  showIcon
                  type="warning"
                  title={t('purchaseNotice')}
                />
              </Panel>
            </>
          ))}
        {tab === 'completion' &&
          (!canCost ? (
            <Alert showIcon type="warning" title={t('noCostPermission')} />
          ) : closed && completion.isPending ? (
            <QueryStatus pending />
          ) : completion.error ? (
            <QueryStatus
              error={completion.error}
              retry={() => completion.refetch()}
            />
          ) : closed && completion.data ? (
            <Panel title={t('completionRecord')}>
              <dl className={`${styles.total} !mt-0`}>
                <div>
                  <dt>{t('settlementAmount')}</dt>
                  <dd>{money(completion.data.settlementAmount, 'CNY')}</dd>
                </div>
                <div>
                  <dt>{t('purchaseCost')}</dt>
                  <dd>{money(completion.data.purchaseCostAmount, 'CNY')}</dd>
                </div>
                <div>
                  <dt>{t('otherCost')}</dt>
                  <dd>{money(completion.data.otherCostAmount, 'CNY')}</dd>
                </div>
                <div>
                  <dt>{t('totalCost')}</dt>
                  <dd>{money(completion.data.totalCostAmount, 'CNY')}</dd>
                </div>
                <div>
                  <dt>{t('profit')}</dt>
                  <dd>{money(completion.data.profitAmount, 'CNY')}</dd>
                </div>
                <div>
                  <dt>{t('referenceRateLabel')}</dt>
                  <dd>
                    {completion.data.referenceRate == null
                      ? t('rateNotApplicable')
                      : `${completion.data.referenceRate} · ${t(
                          completion.data.referenceRateSource === 'MANUAL'
                            ? 'rateManual'
                            : completion.data.referenceRateSource === 'DERIVED'
                              ? 'rateDerived'
                              : 'rateNotApplicable',
                        )}`}
                  </dd>
                </div>
                <div>
                  <dt>{t('completedBy')}</dt>
                  <dd>
                    {completion.data.creatorName || '—'} ·{' '}
                    {dateText(completion.data.gmtCreate)}
                  </dd>
                </div>
              </dl>
              <Alert
                className="mt-4"
                showIcon
                type="success"
                title={t('completionSavedNotice')}
              />
            </Panel>
          ) : (
            <Panel title={t('completionRecord')}>
              <div className="grid gap-3 py-6 text-center">
                <p className={styles.muted}>{t('completionEmptyHint')}</p>
                {canComplete && order.status === 'PENDING_COMPLETION' && (
                  <div>
                    <Button type="primary" onClick={() => setCompleting(true)}>
                      {t('completeOrder')}
                    </Button>
                  </div>
                )}
              </div>
            </Panel>
          ))}
      </div>
      {(paying || correcting) && (
        <PaymentModal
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
            refresh();
          }}
        />
      )}
      {costing && (
        <CostModal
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
      {completing && (
        <CompletionModal
          order={order}
          onCancel={() => setCompleting(false)}
          onSaved={() => {
            setCompleting(false);
            refresh();
          }}
        />
      )}
      {viewingPayment && (
        <PaymentDetail
          payment={viewingPayment}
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

function PaymentDetail({
  payment,
  onClose,
}: {
  payment: Finance.Payment;
  onClose: () => void;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  return (
    <Modal
      open
      width={640}
      title={t('paymentDetail')}
      onCancel={onClose}
      footer={<Button onClick={onClose}>{t('close')}</Button>}
    >
      <div className={styles.stack}>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact
            label={t('paymentCategory')}
            value={t(paymentCategoryKey(payment.category))}
          />
          <Fact
            label={t('amount')}
            value={money(payment.amount, payment.orderCurrency)}
          />
          <Fact label={t('account')} value={payment.accountTitle} />
          <Fact label={t('accountNo')} value={payment.accountNo} />
          <Fact label={t('accountName')} value={payment.accountName} />
          <Fact
            label={t('bank')}
            value={
              [payment.bankName, payment.branchName]
                .filter(Boolean)
                .join(' / ') || '—'
            }
          />
          <Fact label={t('paidAt')} value={dateText(payment.paidAt)} />
          <Fact
            label={t('paymentStatus')}
            value={t(
              payment.status === 'EFFECTIVE'
                ? 'paymentEffective'
                : payment.status === 'REJECTED'
                  ? 'paymentRejected'
                  : 'paymentPending',
            )}
          />
          <Fact
            label={t('paymentSource')}
            value={payment.recorderName || '—'}
          />
          <Fact label={t('reviewer')} value={payment.reviewerName || '—'} />
        </dl>
        {payment.remark && <p className={styles.prose}>{payment.remark}</p>}
        {payment.rejectReason && (
          <Alert showIcon type="error" title={payment.rejectReason} />
        )}
        <div>
          <h3 className="font-semibold">{t('voucher')}</h3>
          {payment.attachments?.length ? (
            <ul className="mt-2 grid gap-2">
              {payment.attachments.map((file) => (
                <li key={String(file.id)}>
                  <a
                    href={file.previewUrl ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {file.originalName}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>{t('noVoucher')}</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
