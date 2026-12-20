import {
  type ProColumns,
  ProFormDatePicker,
  ProFormSelect,
  ProFormText,
  ProTable,
  QueryFilter,
} from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, Empty, Spin, Tag } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  businessMonthText,
  cny,
  cny6,
  createFinancePagination,
  normalizeBusinessMonth,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import {
  getAgentCommissionStat,
  getSalesCommissionStat,
  listAgentCommissions,
  listSalesCommissions,
} from '@/services/finance/commissions';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { payoutDetailPath } from '../payouts/path';
import CommissionDetailModal from './CommissionDetailModal';
import CommissionPayoutStatusTag from './PayoutStatusTag';

type CommissionKind = 'sales' | 'agent';

export type CommissionFilter = {
  orderNumber?: string;
  customerName?: string;
  salespersonName?: string;
  agentName?: string;
  completionMonth?: string;
  payoutMonth?: string;
  commissionStatus?: Finance.CommissionStatus;
};

type CommissionRow = Pick<
  Finance.SalesCommission,
  | 'completionId'
  | 'orderId'
  | 'orderNumber'
  | 'customerName'
  | 'salespersonName'
  | 'completionMonth'
  | 'payoutMonth'
  | 'postedAt'
  | 'postingSource'
  | 'payoutStatus'
  | 'paidAmount'
>;

type CommissionTableProps<TRow extends CommissionRow> = {
  rows: TRow[];
  pagination: ReturnType<typeof createFinancePagination>;
  loading: boolean;
  canOpenOrder: boolean;
  canOpenPayout: boolean;
  onOpenPayout: (id: Finance.Id) => void;
  onView: (id: Finance.Id) => void;
};

export function buildCommissionQuery(
  applied: CommissionFilter,
  isSales: boolean,
): Finance.CommissionQuery {
  const completionMonth = normalizeBusinessMonth(applied.completionMonth);
  const payoutMonth = normalizeBusinessMonth(applied.payoutMonth);
  return {
    ...(applied.orderNumber ? { orderNumber: applied.orderNumber } : {}),
    ...(applied.customerName ? { customerName: applied.customerName } : {}),
    ...(applied.salespersonName
      ? { salespersonName: applied.salespersonName }
      : {}),
    ...(!isSales && applied.agentName ? { agentName: applied.agentName } : {}),
    ...(completionMonth ? { completionMonth } : {}),
    ...(payoutMonth ? { payoutMonth } : {}),
    ...(applied.commissionStatus
      ? { commissionStatus: applied.commissionStatus }
      : {}),
  };
}

export default function CommissionList({ kind }: { kind: CommissionKind }) {
  const scopeKey = useFinanceScopeKey();
  return <CommissionContent key={scopeKey} kind={kind} scopeKey={scopeKey} />;
}

