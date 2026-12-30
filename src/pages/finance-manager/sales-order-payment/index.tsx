import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Link, useAccess, useModel, useSearchParams } from '@umijs/max';
import { Button, Input, Select } from 'antd';
import { useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import orderZh from '@/locales/zh-CN/order';
import {
  orderDetailPath,
  PaymentStatusTag,
  paymentCategoryKey,
} from '@/pages/sales-manager/sales-order/shared';
import { listReviewPayments } from '@/services/finance/salesOrderPayment';
import { money } from '@/utils/money';
import { createFinancePagination, toCents } from '../shared';
import PaymentReviewModal from './PaymentReviewModal';

export default function PaymentReview() {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const canReview =
    ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(
      initialState?.currentUser?.roleCode?.toUpperCase() ?? '',
    ) && hasPermission('finance-manager:sales-order-payment:review');
  const canOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get('orderNumber') ?? '',
  );
  const [customerName, setCustomerName] = useState('');
  const [recorderName, setRecorderName] = useState('');
  const [status, setStatus] = useState<
    Finance.SalesOrderPaymentStatus | undefined
  >('PENDING');
  const [page, setPage] = useState(1);
  const [openedId, setOpenedId] = useState<Finance.Id>();
  const [applied, setApplied] = useState<
    Omit<Finance.SalesOrderPaymentQuery, 'pageNum' | 'pageSize'>
  >({
    status: 'PENDING',
    orderNumber: searchParams.get('orderNumber') ?? undefined,
  });
  const params: Finance.SalesOrderPaymentQuery = {
    pageNum: page,
    pageSize: 15,
    ...applied,
  };
  const query = useQuery({
    queryKey: ['review-payments', initialState?.currentUser?.id, params],
    queryFn: () => listReviewPayments(params),
    retry: false,
  });
  const reviewStatuses = [
    'PENDING',
    'EFFECTIVE',
    'REJECTED',
    'VOIDED',
  ] as const;
  const statQueries = useQueries({
    queries: reviewStatuses.map((reviewStatus) => ({
      queryKey: [
        'review-payment-stats',
        initialState?.currentUser?.id,
        reviewStatus,
      ],
      queryFn: () =>
        listReviewPayments({
          pageNum: 1,
          pageSize: 1,
          status: reviewStatus,
        }),
      retry: false,
    })),
  });
  const applyReviewFilters = () => {
    setApplied({
      orderNumber: orderNumber.trim() || undefined,
      customerName: customerName.trim() || undefined,
      recorderName: recorderName.trim() || undefined,
      status,
    });
    setPage(1);
  };
  const reset = () => {
    setOrderNumber('');
    setCustomerName('');
    setRecorderName('');
    setStatus('PENDING');
    setApplied({ status: 'PENDING' });
    setPage(1);
  };
  const columns: ProColumns<Finance.SalesOrderPayment>[] = [
    {
      title: t('finance.orderCustomer', '订单 / 客户'),
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      render: (_, payment) => (
        <>
          {canOrder ? (
            <Link to={orderDetailPath(payment.orderId)}>
              {payment.orderNumber}
            </Link>
          ) : (
            <strong>{payment.orderNumber}</strong>
          )}
          <div className={`${styles.muted} mt-[2px]`}>
            {payment.customerName}
          </div>
        </>
      ),
    },
    {
      title: t('finance.category', '收款分类'),
      dataIndex: 'category',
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
      title: t('finance.amount', '金额'),
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, payment) => money(payment.amount, payment.orderCurrency),
    },
    {
      title: t('finance.account', '收款账户'),
      dataIndex: 'accountTitle',
      key: 'accountTitle',
      render: (_, payment) => (
        <>
          {payment.accountTitle}
          <div className={`${styles.muted} mt-[2px]`}>{payment.accountNo}</div>
        </>
      ),
    },
    {
      title: t('finance.recorder', '录入人'),
      dataIndex: 'recorderName',
      key: 'recorderName',
      render: (_, payment) => payment.recorderName || '—',
    },
    {
      title: t('finance.status', '状态'),
      dataIndex: 'status',
      key: 'status',
      render: (_, payment) => (
        <>
          <PaymentStatusTag status={payment.status} />
          <div className={`${styles.muted} mt-[2px]`}>
            {payment.status === 'VOIDED'
              ? `${t(
                  'order.statusBeforeVoid',
                  '作废前状态：{status}；保留原收款事实，不代表已退款。',
                  {
                    status:
                      payment.statusBeforeVoid === 'EFFECTIVE'
                        ? t('order.paymentEffective', '已生效')
                        : payment.statusBeforeVoid === 'REJECTED'
                          ? t('order.paymentRejected', '已驳回')
                          : t('order.paymentPending', '待审核'),
                  },
                )} · ${t('order.orderStatusCancelled', '订单已取消')}`
              : payment.orderStatus === 'COMPLETED'
                ? t('order.orderCompletedReadonly', '订单已完结 · 只读')
                : t('list.paymentVersionShort', 'V{version}', {
                    version: payment.version,
                  })}
          </div>
          {payment.status === 'EFFECTIVE' &&
            (toCents(payment.providerRefundedAmount ?? 0) ?? 0n) > 0n && (
              <div className="mt-1 text-xs tabular-nums text-[var(--ant-color-warning-text-active)]">
                {t('finance.providerRefundInlineTag', '服务商侧已退 {amount}', {
                  amount: money(
                    payment.providerRefundedAmount,
                    payment.orderCurrency,
                  ),
                })}
              </div>
            )}
        </>
      ),
    },
    {
      title: t('finance.actions', '操作'),
      key: 'actions',
      valueType: 'option',
      render: (_, payment) => (
        <div className={styles.rowActions}>
          <Button
            type="link"
            size="small"
            onClick={() => setOpenedId(payment.id)}
          >
            {canReview &&
            payment.status === 'PENDING' &&
            payment.orderStatus !== 'COMPLETED' &&
            payment.orderStatus !== 'CANCELLED'
              ? t('finance.reviewAction', '审核收款')
              : t('finance.viewAction', '查看记录')}
          </Button>
        </div>
      ),
    },
  ];
  return (
    <WorkspacePage
      title={t('finance.reviewTitle', '收款审核')}
      subtitle={t(
        'finance.reviewSubtitle',
        '核对销售提交的收款、账户与凭证，通过后计入订单生效收款。',
      )}
    >
      <div className={styles.stats}>
        {[
          {
            status: 'PENDING',
            label: t('list.review.pending', '待审核'),
            hint: t(
              'list.review.pendingHint',
              '未计入收款进度 · 审核须核对最新版本',
            ),
          },
          {
            status: 'EFFECTIVE',
            label: t('list.review.effective', '已通过'),
            hint: t('list.review.effectiveHint', '每笔只生效一次'),
          },
          {
            status: 'REJECTED',
            label: t('list.review.rejected', '已驳回'),
            hint: t('list.review.rejectedHint', '保留原因与补正轨迹'),
          },
          {
            status: 'VOIDED',
            label: t('list.review.voided', '已作废（订单取消）'),
            hint: t('list.review.voidedHint', '已退出待审核待办，仅保留历史'),
          },
        ].map((item, index) => (
          <div key={item.status} className={styles.stat}>
            <span>{item.label}</span>
            <strong>{statQueries[index].data?.total ?? '—'}</strong>
            <small>{item.hint}</small>
          </div>
        ))}
      </div>
      <section
        className={`${styles.panel} ${styles.listRows} ${styles.protoTableRows}`}
      >
        <form
          className={`${styles.queryFilters} ${styles.evenFirst}`}
          onSubmit={(event) => {
            event.preventDefault();
            applyReviewFilters();
          }}
        >
          <div className="erp-query-field">
            <span>{t('list.review.orderNumber', '订单号')}</span>
            <Input
              aria-label={t('list.review.orderNumber', '订单号')}
              placeholder={t('finance.findOrderNumber', '输入订单号')}
              allowClear
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('list.review.customerName', '客户名称')}</span>
            <Input
              aria-label={t('list.review.customerName', '客户名称')}
              placeholder={t('finance.findCustomer', '输入客户名称')}
              allowClear
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('list.review.recorder', '录入人')}</span>
            <Input
              aria-label={t('list.review.recorder', '录入人')}
              placeholder={t('finance.findRecorder', '输入录入人')}
              allowClear
              value={recorderName}
              onChange={(event) => setRecorderName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('list.review.status', '审核状态')}</span>
            <Select
              aria-label={t('list.review.status', '审核状态')}
              value={status ?? ''}
              options={[
                {
                  value: '',
                  label: t('list.review.allStatuses', '全部状态'),
                },
                {
                  value: 'PENDING',
                  label: t('list.review.pending', '待审核'),
                },
                {
                  value: 'EFFECTIVE',
                  label: t('list.review.effective', '已通过'),
                },
                {
                  value: 'REJECTED',
                  label: t('list.review.rejected', '已驳回'),
                },
                {
                  value: 'VOIDED',
                  label: t('list.review.voided', '已作废（订单取消）'),
                },
              ]}
              onChange={(value) =>
                setStatus(
                  (value || undefined) as
                    | Finance.SalesOrderPaymentStatus
                    | undefined,
                )
              }
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {t('finance.query', '查询')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {t('finance.reset', '重置')}
            </Button>
          </div>
        </form>
        {query.data?.records.length ? (
          <ProTable<Finance.SalesOrderPayment>
            className={styles.protoProTable}
            rowKey="id"
            columns={columns}
            dataSource={query.data.records}
            loading={query.isFetching}
            search={false}
            options={false}
            toolBarRender={false}
            cardProps={false}
            dateFormatter="string"
            pagination={createFinancePagination({
              current: page,
              total: query.data.total,
              t,
              onChange: setPage,
            })}
            scroll={{ x: 960 }}
          />
        ) : query.data ? (
          <div className="grid justify-items-center gap-3 px-4 py-10 text-center">
            <p className={styles.muted}>
              {t('finance.reviewEmpty', '没有符合条件的收款。')}
            </p>
            <p className={`${styles.muted} text-xs`}>
              {t(
                'list.reviewEmptyHint',
                '待审核款通过后可在已生效中查询；订单取消作废的收款已自动退出待审核待办。',
              )}
            </p>
            {(applied.orderNumber ||
              applied.customerName ||
              applied.recorderName ||
              applied.status !== 'PENDING') && (
              <Button onClick={reset}>
                {t('finance.payoutResetFilters', '重置筛选')}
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
      {openedId && (
        <PaymentReviewModal
          id={openedId}
          canReview={canReview}
          onClose={() => setOpenedId(undefined)}
        />
      )}
    </WorkspacePage>
  );
}
