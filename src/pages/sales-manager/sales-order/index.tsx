import { PlusOutlined } from '@ant-design/icons';
import {
  ProFormDateRangePicker,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useIntl, useModel } from '@umijs/max';
import {
  Alert,
  Button,
  Form,
  Modal,
  Select,
  Table,
  type TableColumnsType,
  Tag,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import {
  getOrderListScroll,
  rememberOrderListScroll,
} from '@/models/orderFilters';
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
  OrderStatusTag,
  orderDetailPath,
  orderPath,
  paymentMethodKey,
  useOrderText,
} from './shared';
import { useOrderStyles } from './style';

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
  const intl = useIntl();
  const tl = (id: string, defaultMessage: string) =>
    intl.formatMessage({ id: `order.${id}`, defaultMessage });
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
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
  const isAgent = user?.roleCode?.toUpperCase() === 'AGENT';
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
  // 列表在内容区滚动，滚动时按账号记录位置，返回时在数据渲染后恢复。
  const ready = useRef(false);
  const restoredFor = useRef('');
  useEffect(() => {
    ready.current = false;
    const scroller = document.querySelector('.ant-layout-content');
    if (!scroller) return;
    const record = () => {
      // 路由切换时布局可能先重置滚动，只在订单列表仍处于当前地址时记录。
      if (ready.current && window.location.pathname === orderPath)
        rememberOrderListScroll(identity, scroller.scrollTop);
    };
    scroller.addEventListener('scroll', record, { passive: true });
    return () => {
      record();
      scroller.removeEventListener('scroll', record);
    };
  }, [identity]);
  useEffect(() => {
    if (!query.data || restoredFor.current === identity) return;
    const scroller = document.querySelector('.ant-layout-content');
    if (!scroller) return;
    restoredFor.current = identity;
    const rememberedY = getOrderListScroll(identity);
    scroller.scrollTop = rememberedY;
    let done = false;
    const timer = window.setTimeout(() => {
      scroller.scrollTop = rememberedY;
      ready.current = true;
      done = true;
      rememberOrderListScroll(identity, scroller.scrollTop);
    }, 120);
    return () => {
      window.clearTimeout(timer);
      if (!done) restoredFor.current = '';
    };
  }, [identity, query.data]);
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
      {isAgent && (
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {tl(
            'list.agentReadonlyNotice',
            '当前以代理本人只读查看订单。可见范围按订单创建时冻结的代理归属判断；不可修改、取消、录收款、审核或入账。',
          )}
        </div>
      )}
      {!isAgent &&
        user?.roleCode &&
        user.roleCode.toUpperCase() !== 'SALES' && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {tl(
              'list.noCreateRoleNotice',
              '当前角色没有销售建单能力；兼任销售需切换为销售角色建单，财务／管理员角色可处理收款、采购审批、完结、入账与付款。',
            )}
          </div>
        )}
      <section className={styles.stats} aria-label={t('management')}>
        {[
          {
            key: 'all',
            label: tl('list.statAllOrders', '全部订单'),
            value: hasFilters ? '—' : (query.data?.total ?? '—'),
            hint: hasFilters
              ? tl('list.statUnavailable', '全量统计暂不可用')
              : tl(
                  'list.statAllOrdersHint',
                  '含已取消订单 · 按当前身份可见范围统计',
                ),
          },
          {
            key: 'progress',
            label: tl('list.statProgress', '收款中 / 待完结'),
            value: '—',
            hint: tl('list.statUnavailable', '全量统计暂不可用'),
          },
          {
            key: 'pending',
            label: tl('list.statPendingPosting', '已完结 · 待入账'),
            value: '—',
            hint: tl('list.statUnavailable', '全量统计暂不可用'),
          },
          {
            key: 'posted',
            label: tl('list.statPosted', '已完结 · 已入账'),
            value: '—',
            hint: tl('list.statUnavailable', '全量统计暂不可用'),
          },
        ].map((item) => (
          <div key={item.key} className={styles.stat}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <small>{item.hint}</small>
          </div>
        ))}
      </section>
      <section
        className={`${styles.panel} ${styles.listRows} ${styles.protoTableRows} ${orderStyles.orderListTable}`}
      >
        <Form<OrderFilterForm>
          form={form}
          layout="vertical"
          initialValues={initialValues}
          className={`${styles.queryFilters} ${styles.evenFirst}`}
          onFinish={applyFilters}
        >
          <ProFormText
            name="orderNumber"
            label={tl('list.orderNumber', '订单号')}
            fieldProps={{
              'aria-label': t('findOrderNumber'),
              placeholder: t('findOrderNumber'),
              allowClear: true,
              maxLength: 64,
            }}
          />
          <ProFormText
            name="customerName"
            label={tl('list.customerName', '客户名称')}
            fieldProps={{
              'aria-label': t('findCustomer'),
              placeholder: t('findCustomer'),
              allowClear: true,
              maxLength: 256,
            }}
          />
          <ProFormSelect
            name="status"
            label={tl('list.orderStatus', '订单状态')}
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
            name="postingStatusFilter"
            label={tl('list.postingStatusUnavailable', '入账状态（暂不可用）')}
            fieldProps={{
              disabled: true,
              placeholder: tl('list.postingPlaceholder', '全部入账状态'),
              allowClear: true,
              options: [
                { value: 'PENDING_POSTING', label: t('postingPending') },
                { value: 'FAILED', label: t('postingFailed') },
                { value: 'POSTED', label: t('postingPosted') },
              ],
            }}
          />
          <ProFormSelect
            name="currency"
            label={tl('list.currency', '币种')}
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
          <Form.Item
            name={canSalespeople ? 'salespersonId' : undefined}
            label={tl('list.salesperson', '销售员')}
          >
            {canSalespeople ? (
              <ProfileFilter kind="salesperson" />
            ) : (
              <Select
                disabled
                aria-label={tl('list.salesperson', '销售员')}
                placeholder={
                  user?.roleCode?.toUpperCase() === 'SALES'
                    ? tl('list.onlyOwnOrders', '仅本人订单')
                    : user?.roleCode?.toUpperCase() === 'AGENT'
                      ? tl('list.agentScope', '按代理归属限定')
                      : tl('list.notSelectable', '暂不可选')
                }
              />
            )}
          </Form.Item>
          <Form.Item
            name={canAgents ? 'agentId' : undefined}
            label={tl('list.agent', '所属代理')}
          >
            {canAgents ? (
              <ProfileFilter kind="agent" />
            ) : (
              <Select
                disabled
                aria-label={tl('list.agent', '所属代理')}
                placeholder={tl('list.allAgent', '全部归属')}
                options={[
                  {
                    value: 'linked',
                    label: tl(
                      'list.agentLinkedUnavailable',
                      '已关联代理（暂不可用）',
                    ),
                    disabled: true,
                  },
                  {
                    value: 'none',
                    label: tl(
                      'list.agentNoneUnavailable',
                      '无代理（暂不可用）',
                    ),
                    disabled: true,
                  },
                ]}
              />
            )}
          </Form.Item>
          <ProFormSelect
            name="paymentMethod"
            label={tl('list.paymentMethod', '付款方式')}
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
          <ProFormDateRangePicker
            name="createdRange"
            label={tl('list.createdAt', '创建时间')}
            fieldProps={{
              'aria-label': t('created'),
              format: 'YYYY-MM-DD',
              allowEmpty: [true, true],
            }}
          />
          <div className="erp-query-actions">
            <Button
              type="primary"
              htmlType="submit"
              disabled={!validDates}
              onClick={(event) => {
                event.preventDefault();
                form.submit();
              }}
            >
              {t('search')}
            </Button>
            <Button htmlType="button" onClick={resetFilters}>
              {t('reset')}
            </Button>
          </div>
        </Form>
        {!validDates && (
          <div className="p-4">
            <Alert showIcon type="error" title={t('dateInvalid')} />
          </div>
        )}
        {query.data?.records.length ? (
          <>
            <GridTable
              minimum={1240}
              alignRight={[3, 4]}
              headers={[
                t('orderNumber'),
                t('customer'),
                t('salespersonAgent'),
                t('totalSaleTax'),
                t('progress'),
                tl('list.statusPosting', '状态 / 入账'),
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
                      <Link
                        className="whitespace-nowrap font-mono"
                        to={orderDetailPath(row.id)}
                      >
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
                      <strong>
                        {row.customerName ||
                          tl('list.noCustomer', '未填写客户')}
                      </strong>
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
                      {row.status === 'CANCELLED' ? (
                        <>
                          <span>
                            {tl('list.cancelledPayments', '已取消 · 全部作废')}
                          </span>
                          <div className={styles.muted}>
                            {t('confirmedBeforeCancel')}{' '}
                            {money(
                              row.confirmedBeforeCancel ?? 0,
                              row.currency,
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className={styles.money}>
                            {money(effective, row.currency)} /{' '}
                            {money(receivable, row.currency)}
                          </div>
                          <span
                            className={styles.progress}
                            role="progressbar"
                            aria-label={t('progress')}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(percent)}
                          >
                            <i style={{ width: `${percent}%` }} />
                          </span>
                          <div className={styles.muted}>
                            {t('pendingPaid')}{' '}
                            {money(row.pendingPaymentAmount ?? 0, row.currency)}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="min-w-[210px] whitespace-normal">
                      <div className="flex flex-wrap items-center gap-1">
                        <OrderStatusTag status={row.status} />
                        {row.postingStatus && (
                          <PostingStatusTag
                            status={row.postingStatus}
                            failure={row.hasPostingFailure}
                          />
                        )}
                      </div>
                      {row.postingStatus && (
                        <div className="mt-1 grid gap-1">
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
                        </div>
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
              {hasFilters
                ? t('noMatchHint')
                : isAgent
                  ? tl(
                      'list.agentEmptyHint',
                      '当前代理身份仅只读查看按建单时冻结归属的订单，不可新建、修改或审核。',
                    )
                  : user?.roleCode?.toUpperCase() === 'SALES'
                    ? tl(
                        'list.salesBindingHint',
                        '如当前账号未绑定启用销售档案，请联系管理员绑定后再查询本人订单。',
                      )
                    : t('noOrdersHint')}
            </p>
            {hasFilters && (
              <Button onClick={resetFilters}>
                {tl('list.resetFilters', '重置筛选')}
              </Button>
            )}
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