function CommissionContent({
  kind,
  scopeKey,
}: {
  kind: CommissionKind;
  scopeKey: string;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const isSales = kind === 'sales';
  const permission = isSales
    ? 'finance-manager:sales-commission:query'
    : 'finance-manager:agent-commission:query';
  const allowed = hasPermission(permission);
  const canOpenOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canOpenPayroll = hasPermission('finance-manager:sales-payroll:query');
  const canOpenAgentPayout = hasPermission(
    'finance-manager:agent-payout:query',
  );
  const canOpenPayout = isSales ? canOpenPayroll : canOpenAgentPayout;
  const openPayout = (payoutId: Finance.Id) => {
    history.push(
      payoutDetailPath(isSales ? 'PAYROLL' : 'COMMISSION', payoutId),
    );
  };

  const [applied, setApplied] = useState<CommissionFilter>({});
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<Finance.Id>();

  const queryBase = buildCommissionQuery(applied, isSales);
  const listKey = isSales ? 'sales-commissions' : 'agent-commissions';
  const statKey = isSales ? 'sales-commission-stat' : 'agent-commission-stat';
  const listQuery = useQuery({
    queryKey: [listKey, scopeKey, queryBase, page],
    queryFn: () =>
      isSales
        ? listSalesCommissions({
            ...queryBase,
            pageNum: page,
            pageSize: 15,
          })
        : listAgentCommissions({
            ...queryBase,
            pageNum: page,
            pageSize: 15,
          }),
    enabled: allowed,
    retry: false,
  });
  const statQuery = useQuery({
    queryKey: [statKey, scopeKey, queryBase],
    queryFn: () =>
      isSales
        ? getSalesCommissionStat(queryBase)
        : getAgentCommissionStat(queryBase),
    enabled: allowed,
    retry: false,
  });

  const applyFilters = (values: CommissionFilter) => {
    const trim = (value?: string) => value?.trim() || undefined;
    setApplied({
      orderNumber: trim(values.orderNumber),
      customerName: isSales ? trim(values.customerName) : undefined,
      salespersonName: trim(values.salespersonName),
      agentName: !isSales ? trim(values.agentName) : undefined,
      completionMonth: values.completionMonth,
      payoutMonth: values.payoutMonth,
      commissionStatus: values.commissionStatus,
    });
    setPage(1);
  };
  const hasFilters = Object.keys(queryBase).length > 0;
  const salesStat = statQuery.data as Finance.SalesCommissionStat | undefined;
  const agentStat = statQuery.data as Finance.AgentCommissionStat | undefined;
  const pagination = createFinancePagination({
    current: page,
    total: listQuery.data?.total ?? 0,
    t: f,
    onChange: setPage,
  });
  const tableProps: Omit<CommissionTableProps<CommissionRow>, 'rows'> = {
    pagination,
    loading: listQuery.isFetching,
    canOpenOrder,
    canOpenPayout,
    onOpenPayout: openPayout,
    onView: setDetailId,
  };

  return (
    <WorkspacePage
      title={f(isSales ? 'salesCommissionTitle' : 'agentCommissionTitle')}
      subtitle={f(
        isSales ? 'salesCommissionSubtitle' : 'agentCommissionSubtitle',
      )}
    >
      {!allowed ? (
        <Alert showIcon type="warning" title={f('noAccess')} />
      ) : (
        <div className={styles.stack}>
          <Alert showIcon type="info" title={f('commissionF4Notice')} />
          {statQuery.error ? (
            <Alert
              showIcon
              type="error"
              title={f('commissionStatError')}
              description={errorMessage(
                statQuery.error,
                f('commissionLoadFailed'),
              )}
              action={
                <Button size="small" onClick={() => void statQuery.refetch()}>
                  {f('commissionRetry')}
                </Button>
              }
            />
          ) : statQuery.isPending ? (
            <div className="flex justify-center py-2">
              <Spin size="small" />
            </div>
          ) : statQuery.data ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Stat
                label={f('commissionCount')}
                value={String(statQuery.data.count)}
              />
              {isSales ? (
                <>
                  <Stat
                    label={f('commissionProfitAmount')}
                    value={cny(salesStat?.profitAmount)}
                  />
                  <Stat
                    label={f('commissionBase')}
                    value={cny(salesStat?.commissionBase)}
                  />
                  <Stat
                    label={f('commissionGross')}
                    value={cny6(salesStat?.grossCommission)}
                  />
                  <Stat
                    label={f('commissionAgentShare')}
                    value={cny6(salesStat?.agentCommissionShare)}
                  />
                  <Stat
                    label={f('commissionSalesNet')}
                    value={cny(salesStat?.salespersonAmount)}
                  />
                </>
              ) : (
                <>
                  <Stat
                    label={f('commissionA1')}
                    value={cny6(agentStat?.agentCommissionShare)}
                  />
                  <Stat
                    label={f('commissionA2')}
                    value={cny6(agentStat?.agentProfitShare)}
                  />
                  <Stat
                    label={f('commissionAgentTotal')}
                    value={cny(agentStat?.agentAmount)}
                  />
                </>
              )}
            </div>
          ) : null}

          <section className={`${styles.panel} ${styles.listRows}`}>
            <div className={styles.filters}>
              <div className="w-full min-w-0">
                <QueryFilter<CommissionFilter>
                  defaultCollapsed={false}
                  isKeyPressSubmit={false}
                  labelWidth="auto"
                  dateFormatter="YYYY-MM"
                  searchText={f('commissionSearch')}
                  resetText={f('commissionReset')}
                  onFinish={applyFilters}
                  onReset={() => {
                    setApplied({});
                    setPage(1);
                  }}
                >
                  <ProFormText
                    name="orderNumber"
                    fieldProps={{
                      'aria-label': f('commissionOrderNumber'),
                      placeholder: f('commissionOrderNumber'),
                      maxLength: 64,
                      allowClear: true,
                    }}
                  />
                  {isSales && (
                    <ProFormText
                      name="customerName"
                      fieldProps={{
                        'aria-label': f('commissionCustomerName'),
                        placeholder: f('commissionCustomerName'),
                        maxLength: 256,
                        allowClear: true,
                      }}
                    />
                  )}
                  <ProFormText
                    name="salespersonName"
                    fieldProps={{
                      'aria-label': f('commissionSalespersonName'),
                      placeholder: f('commissionSalespersonName'),
                      maxLength: 128,
                      allowClear: true,
                    }}
                  />
                  {!isSales && (
                    <ProFormText
                      name="agentName"
                      fieldProps={{
                        'aria-label': f('commissionAgentName'),
                        placeholder: f('commissionAgentName'),
                        maxLength: 128,
                        allowClear: true,
                      }}
                    />
                  )}
                  <ProFormDatePicker
                    name="completionMonth"
                    fieldProps={{
                      picker: 'month',
                      format: 'YYYY-MM',
                      'aria-label': f('commissionCompletionMonth'),
                      placeholder: f('commissionCompletionMonth'),
                    }}
                  />
                  <ProFormDatePicker
                    name="payoutMonth"
                    fieldProps={{
                      picker: 'month',
                      format: 'YYYY-MM',
                      'aria-label': f('commissionPayoutMonth'),
                      placeholder: f('commissionPayoutMonth'),
                    }}
                  />
                  <ProFormSelect
                    name="commissionStatus"
                    fieldProps={{
                      'aria-label': f('commissionStatus'),
                      allowClear: true,
                      placeholder: f('commissionAllStatuses'),
                      options: [
                        {
                          value: 'CONFIRMED',
                          label: f('commissionConfirmed'),
                        },
                      ],
                    }}
                  />
                </QueryFilter>
              </div>
            </div>
            {listQuery.isPending ? (
              <div className="flex justify-center p-10">
                <Spin />
              </div>
            ) : listQuery.error ? (
              <div className="p-4">
                <Alert
                  showIcon
                  type="error"
                  title={f('commissionListError')}
                  description={errorMessage(
                    listQuery.error,
                    f('commissionLoadFailed'),
                  )}
                  action={
                    <Button
                      size="small"
                      onClick={() => void listQuery.refetch()}
                    >
                      {f('commissionRetry')}
                    </Button>
                  }
                />
              </div>
            ) : !listQuery.data?.records.length ? (
              <div className="py-12">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={f(
                    hasFilters ? 'commissionEmpty' : 'commissionNoRecords',
                  )}
                />
              </div>
            ) : isSales ? (
              <SalesTable
                rows={listQuery.data.records as Finance.SalesCommission[]}
                {...tableProps}
              />
            ) : (
              <AgentTable
                rows={listQuery.data.records as Finance.AgentCommission[]}
                {...tableProps}
              />
            )}
          </section>
        </div>
      )}
      {detailId && (
        <CommissionDetailModal
          kind={kind}
          completionId={detailId}
          scopeKey={scopeKey}
          canOpenPayout={canOpenPayout}
          onOpenPayout={openPayout}
          onClose={() => setDetailId(undefined)}
        />
      )}
    </WorkspacePage>
  );
}

