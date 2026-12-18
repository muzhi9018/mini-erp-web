import { PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Modal,
  Progress,
  Select,
  Tag,
} from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { cny } from '@/pages/finance-manager/shared';
import { useProblemText } from '@/pages/sales-manager/problem-order/shared';
import { listQuotations } from '@/services/sales/quotation';
import { listOrders } from '@/services/sales/salesOrder';
import { useStyles } from '../shared/style';
import {
  dateText,
  GridTable,
  money,
  Paginator,
  QueryStatus,
} from '../shared/ui';
import { PostingStatusTag } from './completionShared';
import ProfileFilter from './ProfileFilter';
import SalesOrderActions from './SalesOrderActions';
import {
  invoiceKey,
  OrderStatusTag,
  orderDetailPath,
  orderPath,
  paymentMethodKey,
  useOrderText,
} from './shared';

const { RangePicker } = DatePicker;

export default function OrderList() {
  const t = useOrderText();
  const pt = useProblemText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const user = initialState?.currentUser;
  const identity = JSON.stringify([
    user?.id,
    user?.roleCode,
    user?.permissionCodes?.toSorted(),
  ]);
  const { queryFor, setQuery } = useModel('orderFilters');
  const remembered = queryFor(identity);
  const canCreate =
    user?.roleCode?.toUpperCase() === 'SALES' &&
    hasPermission('sales-manager:sales-order:create');
  const canQuote = hasPermission('sales-manager:quotation:query');
  const [orderNumber, setOrderNumber] = useState(remembered.orderNumber ?? '');
  const [customerName, setCustomerName] = useState(
    remembered.customerName ?? '',
  );
  const canAll =
    ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(
      user?.roleCode?.toUpperCase() ?? '',
    ) && hasPermission('sales-manager:sales-order:query-all');
  const canSalespeople =
    canAll && hasPermission('team-manager:salesperson:query');
  const canAgents = canAll && hasPermission('team-manager:agent:query');
  const [salespersonId, setSalespersonId] = useState<string | undefined>(
    remembered.salespersonId,
  );
  const [agentId, setAgentId] = useState<string | undefined>(
    remembered.agentId,
  );
  const [applied, setApplied] =
    useState<Omit<Sales.OrderQuery, 'pageNum' | 'pageSize'>>(remembered);
  const [status, setStatus] = useState<Sales.OrderStatus | undefined>(
    remembered.status,
  );
  const [currency, setCurrency] = useState<Sales.Currency | undefined>(
    remembered.currency,
  );
  const [paymentMethod, setPaymentMethod] = useState<
    Sales.PaymentMethod | undefined
  >(remembered.paymentMethod);
  const [range, setRange] = useState<[string?, string?]>([
    remembered.createdFrom,
    remembered.createdTo,
  ]);
  const [page, setPage] = useState(remembered.pageNum);
  const [quoting, setQuoting] = useState(false);
  const validDates = !range[0] || !range[1] || range[0] <= range[1];
  const params: Sales.OrderQuery = { ...applied, pageNum: page, pageSize: 15 };
  const applyFilters = () => {
    if (!validDates) return;
    const next = {
      orderNumber: orderNumber.trim() || undefined,
      customerName: customerName.trim() || undefined,
      status,
      currency,
      paymentMethod,
      salespersonId: canSalespeople ? salespersonId : undefined,
      agentId: canAgents ? agentId : undefined,
      createdFrom: range[0],
      createdTo: range[1],
    };
    setApplied(next);
    setQuery(identity, { ...next, pageNum: 1, pageSize: 15 });
    setPage(1);
  };
  const query = useQuery({
    queryKey: ['orders', params],
    queryFn: () => listOrders(params),
    retry: false,
  });
  const resetFilters = () => {
    setApplied({});
    setQuery(identity, { pageNum: 1, pageSize: 15 });
    setSalespersonId(undefined);
    setAgentId(undefined);
    setOrderNumber('');
    setCustomerName('');
    setStatus(undefined);
    setCurrency(undefined);
    setPaymentMethod(undefined);
    setRange([undefined, undefined]);
    setPage(1);
  };
  return (
    <WorkspacePage
      title={t('management')}
      subtitle={t('subtitle')}
      actions={
        <>
          {canCreate && canQuote && (
            <Button onClick={() => setQuoting(true)}>
              {t('quoteTransfer')}
            </Button>
          )}
          {canCreate && (
            <Button
              type="primary"
              icon={<PlusOutlined aria-hidden="true" />}
              onClick={() => history.push(`${orderPath}/create`)}
            >
              {t('newOrder')}
            </Button>
          )}
        </>
      }
    >
      <section className={`${styles.panel} ${styles.quoteList}`}>
        <div className={styles.filters}>
          <Input
            className={styles.search}
            aria-label={t('findOrderNumber')}
            placeholder={t('findOrderNumber')}
            allowClear
            maxLength={64}
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
          />
          <Input
            className={styles.search}
            aria-label={t('findCustomer')}
            placeholder={t('findCustomer')}
            allowClear
            maxLength={256}
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
          />
          <Select
            aria-label={t('state')}
            className="w-[120px]"
            allowClear
            placeholder={t('allStates')}
            value={status}
            options={(
              [
                'RECEIVING',
                'PENDING_COMPLETION',
                'COMPLETED',
                'CANCELLED',
              ] as const
            ).map((value) => ({
              value,
              label: t(
                value === 'CANCELLED'
                  ? 'cancelled'
                  : value === 'COMPLETED'
                    ? 'completed'
                    : value === 'PENDING_COMPLETION'
                      ? 'pendingCompletion'
                      : 'receiving',
              ),
            }))}
            onChange={(value) => setStatus(value)}
          />
          <Select
            aria-label={t('currency')}
            className="w-[118px]"
            allowClear
            placeholder={t('allCurrencies')}
            value={currency}
            options={(['CNY', 'TWD'] as const).map((value) => ({
              value,
              label: value,
            }))}
            onChange={(value) => setCurrency(value)}
          />
          <Select
            aria-label={t('paymentMethodLabel')}
            className="w-[148px]"
            allowClear
            placeholder={t('allPaymentMethods')}
            value={paymentMethod}
            options={(
              ['DEPOSIT_BALANCE', 'FULL', 'CASH_ON_DELIVERY'] as const
            ).map((value) => ({
              value,
              label: t(paymentMethodKey(value)),
            }))}
            onChange={(value) => setPaymentMethod(value)}
          />
          {canSalespeople && (
            <ProfileFilter
              kind="salesperson"
              value={salespersonId}
              onChange={setSalespersonId}
            />
          )}
          {canAgents && (
            <ProfileFilter kind="agent" value={agentId} onChange={setAgentId} />
          )}
          <span className={styles.muted}>{t('created')}</span>
          <RangePicker
            aria-label={t('created')}
            value={[
              range[0] ? dayjs(range[0]) : null,
              range[1] ? dayjs(range[1]) : null,
            ]}
            format="YYYY-MM-DD"
            allowEmpty={[true, true]}
            onChange={(values) =>
              setRange([
                values?.[0]?.format('YYYY-MM-DD'),
                values?.[1]?.format('YYYY-MM-DD'),
              ])
            }
          />
          <Button type="primary" onClick={applyFilters} disabled={!validDates}>
            {t('search')}
          </Button>
          <Button type="link" onClick={resetFilters}>
            {t('reset')}
          </Button>
        </div>
        {!validDates && (
          <div className="p-4">
            <Alert showIcon type="error" title={t('dateInvalid')} />
          </div>
        )}
        {query.data?.records.length ? (
          <>
            <GridTable
              minimum={1320}
              alignRight={[3, 4]}
              headers={[
                t('orderNumber'),
                t('customer'),
                t('salespersonAgent'),
                t('amount'),
                t('progress'),
                t('state'),
                t('postingStatusLabel'),
                t('createdAt'),
                t('actions'),
              ]}
            >
              {query.data.records.map((row) => {
                const receivable =
                  row.receivableAmount ?? row.totalAmount + row.taxAmount;
                const effective = row.effectivePaymentAmount ?? 0;
                const percent =
                  receivable > 0
                    ? Math.min(100, (effective / receivable) * 100)
                    : 100;
                return (
                  <tr key={String(row.id)}>
                    <td className={styles.listTitle}>
                      <Link to={orderDetailPath(row.id)}>
                        {row.orderNumber}
                      </Link>
                      <span className={`${styles.muted} font-mono`}>
                        {t(
                          row.source === 'QUOTATION'
                            ? 'sourceQuotation'
                            : 'sourceDirect',
                        )}
                      </span>
                    </td>
                    <td>
                      <strong>{row.customerName || '—'}</strong>
                      <div className={styles.muted}>
                        {row.contactName || t('notFilled')}
                      </div>
                    </td>
                    <td>
                      {row.salespersonName || '—'}
                      <div className={styles.muted}>
                        {row.agentName || t('noAgent')}
                      </div>
                    </td>
                    <td className="quote-right whitespace-nowrap">
                      <strong>{money(row.totalAmount, row.currency)}</strong>
                      <div className={styles.amountCaption}>
                        {t('tax')} {money(row.taxAmount, row.currency)}
                      </div>
                    </td>
                    <td className="min-w-[170px]">
                      <div className={`${styles.money}`}>
                        {money(effective, row.currency)} /{' '}
                        {money(receivable, row.currency)}
                      </div>
                      <Progress
                        percent={percent}
                        showInfo={false}
                        size="small"
                        strokeColor={
                          row.status === 'COMPLETED' ? 'green' : undefined
                        }
                      />
                      <div className={styles.muted}>
                        {t(
                          row.status === 'CANCELLED'
                            ? 'confirmedBeforeCancel'
                            : 'pendingPaid',
                        )}{' '}
                        {money(
                          row.status === 'CANCELLED'
                            ? (row.confirmedBeforeCancel ?? 0)
                            : (row.pendingPaymentAmount ?? 0),
                          row.currency,
                        )}
                      </div>
                    </td>
                    <td>
                      <OrderStatusTag status={row.status} />
                      <div className={styles.muted}>
                        {t(invoiceKey(row.invoiceType))}
                      </div>
                    </td>
                    <td className="min-w-[210px]">
                      {row.postingStatus ? (
                        <div className="grid gap-1">
                          <PostingStatusTag
                            status={row.postingStatus}
                            failure={row.hasPostingFailure}
                          />
                          {row.postingStatus === 'PENDING_POSTING' &&
                            row.hasPostingFailure && (
                              <span className={styles.muted}>
                                {t('postingFailedHint')}
                              </span>
                            )}
                          {row.postingStatus === 'PENDING_POSTING' &&
                            row.autoPostAt && (
                              <span className={styles.muted}>
                                {t('postingPlanAt')}: {dateText(row.autoPostAt)}
                              </span>
                            )}
                          {row.postedAt && (
                            <span className={styles.muted}>
                              {t('postingActualAt')}: {dateText(row.postedAt)}
                              {row.postingSource === 'AUTO'
                                ? ` · ${t('postingSourceAuto')}`
                                : row.postingSource === 'MANUAL'
                                  ? ` · ${t('postingSourceManual')}`
                                  : ''}
                            </span>
                          )}
                          {row.finalProfitAmount != null && (
                            <span className={styles.money}>
                              {t('finalProfit')}: {cny(row.finalProfitAmount)}
                            </span>
                          )}
                          {(row.salespersonAmount != null ||
                            row.agentAmount != null) && (
                            <span className={styles.muted}>
                              {t('salesNetCommission')}:{' '}
                              {cny(row.salespersonAmount)} ·{' '}
                              {t('agentCommission')}: {cny(row.agentAmount)}
                            </span>
                          )}
                          {(row.problemCount ?? 0) > 0 && (
                            <span className={styles.muted}>
                              {pt('pickerLinkedProblems', {
                                count: row.problemCount ?? 0,
                              })}
                              {(row.effectiveProblemNewLossAmount ?? 0) > 0
                                ? ` · ${pt('newLossInline', {
                                    amount: cny(
                                      row.effectiveProblemNewLossAmount ?? 0,
                                    ),
                                  })}`
                                : ''}
                              {row.postingStatus === 'POSTED' &&
                              row.adjustedOperatingResult != null
                                ? ` · ${pt('orderPanelAdjustedResult')} ${cny(
                                    row.adjustedOperatingResult,
                                  )}`
                                : ''}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className={styles.muted}>—</span>
                      )}
                    </td>
                    <td className={`${styles.muted} whitespace-nowrap`}>
                      {dateText(row.gmtCreate)}
                    </td>
                    <td>
                      <div className={styles.templateActions}>
                        <SalesOrderActions order={row} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </GridTable>
            <footer className={styles.templatePager}>
              <span className={styles.muted}>
                {t('recordCount', { count: query.data.total })}
              </span>
              <Paginator
                page={page}
                total={query.data.total}
                onChange={(next) => {
                  setPage(next);
                  setQuery(identity, {
                    ...applied,
                    pageNum: next,
                    pageSize: 15,
                  });
                }}
              />
            </footer>
          </>
        ) : query.data ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <h2 className="font-semibold text-[17px]">
              {applied.orderNumber ||
              applied.customerName ||
              applied.status ||
              applied.currency ||
              applied.paymentMethod ||
              applied.createdFrom ||
              applied.createdTo ||
              applied.salespersonId ||
              applied.agentId
                ? t('noMatch')
                : t('noOrders')}
            </h2>
            <p className={styles.muted}>
              {applied.orderNumber ||
              applied.customerName ||
              applied.status ||
              applied.currency ||
              applied.paymentMethod ||
              applied.createdFrom ||
              applied.createdTo ||
              applied.salespersonId ||
              applied.agentId
                ? t('noMatchHint')
                : t('noOrdersHint')}
            </p>
            {canCreate && (
              <Button
                type="primary"
                onClick={() => history.push(`${orderPath}/create`)}
              >
                {t('newOrder')}
              </Button>
            )}
          </div>
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        )}
      </section>
      <p className={`${styles.muted} mt-3`}>{t('listNote')}</p>
      {quoting && (
        <QuotePicker
          onCancel={() => setQuoting(false)}
          onPick={(id) => {
            setQuoting(false);
            history.push(
              `${orderPath}/create?quotationId=${encodeURIComponent(id)}`,
            );
          }}
        />
      )}
    </WorkspacePage>
  );
}

function QuotePicker({
  onCancel,
  onPick,
}: {
  onCancel: () => void;
  onPick: (id: Sales.Id) => void;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  const [page, setPage] = useState(1);
  const params: Sales.QuotationQuery = {
    pageNum: page,
    pageSize: 15,
    orderGenerated: false,
  };
  const query = useQuery({
    queryKey: ['order-quotations', params],
    queryFn: () => listQuotations(params),
    retry: false,
  });
  return (
    <Modal
      open
      width={720}
      title={t('quoteTransfer')}
      onCancel={onCancel}
      footer={<Button onClick={onCancel}>{t('cancel')}</Button>}
    >
      <div className="grid gap-3">
        <Alert showIcon type="info" title={t('quoteTransferHint')} />
        {query.data?.records.length ? (
          <>
            <GridTable
              minimum={520}
              alignRight={[2]}
              headers={[
                t('orderNumber'),
                t('customer'),
                t('amount'),
                t('actions'),
              ]}
            >
              {query.data.records.map((quote) => (
                <tr key={String(quote.id)}>
                  <td className={styles.listTitle}>
                    <span className="font-mono">{quote.quoteNumber}</span>
                    <span className={styles.muted}>{quote.title}</span>
                  </td>
                  <td>{quote.customerName || '—'}</td>
                  <td className="quote-right">
                    {money(quote.totalAmount, quote.currency)}
                  </td>
                  <td>
                    <Button
                      type="link"
                      onClick={() => onPick(String(quote.id))}
                    >
                      {t('transferToOrder')}
                    </Button>
                  </td>
                </tr>
              ))}
            </GridTable>
            <Paginator
              page={page}
              total={query.data.total}
              onChange={setPage}
            />
          </>
        ) : query.data ? (
          <Alert showIcon type="warning" title={t('noAvailableQuote')} />
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        )}
        <Tag color="blue">{t('oneQuoteOneOrder')}</Tag>
      </div>
    </Modal>
  );
}
