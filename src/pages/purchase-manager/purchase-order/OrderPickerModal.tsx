import { useQuery } from '@tanstack/react-query';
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
import {
  useDefaultOrderSelection,
  useSalesOrderPicker,
} from '@/hooks/useSalesOrderPicker';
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
  const picker = useSalesOrderPicker<Purchase.OrderOption>();

  const ordersQuery = useQuery({
    queryKey: ['purchase-order-picker', picker.queryParams],
    queryFn: () => listPurchaseOrderOptions(picker.queryParams),
    retry: false,
  });

  const salesQuery = useQuery({
    queryKey: ['purchase-order-picker-salespeople'],
    queryFn: () => listSalespeople({ pageNum: 1, pageSize: 100 }),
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
      title: p('filterOrderNumber'),
      key: 'order',
      render: (_, item) => (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <strong>{item.orderNumber}</strong>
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
      title: p('contactAndPhone'),
      key: 'customer',
      render: (_, item) => (
        <>
          <div>{item.customerName || '—'}</div>
          <div className={styles.muted}>{item.contactName || '—'}</div>
        </>
      ),
    },
    {
      title: p('orderPickerSalesperson'),
      key: 'salesperson',
      render: (_, item) => item.salespersonName || '—',
    },
    {
      title: p('status'),
      key: 'status',
      render: (_, item) => (
        <>
          <OrderStatusTag status={item.status} />
          {item.activePurchaseCount > 0 && (
            <div className={styles.muted}>
              {p('orderPickerLinkedCount', {
                count: item.activePurchaseCount,
              })}
            </div>
          )}
        </>
      ),
    },
    {
      title: p('colTotalAmount'),
      key: 'amount',
      align: 'right',
      render: (_, item) => (
        <>
          <strong className="whitespace-nowrap">
            {money(item.totalAmount, item.currency)}
          </strong>
          <div className={styles.muted}>{item.currency}</div>
        </>
      ),
    },
  ];

  return (
    <Modal
      open
      destroyOnHidden
      width={980}
      title={p('orderPickerTitle')}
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
        <div className="text-xs text-[var(--ant-color-text-secondary)]">
          {p('orderPickerHint')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="w-[260px] max-w-full"
            allowClear
            placeholder={p('orderPickerKeyword')}
            value={picker.filters.keyword}
            onChange={(e) => picker.updateFilters({ keyword: e.target.value })}
          />
          <Select
            className="w-[150px]"
            allowClear
            showSearch={{ optionFilterProp: 'label' }}
            placeholder={p('orderPickerSalesperson')}
            value={picker.filters.salespersonId}
            options={(salesQuery.data?.records ?? []).map((s) => ({
              value: String(s.id),
              label: s.name || String(s.id),
            }))}
            onChange={(salespersonId) =>
              picker.updateFilters({ salespersonId })
            }
          />
          <Select
            className="w-[150px]"
            allowClear
            placeholder={p('orderPickerStatus')}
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
          <Select
            className="w-[110px]"
            allowClear
            placeholder={p('orderPickerCurrency')}
            value={picker.filters.currency}
            options={[
              { value: 'CNY', label: 'CNY' },
              { value: 'TWD', label: 'TWD' },
            ]}
            onChange={(currency) => picker.updateFilters({ currency })}
          />
          <Button onClick={() => picker.updateFilters()}>{p('reset')}</Button>
          {ordersQuery.data && (
            <span className="ml-auto text-xs text-[var(--ant-color-text-tertiary)]">
              {p('orderPickerCount', { count: ordersQuery.data.total })}
            </span>
          )}
        </div>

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
            scroll={{ x: 780 }}
          />
        ) : ordersQuery.data ? (
          <p className={`${styles.muted} py-8 text-center`}>{p('empty')}</p>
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