function createCommissionColumns<T extends CommissionRow>({
  f,
  styles,
  canOpenOrder,
  onView,
}: {
  f: ReturnType<typeof useFinanceText>;
  styles: ReturnType<typeof useStyles>['styles'];
  canOpenOrder: boolean;
  onView: (id: Finance.Id) => void;
}) {
  const sourceText = (source?: Finance.PostingSource | null) =>
    source === 'AUTO'
      ? f('commissionSourceAuto')
      : source === 'MANUAL'
        ? f('commissionSourceManual')
        : '—';
  const order: ProColumns<T> = {
    title: f('commissionOrder'),
    key: 'order',
    render: (_, row) => (
      <div className={styles.listTitle}>
        {canOpenOrder ? (
          <Link to={orderDetailPath(row.orderId)}>{row.orderNumber}</Link>
        ) : (
          <strong>{row.orderNumber}</strong>
        )}
        <span className={styles.muted}>{row.customerName || '—'}</span>
      </div>
    ),
  };
  const salesperson: ProColumns<T> = {
    title: f('commissionSalesperson'),
    dataIndex: 'salespersonName',
    key: 'salespersonName',
    render: (_, row) => row.salespersonName || '—',
  };
  const months: ProColumns<T> = {
    title: f('commissionCompletionAndPayoutMonth'),
    key: 'months',
    render: (_, row) => (
      <div className="whitespace-nowrap">
        <strong>{businessMonthText(row.completionMonth)}</strong>
        <div className={styles.muted}>{businessMonthText(row.payoutMonth)}</div>
      </div>
    ),
  };
  const postedAt: ProColumns<T> = {
    title: f('commissionPostedAt'),
    dataIndex: 'postedAt',
    key: 'postedAt',
    render: (_, row) => (
      <div className="whitespace-nowrap">
        {row.postedAt ? dateText(row.postedAt) : '—'}
        <div className={styles.muted}>{sourceText(row.postingSource)}</div>
      </div>
    ),
  };
  const paidAmount: ProColumns<T> = {
    title: f('commissionPaidAmount'),
    dataIndex: 'paidAmount',
    key: 'paidAmount',
    align: 'right',
    render: (_, row) => (
      <span className="whitespace-nowrap">
        {row.payoutStatus === 'PAID' ? cny(row.paidAmount) : '—'}
      </span>
    ),
  };
  const status: ProColumns<T> = {
    title: f('commissionStatusLabel'),
    key: 'status',
    render: () => <Tag color="blue">{f('commissionConfirmed')}</Tag>,
  };
  const actions: ProColumns<T> = {
    title: f('commissionActions'),
    key: 'actions',
    valueType: 'option',
    render: (_, row) => (
      <Button type="link" size="small" onClick={() => onView(row.completionId)}>
        {f('commissionViewDetail')}
      </Button>
    ),
  };
  return { order, salesperson, months, postedAt, paidAmount, status, actions };
}

