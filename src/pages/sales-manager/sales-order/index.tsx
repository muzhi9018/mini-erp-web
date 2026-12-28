import { PlusOutlined } from '@ant-design/icons';
import {
  type ProColumns,
  ProFormDateRangePicker,
  ProFormSelect,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { Alert, Button, Form, Modal, Select, Tag } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import {
  getOrderListScroll,
  rememberOrderListScroll,
} from '@/models/orderFilters';
import { listQuotations } from '@/services/sales/quotation';
import { getOrderStat, listOrders } from '@/services/sales/salesOrder';
import { useStyles } from '../shared/style';
import { dateText, QueryStatus } from '../shared/ui';
import { PostingStatusTag } from './completionShared';
import ProfileFilter from './ProfileFilter';
import SalesOrderActions from './SalesOrderActions';
import {
  OrderStatusTag,
  orderDetailPath,
  orderMoney,
  orderPath,
  paymentMethodKey,
} from './shared';
import { useOrderStyles } from './style';

type OrderFilterForm = {
  orderNumber?: string;
  customerName?: string;
  status?: Sales.OrderStatus;
  postingStatus?: Sales.OrderPostingFilter;
  currency?: Sales.Currency;
  paymentMethod?: Sales.PaymentMethod;
  salespersonId?: string;
  agentId?: string;
  createdRange?: [Dayjs | null, Dayjs | null];
};

export default function OrderList() {
  const t = useI18n();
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
    postingStatus: remembered.postingStatus,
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
      applied.postingStatus ||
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
      postingStatus: values.postingStatus,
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
  const statQuery = useQuery({
    queryKey: ['order-stat'],
    queryFn: () => getOrderStat({}),
    retry: false,
  });
  const stat = statQuery.data;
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
      postingStatus: undefined,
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
  const orderColumns: ProColumns<Sales.Order>[] = [
    {
      title: t('order.orderNumber', '订单号 / 来源'),
      key: 'orderNumber',
      render: (_, row) => (
        <div className={orderStyles.orderListTitle}>
          <Link
            className="whitespace-nowrap font-mono"
            to={orderDetailPath(row.id)}
          >
            {row.orderNumber}
          </Link>
          <span className={`${styles.muted} font-mono`}>
            {row.source === 'QUOTATION'
              ? t('order.sourceQuotation', '报价转入')
              : t('order.sourceDirect', '直接创建')}
          </span>
        </div>
      ),
    },
    {
      title: t('order.customer', '客户'),
      key: 'customer',
      render: (_, row) => (
        <>
          <strong>
            {row.customerName || t('order.list.noCustomer', '未填写客户')}
          </strong>
          <div className={styles.muted}>
            {row.contactName || t('order.notFilled', '未填写联系人')}
          </div>
        </>
      ),
    },
    {
      title: t('order.salespersonAgent', '销售员 / 代理'),
      key: 'salespersonAgent',
      render: (_, row) => (
        <>
          {row.salespersonName || '—'}
          <div className={styles.muted}>
            {row.agentName || t('order.noAgent', '无代理')}
          </div>
        </>
      ),
    },
    {
      title: t('order.totalSaleTax', '总售价 / 税金'),
      key: 'totalSaleTax',
      align: 'right',
      render: (_, row) => (
        <div className="whitespace-nowrap">
          <strong>{orderMoney(row.totalAmount, row.currency)}</strong>
          <div className={styles.amountCaption}>
            {t('order.tax', '税金')} {orderMoney(row.taxAmount, row.currency)}
          </div>
        </div>
      ),
    },
    {
      title: t('order.progress', '生效收款 / 含税应收'),
      key: 'progress',
      width: 200,
      render: (_, row) => {
        const receivable =
          row.receivableAmount ?? row.totalAmount + row.taxAmount;
        const effective = row.effectivePaymentAmount ?? 0;
        const zeroReceivable = receivable <= 0;
        const percent = zeroReceivable
          ? 0
          : Math.min(100, (effective / receivable) * 100);
        return row.status === 'CANCELLED' ? (
          <div className="min-w-[170px] text-left">
            <span>
              {t('order.list.cancelledPayments', '已取消 · 全部作废')}
            </span>
            <div className={styles.muted}>
              {t('order.confirmedBeforeCancel', '取消前已确认收款')}{' '}
              {orderMoney(row.confirmedBeforeCancel, row.currency)}
            </div>
          </div>
        ) : (
          <div className="min-w-[170px] text-left">
            <div className={styles.money}>
              {orderMoney(row.effectivePaymentAmount, row.currency)} /{' '}
              {orderMoney(receivable, row.currency)}
            </div>
            {zeroReceivable ? (
              <div className={styles.muted}>
                {t('order.list.zeroReceivable', '零应收')}
              </div>
            ) : (
              <span
                className={styles.progress}
                role="progressbar"
                aria-label={t('order.progress', '生效收款 / 含税应收')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(percent)}
              >
                <i style={{ width: `${percent}%` }} />
              </span>
            )}
            <div className={styles.muted}>
              {t('order.pendingPaid', '待审核')}{' '}
              {orderMoney(row.pendingPaymentAmount, row.currency)}
            </div>
          </div>
        );
      },
    },
    {
      title: t('order.list.statusPosting', '状态 / 入账'),
      key: 'statusPosting',
      width: 240,
      render: (_, row) => (
        <div className="min-w-[220px] whitespace-normal">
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
                    {t(
                      'order.postingFailedHint',
                      '入账失败仍属于待入账，核对失败原因后可重试。',
                    )}
                  </span>
                )}
              {row.postingStatus === 'PENDING_POSTING' && row.autoPostAt && (
                <span className={`${styles.muted} whitespace-nowrap`}>
                  {t('order.postingPlanShort', '计划')}{' '}
                  {dateText(row.autoPostAt)}
                </span>
              )}
              {row.postedAt && (
                <span className={`${styles.muted} whitespace-nowrap`}>
                  {row.postingSource === 'AUTO'
                    ? `${t('order.postingSourceAutoShort', '自动')} · `
                    : row.postingSource === 'MANUAL'
                      ? `${t('order.postingSourceManualShort', '手动')} · `
                      : ''}
                  {dateText(row.postedAt)}
                </span>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('order.createdAt', '创建时间'),
      dataIndex: 'gmtCreate',
      key: 'gmtCreate',
      render: (_, row) => (
        <span className={`${styles.muted} whitespace-nowrap`}>
          {dateText(row.gmtCreate)}
        </span>
      ),
    },
    {
      title: t('order.actions', '操作'),
      key: 'actions',
      valueType: 'option',
      render: (_, row) => (
        <div className={styles.listRowActions}>
          <SalesOrderActions order={row} />
        </div>
      ),
    },
  ];
  return (
    <WorkspacePage
      title={t('order.management', '订单列表')}
      subtitle={t(
        'order.subtitle',
        '从成交到收款、成本、完结与独立入账，跟进每一张订单。',
      )}
      actions={
        <>
          {canCreate && canQuote && (
            <Button onClick={() => setQuoting(true)}>
              {t('order.quoteTransfer', '报价转单')}
            </Button>
          )}
          {canCreate && (
            <Button
              type="primary"
              icon={<PlusOutlined aria-hidden="true" />}
              onClick={() => history.push(`${orderPath}/create`)}
            >
              {t('order.newOrder', '新建订单')}
            </Button>
          )}
        </>
      }
    >
      {isAgent && (
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'order.list.agentReadonlyNotice',
            '当前以代理本人只读查看订单。可见范围按订单创建时冻结的代理归属判断；不可修改、取消、录收款、审核或入账。',
          )}
        </div>
      )}
      {!isAgent &&
        user?.roleCode &&
        user.roleCode.toUpperCase() !== 'SALES' && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {t(
              'order.list.noCreateRoleNotice',
              '当前角色没有销售建单能力；兼任销售需切换为销售角色建单，财务／管理员角色可处理收款、采购审批、完结、入账与付款。',
            )}
          </div>
        )}
      <section
        className={orderStyles.detailStats}
        aria-label={t('order.management', '订单列表')}
      >
        {[
          {
            key: 'all',
            label: t('order.list.statAllOrders', '全部订单'),
            value: stat ? stat.totalCount : '—',
            hint: stat
              ? t(
                  'order.list.statAllOrdersCountHint',
                  '含已取消 {count} 单 · 按当前身份可见',
                  { count: stat.cancelledCount },
                )
              : t(
                  'order.list.statAllOrdersHint',
                  '含已取消订单 · 按当前身份可见',
                ),
          },
          {
            key: 'progress',
            label: t('order.list.statProgress', '收款中 / 待完结'),
            value: stat
              ? `${stat.receivingCount} / ${stat.pendingCompletionCount}`
              : '—',
            hint: t('order.list.statProgressHint', '仅生效收款计入收齐进度'),
          },
          {
            key: 'pending',
            label: t('order.list.statPendingPosting', '已完结 · 待入账'),
            value: stat ? stat.pendingPostingCount : '—',
            hint: t(
              'order.list.statPendingPostingHint',
              '满 10 个自然日自动入账或手动入账',
            ),
          },
          {
            key: 'posted',
            label: t('order.list.statPosted', '已完结 · 已入账'),
            value: stat ? stat.postedCount : '—',
            hint: t('order.list.statPostedHint', '财务结果、流水与提成已锁定'),
          },
        ].map((item) => (
          <div key={item.key} className={orderStyles.detailStat}>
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
            label={t('order.list.orderNumber', '订单号')}
            fieldProps={{
              'aria-label': t('order.findOrderNumber', '输入订单号'),
              placeholder: t('order.findOrderNumber', '输入订单号'),
              allowClear: true,
              maxLength: 64,
            }}
          />
          <ProFormText
            name="customerName"
            label={t('order.list.customerName', '客户名称')}
            fieldProps={{
              'aria-label': t('order.findCustomer', '输入客户名称'),
              placeholder: t('order.findCustomer', '输入客户名称'),
              allowClear: true,
              maxLength: 256,
            }}
          />
          <ProFormSelect
            name="status"
            label={t('order.list.orderStatus', '订单状态')}
            fieldProps={{
              'aria-label': t('order.state', '订单状态'),
              allowClear: true,
              placeholder: t('order.allStates', '全部状态'),
              options: (
                [
                  'RECEIVING',
                  'PENDING_COMPLETION',
                  'COMPLETED',
                  'CANCELLED',
                ] as const
              ).map((value) => ({
                value,
                label:
                  value === 'CANCELLED'
                    ? t('order.cancelled', '已取消')
                    : value === 'COMPLETED'
                      ? t('order.completed', '已完结')
                      : value === 'PENDING_COMPLETION'
                        ? t('order.pendingCompletion', '待完结')
                        : t('order.receiving', '收款中'),
              })),
            }}
          />
          <ProFormSelect
            name="postingStatus"
            label={t('order.list.postingStatus', '入账状态')}
            fieldProps={{
              'aria-label': t('order.list.postingStatus', '入账状态'),
              placeholder: t('order.list.postingPlaceholder', '全部入账状态'),
              allowClear: true,
              options: [
                {
                  value: 'PENDING_POSTING',
                  label: t('order.postingPending', '已完结待入账'),
                },
                {
                  value: 'FAILED',
                  label: t('order.postingFailed', '入账失败待重试'),
                },
                {
                  value: 'POSTED',
                  label: t('order.postingPosted', '已入账'),
                },
              ],
            }}
          />
          <ProFormSelect
            name="currency"
            label={t('order.list.currency', '币种')}
            fieldProps={{
              'aria-label': t('order.currency', '币种'),
              allowClear: true,
              placeholder: t('order.allCurrencies', '全部币种'),
              options: (['CNY', 'TWD'] as const).map((value) => ({
                value,
                label: value,
              })),
            }}
          />
          <Form.Item
            name={canSalespeople ? 'salespersonId' : undefined}
            label={t('order.list.salesperson', '销售员')}
          >
            {canSalespeople ? (
              <ProfileFilter kind="salesperson" />
            ) : (
              <Select
                disabled
                aria-label={t('order.list.salesperson', '销售员')}
                placeholder={
                  user?.roleCode?.toUpperCase() === 'SALES'
                    ? t('order.list.onlyOwnOrders', '仅本人订单')
                    : user?.roleCode?.toUpperCase() === 'AGENT'
                      ? t('order.list.agentScope', '按代理归属限定')
                      : t('order.list.notSelectable', '暂不可选')
                }
              />
            )}
          </Form.Item>
          <Form.Item
            name={canAgents ? 'agentId' : undefined}
            label={t('order.list.agent', '所属代理')}
          >
            {canAgents ? (
              <ProfileFilter kind="agent" />
            ) : (
              <Select
                disabled
                aria-label={t('order.list.agent', '所属代理')}
                placeholder={t('order.list.allAgent', '全部归属')}
                options={[
                  {
                    value: 'linked',
                    label: t(
                      'order.list.agentLinkedUnavailable',
                      '已关联代理（暂不可用）',
                    ),
                    disabled: true,
                  },
                  {
                    value: 'none',
                    label: t(
                      'order.list.agentNoneUnavailable',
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
            label={t('order.list.paymentMethod', '付款方式')}
            fieldProps={{
              'aria-label': t('order.paymentMethodLabel', '付款方式'),
              allowClear: true,
              placeholder: t('order.allPaymentMethods', '全部付款方式'),
              options: (
                ['DEPOSIT_BALANCE', 'FULL', 'CASH_ON_DELIVERY'] as const
              ).map((value) => ({
                value,
                label: t(
                  `order.${paymentMethodKey(value)}`,
                  (orderZh as Record<string, string>)[paymentMethodKey(value)],
                ),
              })),
            }}
          />
          <ProFormDateRangePicker
            name="createdRange"
            label={t('order.list.createdAt', '创建时间')}
            formItemProps={{ className: 'erp-query-range' }}
            fieldProps={{
              'aria-label': t('order.created', '创建时间'),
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
              {t('order.search', '查询')}
            </Button>
            <Button htmlType="button" onClick={resetFilters}>
              {t('order.reset', '重置')}
            </Button>
          </div>
        </Form>
        {!validDates && (
          <div className="p-4">
            <Alert
              showIcon
              type="error"
              title={t('order.dateInvalid', '开始日期须早于或等于结束日期。')}
            />
          </div>
        )}
        {query.data?.records.length ? (
          <ProTable<Sales.Order>
            rowKey={(row) => String(row.id)}
            columns={orderColumns}
            dataSource={query.data.records}
            loading={query.isFetching}
            search={false}
            options={false}
            dateFormatter="string"
            toolBarRender={false}
            cardProps={false}
            pagination={{
              current: page,
              pageSize: 15,
              total: query.data.total,
              showSizeChanger: false,
              showTotal: (count) =>
                t('order.recordCount', '共 {count} 条', { count }),
              onChange: (next) => {
                setPage(next);
                setQuery(identity, {
                  ...applied,
                  pageNum: next,
                  pageSize: 15,
                });
              },
            }}
            scroll={{ x: 1240 }}
          />
        ) : query.data ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <h2 className="font-semibold text-[17px]">
              {hasFilters
                ? t('order.noMatch', '没有符合条件的订单')
                : t('order.noOrders', '暂无订单')}
            </h2>
            <p className={styles.muted}>
              {hasFilters
                ? t('order.noMatchHint', '调整筛选条件后重新查询。')
                : isAgent
                  ? t(
                      'order.list.agentEmptyHint',
                      '当前代理身份仅只读查看按建单时冻结归属的订单，不可新建、修改或审核。',
                    )
                  : user?.roleCode?.toUpperCase() === 'SALES'
                    ? t(
                        'order.list.salesBindingHint',
                        '如当前账号未绑定启用销售档案，请联系管理员绑定后再查询本人订单。',
                      )
                    : t(
                        'order.noOrdersHint',
                        '从报价转入，或直接选择商品、手动填写商品信息创建。',
                      )}
            </p>
            {hasFilters && (
              <Button onClick={resetFilters}>
                {t('order.list.resetFilters', '重置筛选')}
              </Button>
            )}
            {canCreate && (
              <Button
                type="primary"
                onClick={() => history.push(`${orderPath}/create`)}
              >
                {t('order.newOrder', '新建订单')}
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
      <p className={`${styles.muted} mt-3`}>
        {t(
          'order.listNote',
          '订单售价与收款按订单币种展示；内部成本、结算与利润统一 CNY。不同币种不合计。',
        )}
      </p>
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
  const t = useI18n();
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
  const columns: ProColumns<Sales.QuotationSummary>[] = [
    {
      title: t('order.orderNumber', '订单号 / 来源'),
      key: 'quoteNumber',
      render: (_, quote) => (
        <>
          <span className="font-mono">{quote.quoteNumber}</span>
          <span className={styles.muted}>{quote.title}</span>
        </>
      ),
    },
    {
      title: t('order.customer', '客户'),
      key: 'customer',
      render: (_, quote) => quote.customerName || '—',
    },
    {
      title: t('order.amount', '金额'),
      key: 'amount',
      align: 'right',
      render: (_, quote) => orderMoney(quote.totalAmount, quote.currency),
    },
    {
      title: t('order.actions', '操作'),
      key: 'actions',
      render: (_, quote) => (
        <Button type="link" onClick={() => onPick(String(quote.id))}>
          {t('order.transferToOrder', '转入订单')}
        </Button>
      ),
    },
  ];
  return (
    <Modal
      open
      width={720}
      title={t('order.quoteTransfer', '报价转单')}
      onCancel={onCancel}
      footer={<Button onClick={onCancel}>{t('order.cancel', '取消')}</Button>}
    >
      <div className="grid gap-3">
        <Alert
          showIcon
          type="info"
          title={t(
            'order.quoteTransferHint',
            '仅显示本人有权读取且尚未转单的报价；整单转入后锁定报价。',
          )}
        />
        {query.data?.records.length ? (
          <ProTable<Sales.QuotationSummary>
            rowKey="id"
            columns={columns}
            dataSource={query.data.records}
            search={false}
            options={false}
            dateFormatter="string"
            toolBarRender={false}
            cardProps={false}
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
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.noAvailableQuote',
              '暂无可用报价，请先在报价管理中保存一份本人报价。',
            )}
          />
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        )}
        <Tag color="blue">
          {t('order.oneQuoteOneOrder', '按一张报价生成一张订单。')}
        </Tag>
      </div>
    </Modal>
  );
}
