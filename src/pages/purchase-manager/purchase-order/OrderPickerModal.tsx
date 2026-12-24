import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import {
  Button,
  Input,
  Modal,
  Select,
  Table,
  type TableColumnsType,
  Tag,
} from 'antd';
import type { KeyboardEvent } from 'react';
import { pageSize } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  useDefaultOrderSelection,
  useSalesOrderPicker,
} from '@/hooks/useSalesOrderPicker';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import {
  OrderStatusTag,
  statusKey,
  useOrderText,
} from '@/pages/sales-manager/sales-order/shared';
import { listPurchaseOrderOptions } from '@/services/purchase/purchaseOrder';
import { listSalespeople } from '@/services/team/salesperson';
import { dateText } from '@/utils/date';
import { money } from '@/utils/money';
import { usePurchaseText } from '../shared/ui';

export default function OrderPickerModal({
  currentOrderId,
  onCancel,
  onSelect,
}: {
  currentOrderId?: Purchase.Id | null;
  onCancel: () => void;
  onSelect: (order: Purchase.OrderOption) => void;
}) {
  const p = usePurchaseText();
  const t = useOrderText();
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

  const columns: TableColumnsType<Purchase.OrderOption> = [
    {
      title: p('orderPickerColOrder'),
      key: 'order',
      render: (_, item) => (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="font-mono">{item.orderNumber}</strong>
            {currentOrderId != null &&
              String(currentOrderId) === String(item.id) && (
                <Tag color="blue">{p('orderPickerCurrentTag')}</Tag>
              )}
          </div>
          <div className={styles.muted}>
            {item.gmtCreate ? dateText(item.gmtCreate) : '—'}
          </div>
        </>
      ),
    },
    {
      title: p('orderPickerColCustomer'),
      key: 'customer',
      render: (_, item) => (
        <>
          <div>{item.customerName || '—'}</div>
          <div className={styles.muted}>{item.contactName || '—'}</div>
        </>
      ),
    },
    {
      title: p('orderPickerColSales'),
      key: 'salesperson',
      render: (_, item) => item.salespersonName || '—',
    },
    {
      title: p('orderPickerColGoods'),
      key: 'goods',
      render: (_, item) => {
        const goods = (item as Purchase.OrderOption & { goodsSummary?: string })
          .goodsSummary;
        return goods || '—';
      },
    },
    {
      title: p('orderPickerColStatus'),
      key: 'status',
      render: (_, item) => (
        <>
          <OrderStatusTag status={item.status} />
          <div className={styles.muted}>
            {item.activePurchaseCount > 0
              ? p('orderPickerLinkedCount', {
                  count: item.activePurchaseCount,
                })
              : p('orderPickerNoLinked')}
          </div>
        </>
      ),
    },
    {
      title: p('orderPickerColAmount'),
      key: 'amount',
      align: 'right',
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
                {p('orderPickerTax', {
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
      title={p('orderPickerTitle')}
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
              ? p('orderPickerSelectedSummary', {
                  orderNumber: picker.selected.orderNumber,
                  customer: picker.selected.customerName || '—',
                  total: money(
                    picker.selected.totalAmount,
                    picker.selected.currency,
                  ),
                })
              : p('orderPickerNoneSelected')}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{p('cancel')}</Button>
            <Button
              type="primary"
              disabled={!picker.selected}
              onClick={() => confirmOrder()}
            >
              {p('orderPickerConfirm')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <div className="-mt-2 text-xs text-[var(--ant-color-text-secondary)]">
          {p('orderPickerHint')}
        </div>
        <div className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(220px,2fr)_repeat(3,minmax(120px,1fr))_auto]">
          <div className="erp-query-field !max-w-none">
            <span>{p('orderPickerKeywordLabel')}</span>
            <Input
              className="w-full max-w-full"
              allowClear
              placeholder={p('orderPickerKeyword')}
              value={picker.filters.keyword}
              onChange={(e) =>
                picker.updateFilters({ keyword: e.target.value })
              }
            />
          </div>
          <div className="erp-query-field !max-w-none">
            <span>{p('orderPickerSalesperson')}</span>
            <Select
              className="w-full"
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={p('orderPickerAllSales')}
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
            <span>{p('orderPickerStatus')}</span>
            <Select
              className="w-full"
              allowClear
              placeholder={p('orderPickerAllStatuses')}
              value={picker.filters.status}
              options={[
                { value: 'RECEIVING', label: t(statusKey('RECEIVING')) },
                {
                  value: 'PENDING_COMPLETION',
                  label: t(statusKey('PENDING_COMPLETION')),
                },
              ]}
              onChange={(status) => picker.updateFilters({ status })}
            />
          </div>
          <div className="erp-query-field !max-w-none">
            <span>{p('orderPickerCurrency')}</span>
            <Select
              className="w-full"
              allowClear
              placeholder={p('orderPickerAllCurrencies')}
              value={picker.filters.currency}
              options={[
                { value: 'CNY', label: 'CNY' },
                { value: 'TWD', label: 'TWD' },
              ]}
              onChange={(currency) => picker.updateFilters({ currency })}
            />
          </div>
          <Button onClick={() => picker.updateFilters()}>{p('reset')}</Button>
        </div>
        {ordersQuery.data && (
          <div className="text-xs text-[var(--ant-color-text-tertiary)]">
            {p(hasFilters ? 'orderPickerMetaFiltered' : 'orderPickerMetaAll', {
              count: ordersQuery.data.total,
            })}
          </div>
        )}

        {ordersQuery.data?.records.length ? (
          <Table<Purchase.OrderOption>
            rowKey={(item) => String(item.id)}
            columns={columns}
            dataSource={ordersQuery.data.records}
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
            <strong>{p('orderPickerEmptyTitle')}</strong>
            <span className={styles.muted}>{p('orderPickerEmptyHint')}</span>
            {hasFilters && (
              <Button size="small" onClick={() => picker.updateFilters()}>
                {p('reset')}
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
