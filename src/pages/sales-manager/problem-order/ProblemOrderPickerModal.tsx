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
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  useDefaultOrderSelection,
  useSalesOrderPicker,
} from '@/hooks/useSalesOrderPicker';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { cny } from '@/pages/finance-manager/shared';
import {
  OrderStatusTag,
  statusKey,
  useOrderText,
} from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { listProblemOrderOptions } from '@/services/sales/salesOrderProblem';
import { listSalespeople } from '@/services/team/salesperson';
import { dateText } from '@/utils/date';
import { money } from '@/utils/money';
import { useProblemText } from './shared';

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
  const t = useProblemText();
  const o = useOrderText();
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

  const columns: TableColumnsType<Sales.ProblemOrderOption> = [
    {
      title: t('pickerColOrder'),
      key: 'order',
      render: (_, item) => (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="font-mono">{item.orderNumber}</strong>
            {currentOrderId != null &&
              String(currentOrderId) === String(item.id) && (
                <Tag color="blue">{t('pickerCurrentTag')}</Tag>
              )}
          </div>
          <div className={styles.muted}>
            {item.gmtCreate ? dateText(item.gmtCreate) : '—'}
          </div>
        </>
      ),
    },
    {
      title: t('pickerColCustomer'),
      key: 'customer',
      render: (_, item) => (
        <>
          <div>{item.customerName || '—'}</div>
          <div className={styles.muted}>{item.contactName || '—'}</div>
        </>
      ),
    },
    {
      title: t('pickerColOwner'),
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
      title: t('pickerColStatus'),
      key: 'status',
      render: (_, item) => (
        <>
          <OrderStatusTag status={item.status} />
          <div className={styles.muted}>
            {item.problemCount > 0
              ? t('pickerLinkedProblems', { count: item.problemCount })
              : t('pickerNoProblems')}
          </div>
        </>
      ),
    },
    {
      title: t('pickerColAmount'),
      key: 'amount',
      align: 'right',
      render: (_, item) => (
        <>
          <strong className="whitespace-nowrap tabular-nums">
            {money(item.receivableAmount ?? item.totalAmount, item.currency)}
          </strong>
          <div className={styles.muted}>
            {item.postingStatus === 'POSTED' && item.finalProfitAmount != null
              ? `${t('fieldOrderOriginalProfit')} ${cny(item.finalProfitAmount)}`
              : t('pendingPostingCalc')}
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
      title={t('pickerTitle')}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-left text-xs text-[var(--ant-color-text-secondary)]">
            {picker.selected
              ? t('pickerSelectedSummary', {
                  orderNumber: picker.selected.orderNumber,
                  customer: picker.selected.customerName || '—',
                  total: money(
                    picker.selected.receivableAmount ??
                      picker.selected.totalAmount,
                    picker.selected.currency,
                  ),
                })
              : t('pickerNoneSelected')}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('cancel')}</Button>
            <Button
              type="primary"
              disabled={!picker.selected}
              onClick={() => confirmOrder()}
            >
              {t('pickerConfirm')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <div className="text-xs text-[var(--ant-color-text-secondary)]">
          {t('pickerHint')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="w-[260px] max-w-full"
            allowClear
            placeholder={t('pickerKeyword')}
            value={picker.filters.keyword}
            onChange={(e) => picker.updateFilters({ keyword: e.target.value })}
          />
          {canListSalespeople && (
            <Select
              className="w-[150px]"
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={t('pickerSalesperson')}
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
            placeholder={t('pickerStatus')}
            value={picker.filters.status}
            options={ALL_ORDER_STATUSES.map((s) => ({
              value: s,
              label: o(statusKey(s)),
            }))}
            onChange={(status) => picker.updateFilters({ status })}
          />
          <Select
            className="w-[110px]"
            allowClear
            placeholder={t('pickerCurrency')}
            value={picker.filters.currency}
            options={[
              { value: 'CNY', label: 'CNY' },
              { value: 'TWD', label: 'TWD' },
            ]}
            onChange={(currency) => picker.updateFilters({ currency })}
          />
          <Button onClick={() => picker.updateFilters()}>{t('reset')}</Button>
          {ordersQuery.data && (
            <span className="ml-auto text-xs text-[var(--ant-color-text-tertiary)]">
              {t('pickerCount', { count: ordersQuery.data.total })}
            </span>
          )}
        </div>

        {ordersQuery.data?.records.length ? (
          <Table<Sales.ProblemOrderOption>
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
          <p className={`${styles.muted} py-8 text-center`}>{t('empty')}</p>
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
