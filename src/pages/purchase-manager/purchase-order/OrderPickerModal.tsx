import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Button, Input, Modal, Select, Tag } from 'antd';
import type { KeyboardEvent } from 'react';
import { pageSize } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  useDefaultOrderSelection,
  useSalesOrderPicker,
} from '@/hooks/useSalesOrderPicker';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import orderZh from '@/locales/zh-CN/order';
import {
  OrderStatusTag,
  statusKey,
} from '@/pages/sales-manager/sales-order/shared';
import { listPurchaseOrderOptions } from '@/services/purchase/purchaseOrder';
import { listSalespeople } from '@/services/team/salesperson';
import { dateText } from '@/utils/date';
import { money } from '@/utils/money';

export default function OrderPickerModal({
  currentOrderId,
  onCancel,
  onSelect,
}: {
  currentOrderId?: Purchase.Id | null;
  onCancel: () => void;
  onSelect: (order: Purchase.OrderOption) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const scopeKey = useUserScopeKey();
  useRestoreFocus();
  const picker = useSalesOrderPicker<Purchase.OrderOption>();

  const ordersQuery = useQuery({
    queryKey: ['purchase-order-picker', scopeKey, picker.queryParams],
    queryFn: () => listPurchaseOrderOptions(picker.queryParams),
    retry: false,
  });

  const canListSalespeople = hasPermission('team-manager:salesperson:query');
  const salesQuery = useQuery({
    queryKey: ['purchase-order-picker-salespeople', scopeKey],
    queryFn: () => listSalespeople({ pageNum: 1, pageSize: 100 }),
    enabled: canListSalespeople,
    retry: false,
  });

  useDefaultOrderSelection(currentOrderId, ordersQuery.data?.records, picker);

  const confirmOrder = (order?: Purchase.OrderOption) => {
    const target = order ?? picker.selected;
    if (!target) return;
    onSelect(target);
  };

  const columns: ProColumns<Purchase.OrderOption>[] = [
    {
      title: t('purchase.orderPickerColOrder', '订单编号 / 下单时间'),
      key: 'order',
      search: false,
      render: (_, item) => (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="font-mono">{item.orderNumber}</strong>
            {currentOrderId != null &&
              String(currentOrderId) === String(item.id) && (
                <Tag color="blue">
                  {t('purchase.orderPickerCurrentTag', '当前关联')}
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
      title: t('purchase.orderPickerColCustomer', '客户 / 联系人'),
      key: 'customer',
      search: false,
      render: (_, item) => (
        <>
          <div>{item.customerName || '—'}</div>
          <div className={styles.muted}>{item.contactName || '—'}</div>
        </>
      ),
    },
    {
      title: t('purchase.orderPickerColSales', '销售归属'),
      key: 'salesperson',
      search: false,
      render: (_, item) => item.salespersonName || '—',
    },
    {
      title: t('purchase.orderPickerColGoods', '订单商品概览'),
      key: 'goods',
      search: false,
      render: (_, item) => {
        const goods = (item as Purchase.OrderOption & { goodsSummary?: string })
          .goodsSummary;
        return goods || '—';
      },
    },
    {
      title: t('purchase.orderPickerColStatus', '状态 / 采购'),
      key: 'status',
      search: false,
      render: (_, item) => (
        <>
          <OrderStatusTag status={item.status} />
          <div className={styles.muted}>
            {item.activePurchaseCount > 0
              ? t('purchase.orderPickerLinkedCount', '已关联 {count} 张采购', {
                  count: item.activePurchaseCount,
                })
              : t('purchase.orderPickerNoLinked', '暂无关联采购')}
          </div>
        </>
      ),
    },
    {
      title: t('purchase.orderPickerColAmount', '订单总售价'),
      key: 'amount',
      align: 'right',
      search: false,
      render: (_, item) => {
        const taxAmount = (
          item as Purchase.OrderOption & { taxAmount?: number }
        ).taxAmount;
        return (
          <>
            <strong className="whitespace-nowrap tabular-nums">
              {money(item.totalAmount, item.currency)}
            </strong>
            {taxAmount != null && (
              <div className={styles.muted}>
                {t('purchase.orderPickerTax', '税金 {amount}', {
                  amount: money(taxAmount, item.currency),
                })}
              </div>
            )}
          </>
        );
      },
    },
  ];

  const hasFilters = Boolean(
    picker.filters.keyword.trim() ||
      picker.filters.salespersonId ||
      picker.filters.status ||
      picker.filters.currency,
  );

  return (
    <Modal
      open
      destroyOnHidden
      width="min(1040px, calc(100vw - 40px))"
      title={t('purchase.orderPickerTitle', '选择关联订单')}
      styles={{
        body: {
          maxHeight: 'calc(min(760px, 100dvh - 48px) - 130px)',
          overflowY: 'auto',
        },
      }}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-left text-xs text-[var(--ant-color-text-secondary)]">
            {picker.selected
              ? t(
                  'purchase.orderPickerSelectedSummary',
                  '已选：{orderNumber} · {customer} · {total}',
                  {
                    orderNumber: picker.selected.orderNumber,
                    customer: picker.selected.customerName || '—',
                    total: money(
                      picker.selected.totalAmount,
                      picker.selected.currency,
                    ),
                  },
                )
              : t('purchase.orderPickerNoneSelected', '请先选择一张订单')}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('purchase.cancel', '取消')}</Button>
            <Button
              type="primary"
              disabled={!picker.selected}
              onClick={() => confirmOrder()}
            >
              {t('purchase.orderPickerConfirm', '确认选择')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <div className="-mt-2 text-xs text-[var(--ant-color-text-secondary)]">
          {t(
            'purchase.orderPickerHint',
            '仅展示未完结订单；选定后将自动带入该订单的商品明细作为采购起点（双击行可快速选用）。',
          )}
        </div>
        <div className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(220px,2fr)_repeat(3,minmax(120px,1fr))_auto]">
          <div className="erp-query-field !max-w-none">
            <span>{t('purchase.orderPickerKeywordLabel', '关键字搜索')}</span>
            <Input
              className="w-full max-w-full"
              allowClear
              placeholder={t(
                'purchase.orderPickerKeyword',
                '输入订单编号、客户名称、联系人或商品名称…',
              )}
              value={picker.filters.keyword}
              onChange={(e) =>
                picker.updateFilters({ keyword: e.target.value })
              }
            />
          </div>
          <div className="erp-query-field !max-w-none">
            <span>{t('purchase.orderPickerSalesperson', '归属销售')}</span>
            <Select
              className="w-full"
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={t('purchase.orderPickerAllSales', '全部销售')}
              value={picker.filters.salespersonId}
              options={(salesQuery.data?.records ?? []).map((s) => ({
                value: String(s.id),
                label: s.name || String(s.id),
              }))}
              onChange={(salespersonId) =>
                picker.updateFilters({ salespersonId })
              }
            />
          </div>
          <div className="erp-query-field !max-w-none">
            <span>{t('purchase.orderPickerStatus', '订单状态')}</span>
            <Select
              className="w-full"
              allowClear
              placeholder={t('purchase.orderPickerAllStatuses', '全部未完结')}
              value={picker.filters.status}
              options={[
                {
                  value: 'RECEIVING',
                  label: t(
                    `order.${statusKey('RECEIVING')}`,
                    (orderZh as Record<string, string>)[statusKey('RECEIVING')],
                  ),
                },
                {
                  value: 'PENDING_COMPLETION',
                  label: t(
                    `order.${statusKey('PENDING_COMPLETION')}`,
                    (orderZh as Record<string, string>)[
                      statusKey('PENDING_COMPLETION')
                    ],
                  ),
                },
              ]}
              onChange={(status) => picker.updateFilters({ status })}
            />
          </div>
          <div className="erp-query-field !max-w-none">
            <span>{t('purchase.orderPickerCurrency', '币种')}</span>
            <Select
              className="w-full"
              allowClear
              placeholder={t('purchase.orderPickerAllCurrencies', '全部币种')}
              value={picker.filters.currency}
              options={[
                { value: 'CNY', label: 'CNY' },
                { value: 'TWD', label: 'TWD' },
              ]}
              onChange={(currency) => picker.updateFilters({ currency })}
            />
          </div>
          <Button onClick={() => picker.updateFilters()}>
            {t('purchase.reset', '重置筛选')}
          </Button>
        </div>
        {ordersQuery.data && (
          <div className="text-xs text-[var(--ant-color-text-tertiary)]">
            {hasFilters
              ? t(
                  'purchase.orderPickerMetaFiltered',
                  '已筛选 {count} 笔未完结订单',
                  {
                    count: ordersQuery.data.total,
                  },
                )
              : t('purchase.orderPickerMetaAll', '共 {count} 笔未完结订单', {
                  count: ordersQuery.data.total,
                })}
          </div>
        )}

        {ordersQuery.data?.records.length ? (
          <ProTable<Purchase.OrderOption>
            rowKey={(item) => String(item.id)}
            columns={columns}
            dataSource={ordersQuery.data.records}
            search={false}
            options={false}
            dateFormatter="string"
            toolBarRender={false}
            cardProps={false}
            tableAlertRender={false}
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
            scroll={{ x: 820 }}
          />
        ) : ordersQuery.data ? (
          <div className="grid justify-items-center gap-2 py-8 text-center">
            <strong>
              {t('purchase.orderPickerEmptyTitle', '没有符合条件的未完结订单')}
            </strong>
            <span className={styles.muted}>
              {t(
                'purchase.orderPickerEmptyHint',
                '可调整关键字或筛选条件；仅未完结且未取消的订单可关联。',
              )}
            </span>
            {hasFilters && (
              <Button size="small" onClick={() => picker.updateFilters()}>
                {t('purchase.reset', '重置筛选')}
              </Button>
            )}
          </div>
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
