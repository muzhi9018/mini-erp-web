import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Button, Input, Modal, Select, Tag } from 'antd';
import type { KeyboardEvent } from 'react';
import { pageSize } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  useDefaultOrderSelection,
  useSalesOrderPicker,
} from '@/hooks/useSalesOrderPicker';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import orderZh from '@/locales/zh-CN/order';
import { cny } from '@/pages/finance-manager/shared';
import {
  OrderStatusTag,
  statusKey,
} from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { listProblemOrderOptions } from '@/services/sales/salesOrderProblem';
import { listSalespeople } from '@/services/team/salesperson';
import { dateText } from '@/utils/date';
import { money } from '@/utils/money';

const ALL_ORDER_STATUSES: Sales.OrderStatus[] = [
  'RECEIVING',
  'PENDING_COMPLETION',
  'COMPLETED',
  'CANCELLED',
];

export default function ProblemOrderPickerModal({
  currentOrderId,
  onCancel,
  onSelect,
}: {
  currentOrderId?: Sales.Id | null;
  onCancel: () => void;
  onSelect: (order: Sales.ProblemOrderOption) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const scopeKey = useUserScopeKey();
  useRestoreFocus();

  const picker = useSalesOrderPicker<Sales.ProblemOrderOption>();

  const ordersQuery = useQuery({
    queryKey: [
      'sales-order-problem-order-options',
      scopeKey,
      picker.queryParams,
    ],
    queryFn: () => listProblemOrderOptions(picker.queryParams),
    retry: false,
  });

  const canListSalespeople = hasPermission('team-manager:salesperson:query');
  const salesQuery = useQuery({
    queryKey: ['problem-order-picker-salespeople', scopeKey],
    queryFn: () => listSalespeople({ pageNum: 1, pageSize: 100 }),
    enabled: canListSalespeople,
    retry: false,
  });

  useDefaultOrderSelection(currentOrderId, ordersQuery.data?.records, picker);

  const confirmOrder = (order?: Sales.ProblemOrderOption) => {
    const target = order ?? picker.selected;
    if (!target) return;
    onSelect(target);
  };

  const moveFocus = (row: HTMLElement, direction: 1 | -1) => {
    let target = (
      direction > 0 ? row.nextElementSibling : row.previousElementSibling
    ) as HTMLElement | null;
    while (target && target.getAttribute('tabindex') == null) {
      target = (
        direction > 0
          ? target.nextElementSibling
          : target.previousElementSibling
      ) as HTMLElement | null;
    }
    target?.focus();
  };

  const columns: ProColumns<Sales.ProblemOrderOption>[] = [
    {
      title: t('problem.pickerColOrder', '订单编号 / 下单时间'),
      key: 'order',
      render: (_, item) => (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="font-mono">{item.orderNumber}</strong>
            {currentOrderId != null &&
              String(currentOrderId) === String(item.id) && (
                <Tag color="blue">
                  {t('problem.pickerCurrentTag', '当前关联')}
                </Tag>
              )}
          </div>
          <div className={styles.muted}>
            {item.gmtCreate ? dateText(item.gmtCreate) : '—'}
          </div>
        </>
      ),
    },
    {
      title: t('problem.pickerColCustomer', '客户 / 联系人'),
      key: 'customer',
      render: (_, item) => (
        <>
          <div>{item.customerName || '—'}</div>
          <div className={styles.muted}>{item.contactName || '—'}</div>
        </>
      ),
    },
    {
      title: t('problem.pickerColOwner', '销售员 / 代理'),
      key: 'owner',
      render: (_, item) => (
        <>
          <div>{item.salespersonName || '—'}</div>
          {item.agentName && (
            <div className={styles.muted}>{item.agentName}</div>
          )}
        </>
      ),
    },
    {
      title: t('problem.pickerColStatus', '状态 / 已关联问题单'),
      key: 'status',
      render: (_, item) => (
        <>
          <OrderStatusTag status={item.status} />
          <div className={styles.muted}>
            {item.problemCount > 0
              ? t('problem.pickerLinkedProblems', '已关联 {count} 张问题单', {
                  count: item.problemCount,
                })
              : t('problem.pickerNoProblems', '暂无问题单')}
          </div>
        </>
      ),
    },
    {
      title: t('problem.pickerColAmount', '订单总售价 / 应收'),
      key: 'amount',
      align: 'right',
      render: (_, item) => (
        <>
          <strong className="whitespace-nowrap tabular-nums">
            {money(item.receivableAmount ?? item.totalAmount, item.currency)}
          </strong>
          <div className={styles.muted}>
            {item.postingStatus === 'POSTED' && item.finalProfitAmount != null
              ? `${t('problem.fieldOrderOriginalProfit', '原订单公司最终利润（CNY）')} ${cny(item.finalProfitAmount)}`
              : t('problem.pendingPostingCalc', '待入账后计算')}
          </div>
        </>
      ),
    },
  ];

  return (
    <Modal
      open
      destroyOnHidden
      width={1040}
      className={styles.problemModal}
      title={t('problem.pickerTitle', '选择关联原销售订单')}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-left text-xs text-[var(--ant-color-text-secondary)]">
            {picker.selected
              ? t(
                  'problem.pickerSelectedSummary',
                  '已选择 {orderNumber} · {customer} · {total}',
                  {
                    orderNumber: picker.selected.orderNumber,
                    customer: picker.selected.customerName || '—',
                    total: money(
                      picker.selected.receivableAmount ??
                        picker.selected.totalAmount,
                      picker.selected.currency,
                    ),
                  },
                )
              : t('problem.pickerNoneSelected', '请选择一张原销售订单')}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('problem.cancel', '取消')}</Button>
            <Button
              type="primary"
              disabled={!picker.selected}
              onClick={() => confirmOrder()}
            >
              {t('problem.pickerConfirm', '确认选择')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <div className="text-xs text-[var(--ant-color-text-secondary)]">
          {t(
            'problem.pickerHint',
            '支持选择本人权限范围内的全部状态订单（收款中、待完结、已完结、已取消）；首次财务确认后将锁定原订单，且不会修改原订单内容。',
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="w-[260px] max-w-full"
            allowClear
            placeholder={t(
              'problem.pickerKeyword',
              '订单号 / 客户 / 联系人 / 商品',
            )}
            value={picker.filters.keyword}
            onChange={(e) => picker.updateFilters({ keyword: e.target.value })}
          />
          {canListSalespeople && (
            <Select
              className="w-[150px]"
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={t('problem.pickerSalesperson', '归属销售员')}
              value={picker.filters.salespersonId}
              options={(salesQuery.data?.records ?? []).map((s) => ({
                value: String(s.id),
                label: s.name || String(s.id),
              }))}
              onChange={(salespersonId) =>
                picker.updateFilters({ salespersonId })
              }
            />
          )}
          <Select
            className="w-[160px]"
            allowClear
            placeholder={t('problem.pickerStatus', '订单状态（全部）')}
            value={picker.filters.status}
            options={ALL_ORDER_STATUSES.map((s) => ({
              value: s,
              label: t(
                `order.${statusKey(s)}`,
                (orderZh as Record<string, string>)[statusKey(s)],
              ),
            }))}
            onChange={(status) => picker.updateFilters({ status })}
          />
          <Select
            className="w-[110px]"
            allowClear
            placeholder={t('problem.pickerCurrency', '币种')}
            value={picker.filters.currency}
            options={[
              { value: 'CNY', label: 'CNY' },
              { value: 'TWD', label: 'TWD' },
            ]}
            onChange={(currency) => picker.updateFilters({ currency })}
          />
          <Button onClick={() => picker.updateFilters()}>
            {t('problem.reset', '重置')}
          </Button>
          {ordersQuery.data && (
            <span className="ml-auto text-xs text-[var(--ant-color-text-tertiary)]">
              {t('problem.pickerCount', '共 {count} 张订单', {
                count: ordersQuery.data.total,
              })}
            </span>
          )}
        </div>

        {ordersQuery.data?.records.length ? (
          <ProTable<Sales.ProblemOrderOption>
            rowKey={(item) => String(item.id)}
            columns={columns}
            dataSource={ordersQuery.data.records}
            search={false}
            options={false}
            dateFormatter="string"
            toolBarRender={false}
            cardProps={false}
            rowSelection={{
              type: 'radio',
              selectedRowKeys: picker.selected
                ? [String(picker.selected.id)]
                : [],
              preserveSelectedRowKeys: true,
              onSelect: (record) => picker.setSelected(record),
            }}
            rowClassName="cursor-pointer"
            onRow={(item) => ({
              tabIndex: 0,
              onClick: () => picker.setSelected(item),
              onDoubleClick: () => confirmOrder(item),
              onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  confirmOrder(item);
                } else if (event.key === ' ') {
                  event.preventDefault();
                  picker.setSelected(item);
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  moveFocus(event.currentTarget, 1);
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  moveFocus(event.currentTarget, -1);
                }
              },
            })}
            pagination={{
              current: picker.page,
              pageSize,
              total: ordersQuery.data.total,
              showSizeChanger: false,
              onChange: picker.setPage,
            }}
            scroll={{ x: 860 }}
          />
        ) : ordersQuery.data ? (
          <p className={`${styles.muted} py-8 text-center`}>
            {t('problem.empty', '暂无问题订单')}
          </p>
        ) : (
          <QueryStatus
            pending={ordersQuery.isPending}
            error={ordersQuery.error}
            retry={() => ordersQuery.refetch()}
          />
        )}
      </div>
    </Modal>
  );
}
