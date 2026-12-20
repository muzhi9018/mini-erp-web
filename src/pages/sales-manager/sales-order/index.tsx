import { PlusOutlined } from '@ant-design/icons';
import {
  ProFormDateRangePicker,
  ProFormSelect,
  ProFormText,
  QueryFilter,
} from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import {
  Alert,
  Button,
  Form,
  Modal,
  Progress,
  Table,
  type TableColumnsType,
  Tag,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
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

type OrderFilterForm = {
  orderNumber?: string;
  customerName?: string;
  status?: Sales.OrderStatus;
  currency?: Sales.Currency;
  paymentMethod?: Sales.PaymentMethod;
  salespersonId?: string;
  agentId?: string;
  createdRange?: [Dayjs | null, Dayjs | null];
};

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
  const [form] = Form.useForm<OrderFilterForm>();
  const [initialValues] = useState<OrderFilterForm>(() => ({
    orderNumber: remembered.orderNumber ?? '',
    customerName: remembered.customerName ?? '',
    status: remembered.status,
    currency: remembered.currency,
    paymentMethod: remembered.paymentMethod,
    salespersonId: remembered.salespersonId,
    agentId: remembered.agentId,
    createdRange: [
      remembered.createdFrom ? dayjs(remembered.createdFrom) : null,
      remembered.createdTo ? dayjs(remembered.createdTo) : null,
    ],
  }));
  const canCreate =
    user?.roleCode?.toUpperCase() === 'SALES' &&
    hasPermission('sales-manager:sales-order:create');
  const canQuote = hasPermission('sales-manager:quotation:query');
  const canAll =
    ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(
      user?.roleCode?.toUpperCase() ?? '',
    ) && hasPermission('sales-manager:sales-order:query-all');
  const canSalespeople =
    canAll && hasPermission('team-manager:salesperson:query');
  const canAgents = canAll && hasPermission('team-manager:agent:query');
  const [applied, setApplied] =
    useState<Omit<Sales.OrderQuery, 'pageNum' | 'pageSize'>>(remembered);
  const [page, setPage] = useState(remembered.pageNum);
  const [quoting, setQuoting] = useState(false);
  const range = Form.useWatch('createdRange', form);
  const rangeFrom = range?.[0]?.format('YYYY-MM-DD');
  const rangeTo = range?.[1]?.format('YYYY-MM-DD');
  const validDates = !rangeFrom || !rangeTo || rangeFrom <= rangeTo;
  const params: Sales.OrderQuery = { ...applied, pageNum: page, pageSize: 15 };
  const hasFilters = Boolean(
    applied.orderNumber ||
      applied.customerName ||
      applied.status ||
      applied.currency ||
      applied.paymentMethod ||
      applied.createdFrom ||
      applied.createdTo ||
      applied.salespersonId ||
      applied.agentId,
  );
  const applyFilters = (values: OrderFilterForm) => {
    const createdFrom = values.createdRange?.[0]?.format('YYYY-MM-DD');
    const createdTo = values.createdRange?.[1]?.format('YYYY-MM-DD');
    if (createdFrom && createdTo && createdFrom > createdTo) return;
    const next = {
      orderNumber: values.orderNumber?.trim() || undefined,
      customerName: values.customerName?.trim() || undefined,
      status: values.status,
      currency: values.currency,
      paymentMethod: values.paymentMethod,
      salespersonId: canSalespeople ? values.salespersonId : undefined,
      agentId: canAgents ? values.agentId : undefined,
      createdFrom,
      createdTo,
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
    form.setFieldsValue({
      orderNumber: undefined,
      customerName: undefined,
      status: undefined,
      currency: undefined,
      paymentMethod: undefined,
      salespersonId: undefined,
      agentId: undefined,
      createdRange: undefined,
    });
    setApplied({});
    setQuery(identity, { pageNum: 1, pageSize: 15 });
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
      <section className={`${styles.panel} ${styles.listRows}`}>
        <div className={styles.filters}>
          <div className="w-full min-w-0">
            <QueryFilter<OrderFilterForm>
              form={form}
              initialValues={initialValues}
              defaultCollapsed={false}
              isKeyPressSubmit={false}
              labelWidth="auto"
              dateFormatter={false}
              searchText={t('search')}
              resetText={t('reset')}
              submitter={{ submitButtonProps: { disabled: !validDates } }}
              onFinish={applyFilters}
              onReset={resetFilters}
            >
              <ProFormText
                name="orderNumber"
                fieldProps={{
                  'aria-label': t('findOrderNumber'),
                  placeholder: t('findOrderNumber'),
                  allowClear: true,
                  maxLength: 64,
                }}
              />
              <ProFormText
                name="customerName"
                fieldProps={{
                  'aria-label': t('findCustomer'),
                  placeholder: t('findCustomer'),
                  allowClear: true,
                  maxLength: 256,
                }}
              />
              <ProFormSelect
                name="status"
                fieldProps={{
                  'aria-label': t('state'),
                  allowClear: true,
                  placeholder: t('allStates'),
                  options: (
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
                  })),
                }}
              />
              <ProFormSelect
                name="currency"
                fieldProps={{
                  'aria-label': t('currency'),
                  allowClear: true,
                  placeholder: t('allCurrencies'),
                  options: (['CNY', 'TWD'] as const).map((value) => ({
                    value,
                    label: value,
                  })),
                }}
              />
              <ProFormSelect
                name="paymentMethod"
                fieldProps={{
                  'aria-label': t('paymentMethodLabel'),
                  allowClear: true,
                  placeholder: t('allPaymentMethods'),
                  options: (
                    ['DEPOSIT_BALANCE', 'FULL', 'CASH_ON_DELIVERY'] as const
                  ).map((value) => ({
                    value,
                    label: t(paymentMethodKey(value)),
                  })),
                }}
              />
              {canSalespeople && (
                <Form.Item name="salespersonId">
                  <ProfileFilter kind="salesperson" />
                </Form.Item>
              )}
              {canAgents && (
                <Form.Item name="agentId">
                  <ProfileFilter kind="agent" />
                </Form.Item>
              )}
              <ProFormDateRangePicker
                name="createdRange"
                label={t('created')}
                fieldProps={{
                  'aria-label': t('created'),
                  format: 'YYYY-MM-DD',
                  allowEmpty: [true, true],
                }}
              />
            </QueryFilter>
          </div>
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
                      <div className={styles.rowActions}>
                        <SalesOrderActions order={row} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </GridTable>
            <footer className={styles.listPager}>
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
              {hasFilters ? t('noMatch') : t('noOrders')}
            </h2>
            <p className={styles.muted}>
              {hasFilters ? t('noMatchHint') : t('noOrdersHint')}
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
  const columns: TableColumnsType<Sales.QuotationSummary> = [
    {
      title: t('orderNumber'),
      key: 'quoteNumber',
      render: (_, quote) => (
        <>
          <span className="font-mono">{quote.quoteNumber}</span>
          <span className={styles.muted}>{quote.title}</span>
        </>
      ),
    },
    {
      title: t('customer'),
      key: 'customer',
      render: (_, quote) => quote.customerName || '—',
    },
    {
      title: t('amount'),
      key: 'amount',
      align: 'right',
      render: (_, quote) => money(quote.totalAmount, quote.currency),
    },
    {
      title: t('actions'),
      key: 'actions',
      render: (_, quote) => (
        <Button type="link" onClick={() => onPick(String(quote.id))}>
          {t('transferToOrder')}
        </Button>
      ),
    },
  ];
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
          <Table<Sales.QuotationSummary>
            rowKey="id"
            columns={columns}
            dataSource={query.data.records}
            pagination={{
              current: page,
              pageSize: 15,
              total: query.data.total,
              showSizeChanger: false,
              onChange: setPage,
            }}
            scroll={{ x: 520 }}
          />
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