const sharedTableProps = {
  rowKey: 'completionId',
  search: false,
  options: false,
} as const;

function SalesTable({
  rows,
  pagination,
  loading,
  canOpenOrder,
  canOpenPayout,
  onOpenPayout,
  onView,
}: CommissionTableProps<Finance.SalesCommission>) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const shared = createCommissionColumns<Finance.SalesCommission>({
    f,
    styles,
    canOpenOrder,
    onView,
  });
  const columns: ProColumns<Finance.SalesCommission>[] = [
    shared.order,
    shared.salesperson,
    shared.months,
    shared.postedAt,
    {
      title: f('commissionSalesAmount'),
      dataIndex: 'salespersonAmount',
      key: 'salespersonAmount',
      align: 'right',
      render: (_, row) => (
        <strong className="whitespace-nowrap">
          {cny(row.salespersonAmount)}
        </strong>
      ),
    },
    {
      title: f('commissionPayoutStatus'),
      dataIndex: 'payoutStatus',
      key: 'payoutStatus',
      render: (_, row) => (
        <CommissionPayoutStatusTag status={row.payoutStatus} kind="sales" />
      ),
    },
    {
      title: f('commissionPayrollNumber'),
      dataIndex: 'payrollNumber',
      key: 'payrollNumber',
      render: (_, row) =>
        row.payrollId != null && canOpenPayout ? (
          <Button
            type="link"
            size="small"
            className="!p-0"
            onClick={() => onOpenPayout(row.payrollId as Finance.Id)}
          >
            {row.payrollNumber || String(row.payrollId)}
          </Button>
        ) : (
          row.payrollNumber || f('commissionNotIncluded')
        ),
    },
    shared.paidAmount,
    shared.status,
    shared.actions,
  ];
  return (
    <ProTable<Finance.SalesCommission>
      {...sharedTableProps}
      columns={columns}
      dataSource={rows}
      loading={loading}
      pagination={pagination}
      scroll={{ x: 1380 }}
    />
  );
}

