import { useQuery } from '@tanstack/react-query';
import { Button, Input, Modal, Radio, Select, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { cleanInput } from '@/pages/finance-manager/shared';
import {
  OrderStatusTag,
  statusKey,
  useOrderText,
} from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  GridTable,
  money,
  Paginator,
  pageSize,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import { listPurchaseOrderOptions } from '@/services/purchase/purchaseOrder';
import { listSalespeople } from '@/services/team/salesperson';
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
  const [keyword, setKeyword] = useState('');
  const [salespersonId, setSalespersonId] = useState<string>();
  const [status, setStatus] = useState<Sales.OrderStatus>();
  const [currency, setCurrency] = useState<Sales.Currency>();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Purchase.OrderOption>();

  const queryParams: Purchase.OrderOptionQuery = {
    keyword: cleanInput(keyword),
    salespersonId,
    status,
    currency,
    pageNum: page,
    pageSize,
  };

  const ordersQuery = useQuery({
    queryKey: ['purchase-order-picker', queryParams],
    queryFn: () => listPurchaseOrderOptions(queryParams),
    retry: false,
  });

  const salesQuery = useQuery({
    queryKey: ['purchase-order-picker-salespeople'],
    queryFn: () => listSalespeople({ pageNum: 1, pageSize: 100 }),
    retry: false,
  });

  useEffect(() => {
    if (!selected && currentOrderId && ordersQuery.data?.records.length) {
      const matched = ordersQuery.data.records.find(
        (item) => String(item.id) === String(currentOrderId),
      );
      if (matched) setSelected(matched);
    }
  }, [currentOrderId, ordersQuery.data, selected]);

  const handleReset = () => {
    setKeyword('');
    setSalespersonId(undefined);
    setStatus(undefined);
    setCurrency(undefined);
    setPage(1);
  };

  const confirmOrder = (order?: Purchase.OrderOption) => {
    const target = order ?? selected;
    if (!target) return;
    onSelect(target);
  };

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
            {selected
              ? p('orderPickerSelectedSummary', {
                  orderNumber: selected.orderNumber,
                  customer: selected.customerName || '—',
                  total: money(selected.totalAmount, selected.currency),
                })
              : p('orderPickerNoneSelected')}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{p('cancel')}</Button>
            <Button
              type="primary"
              disabled={!selected}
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
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(1);
            }}
          />
          <Select
            className="w-[150px]"
            allowClear
            showSearch={{ optionFilterProp: 'label' }}
            placeholder={p('orderPickerSalesperson')}
            value={salespersonId}
            options={(salesQuery.data?.records ?? []).map((s) => ({
              value: String(s.id),
              label: s.name || String(s.id),
            }))}
            onChange={(v) => {
              setSalespersonId(v);
              setPage(1);
            }}
          />
          <Select
            className="w-[150px]"
            allowClear
            placeholder={p('orderPickerStatus')}
            value={status}
            options={[
              { value: 'RECEIVING', label: t(statusKey('RECEIVING')) },
              {
                value: 'PENDING_COMPLETION',
                label: t(statusKey('PENDING_COMPLETION')),
              },
            ]}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          />
          <Select
            className="w-[110px]"
            allowClear
            placeholder={p('orderPickerCurrency')}
            value={currency}
            options={[
              { value: 'CNY', label: 'CNY' },
              { value: 'TWD', label: 'TWD' },
            ]}
            onChange={(v) => {
              setCurrency(v);
              setPage(1);
            }}
          />
          <Button onClick={handleReset}>{p('reset')}</Button>
          {ordersQuery.data && (
            <span className="ml-auto text-xs text-[var(--ant-color-text-tertiary)]">
              {p('orderPickerCount', { count: ordersQuery.data.total })}
            </span>
          )}
        </div>

        {ordersQuery.data?.records.length ? (
          <>
            <GridTable
              minimum={780}
              alignRight={[5]}
              headers={[
                '',
                p('filterOrderNumber'),
                p('contactAndPhone'),
                p('orderPickerSalesperson'),
                p('status'),
                p('colTotalAmount'),
              ]}
            >
              {ordersQuery.data.records.map((item) => {
                const isSelected = String(selected?.id) === String(item.id);
                const isCurrent =
                  currentOrderId != null &&
                  String(currentOrderId) === String(item.id);
                return (
                  <tr
                    key={String(item.id)}
                    tabIndex={0}
                    className={`cursor-pointer ${isSelected ? 'bg-[var(--ant-color-primary-bg)]' : ''}`}
                    onClick={() => setSelected(item)}
                    onDoubleClick={() => confirmOrder(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        confirmOrder(item);
                      }
                    }}
                  >
                    <td>
                      <Radio checked={isSelected} />
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong>{item.orderNumber}</strong>
                        {isCurrent && (
                          <Tag color="blue">{p('orderPickerCurrentTag')}</Tag>
                        )}
                      </div>
                      <div className={styles.muted}>
                        {item.gmtCreate ? dateText(item.gmtCreate) : '—'}
                      </div>
                    </td>
                    <td>
                      <div>{item.customerName || '—'}</div>
                      <div className={styles.muted}>
                        {item.contactName || '—'}
                      </div>
                    </td>
                    <td>{item.salespersonName || '—'}</td>
                    <td>
                      <OrderStatusTag status={item.status} />
                      {item.activePurchaseCount > 0 && (
                        <div className={styles.muted}>
                          {p('orderPickerLinkedCount', {
                            count: item.activePurchaseCount,
                          })}
                        </div>
                      )}
                    </td>
                    <td className="quote-right">
                      <strong>{money(item.totalAmount, item.currency)}</strong>
                      <div className={styles.muted}>{item.currency}</div>
                    </td>
                  </tr>
                );
              })}
            </GridTable>
            <div className={styles.templatePager}>
              <span className={styles.muted}>
                {p('orderPickerCount', { count: ordersQuery.data.total })}
              </span>
              <Paginator
                page={page}
                total={ordersQuery.data.total}
                onChange={setPage}
              />
            </div>
          </>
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
