import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Button, Input, Modal, Radio, Select, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import { cleanInput, cny } from '@/pages/finance-manager/shared';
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
import { listProblemOrderOptions } from '@/services/sales/salesOrderProblem';
import { listSalespeople } from '@/services/team/salesperson';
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
  const scopeKey = useFinanceScopeKey();

  const [keyword, setKeyword] = useState('');
  const [salespersonId, setSalespersonId] = useState<string>();
  const [status, setStatus] = useState<Sales.OrderStatus>();
  const [currency, setCurrency] = useState<Sales.Currency>();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Sales.ProblemOrderOption>();

  const queryParams: Sales.ProblemOrderOptionQuery = {
    keyword: cleanInput(keyword),
    salespersonId,
    status,
    currency,
    pageNum: page,
    pageSize,
  };

  const ordersQuery = useQuery({
    queryKey: ['sales-order-problem-order-options', scopeKey, queryParams],
    queryFn: () => listProblemOrderOptions(queryParams),
    retry: false,
  });

  const canListSalespeople = hasPermission('team-manager:salesperson:query');
  const salesQuery = useQuery({
    queryKey: ['problem-order-picker-salespeople', scopeKey],
    queryFn: () => listSalespeople({ pageNum: 1, pageSize: 100 }),
    enabled: canListSalespeople,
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

  const confirmOrder = (order?: Sales.ProblemOrderOption) => {
    const target = order ?? selected;
    if (!target) return;
    onSelect(target);
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={1040}
      title={t('pickerTitle')}
      onCancel={onCancel}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-left text-xs text-[var(--ant-color-text-secondary)]">
            {selected
              ? t('pickerSelectedSummary', {
                  orderNumber: selected.orderNumber,
                  customer: selected.customerName || '—',
                  total: money(
                    selected.receivableAmount ?? selected.totalAmount,
                    selected.currency,
                  ),
                })
              : t('pickerNoneSelected')}
          </div>
          <div className="flex gap-2">
            <Button onClick={onCancel}>{t('cancel')}</Button>
            <Button
              type="primary"
              disabled={!selected}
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
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(1);
            }}
          />
          {canListSalespeople && (
            <Select
              className="w-[150px]"
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={t('pickerSalesperson')}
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
          )}
          <Select
            className="w-[160px]"
            allowClear
            placeholder={t('pickerStatus')}
            value={status}
            options={ALL_ORDER_STATUSES.map((s) => ({
              value: s,
              label: o(statusKey(s)),
            }))}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          />
          <Select
            className="w-[110px]"
            allowClear
            placeholder={t('pickerCurrency')}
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
          <Button onClick={handleReset}>{t('reset')}</Button>
          {ordersQuery.data && (
            <span className="ml-auto text-xs text-[var(--ant-color-text-tertiary)]">
              {t('pickerCount', { count: ordersQuery.data.total })}
            </span>
          )}
        </div>

        {ordersQuery.data?.records.length ? (
          <>
            <GridTable
              minimum={860}
              alignRight={[5]}
              headers={[
                '',
                t('pickerColOrder'),
                t('pickerColCustomer'),
                t('pickerColOwner'),
                t('pickerColStatus'),
                t('pickerColAmount'),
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
                      } else if (e.key === ' ') {
                        e.preventDefault();
                        setSelected(item);
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        const next = e.currentTarget
                          .nextElementSibling as HTMLElement | null;
                        next?.focus();
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        const prev = e.currentTarget
                          .previousElementSibling as HTMLElement | null;
                        prev?.focus();
                      }
                    }}
                  >
                    <td>
                      <Radio checked={isSelected} />
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="font-mono">
                          {item.orderNumber}
                        </strong>
                        {isCurrent && (
                          <Tag color="blue">{t('pickerCurrentTag')}</Tag>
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
                    <td>
                      <div>{item.salespersonName || '—'}</div>
                      {item.agentName && (
                        <div className={styles.muted}>{item.agentName}</div>
                      )}
                    </td>
                    <td>
                      <OrderStatusTag status={item.status} />
                      <div className={styles.muted}>
                        {item.problemCount > 0
                          ? t('pickerLinkedProblems', {
                              count: item.problemCount,
                            })
                          : t('pickerNoProblems')}
                      </div>
                    </td>
                    <td className="quote-right">
                      <strong className="tabular-nums">
                        {money(
                          item.receivableAmount ?? item.totalAmount,
                          item.currency,
                        )}
                      </strong>
                      <div className={styles.muted}>
                        {item.postingStatus === 'POSTED' &&
                        item.finalProfitAmount != null
                          ? `${t('fieldOrderOriginalProfit')} ${cny(item.finalProfitAmount)}`
                          : t('pendingPostingCalc')}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </GridTable>
            <div className={styles.templatePager}>
              <span className={styles.muted}>
                {t('pickerCount', { count: ordersQuery.data.total })}
              </span>
              <Paginator
                page={page}
                total={ordersQuery.data.total}
                onChange={setPage}
              />
            </div>
          </>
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