function AgentTable({
  rows,
  pagination,
  loading,
  canOpenOrder,
  canOpenPayout,
  onOpenPayout,
  onView,
}: CommissionTableProps<Finance.AgentCommission>) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const shared = createCommissionColumns<Finance.AgentCommission>({
    f,
    styles,
    canOpenOrder,
    onView,
  });
  const columns: ProColumns<Finance.AgentCommission>[] = [
    shared.order,
    shared.salesperson,
    {
      title: f('commissionAgent'),
      dataIndex: 'agentName',
      key: 'agentName',
      render: (_, row) => row.agentName || '—',
    },
    shared.months,
    shared.postedAt,
    {
      title: f('commissionA1'),
      dataIndex: 'agentCommissionShare',
      key: 'agentCommissionShare',
      align: 'right',
      render: (_, row) => (
        <span className="whitespace-nowrap">
          {cny6(row.agentCommissionShare)}
        </span>
      ),
    },
    {
      title: f('commissionA2'),
      dataIndex: 'agentProfitShare',
      key: 'agentProfitShare',
      align: 'right',
      render: (_, row) => (
        <span className="whitespace-nowrap">{cny6(row.agentProfitShare)}</span>
      ),
    },
    {
      title: f('commissionAgentAmount'),
      dataIndex: 'agentAmount',
      key: 'agentAmount',
      align: 'right',
      render: (_, row) => (
        <strong className="whitespace-nowrap">{cny(row.agentAmount)}</strong>
      ),
    },
    {
      title: f('commissionPayoutStatus'),
      dataIndex: 'payoutStatus',
      key: 'payoutStatus',
      render: (_, row) => (
        <CommissionPayoutStatusTag status={row.payoutStatus} kind="agent" />
      ),
    },
    {
      title: f('commissionPayoutNumber'),
      dataIndex: 'payoutNumber',
      key: 'payoutNumber',
      render: (_, row) =>
        row.payoutId != null && canOpenPayout ? (
          <Button
            type="link"
            size="small"
            className="!p-0"
            onClick={() => onOpenPayout(row.payoutId as Finance.Id)}
          >
            {row.payoutNumber || String(row.payoutId)}
          </Button>
        ) : (
          row.payoutNumber || f('commissionNotIncluded')
        ),
    },
    shared.paidAmount,
    shared.status,
    shared.actions,
  ];
  return (
    <ProTable<Finance.AgentCommission>
      {...sharedTableProps}
      columns={columns}
      dataSource={rows}
      loading={loading}
      pagination={pagination}
      scroll={{ x: 1700 }}
    />
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-solid border-current/10 bg-white/[0.02] px-4 py-3">
      <span className="text-[12px] opacity-65">{label}</span>
      <strong className="mt-1 block break-words text-[18px] tabular-nums">
        {value}
      </strong>
    </div>
  );
}
