import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import {
  Alert,
  Button,
  DatePicker,
  Empty,
  Input,
  Select,
  Spin,
  Tag,
} from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  businessMonthText,
  cny,
  cny6,
  normalizeBusinessMonth,
  useFinanceText,
} from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  errorMessage,
  GridTable,
  Paginator,
} from '@/pages/sales-manager/shared/ui';
import {
  getAgentCommissionStat,
  getSalesCommissionStat,
  listAgentCommissions,
  listSalesCommissions,
} from '@/services/finance/commissions';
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

export function buildCommissionQuery(
  applied: CommissionFilter,
  isSales: boolean,
): Finance.CommissionQuery {
  return {
    ...(applied.orderNumber ? { orderNumber: applied.orderNumber } : {}),
    ...(applied.customerName ? { customerName: applied.customerName } : {}),
    ...(applied.salespersonName
      ? { salespersonName: applied.salespersonName }
      : {}),
    ...(!isSales && applied.agentName ? { agentName: applied.agentName } : {}),
    ...(normalizeBusinessMonth(applied.completionMonth)
      ? {
          completionMonth: normalizeBusinessMonth(
            applied.completionMonth,
          ) as string,
        }
      : {}),
    ...(normalizeBusinessMonth(applied.payoutMonth)
      ? { payoutMonth: normalizeBusinessMonth(applied.payoutMonth) as string }
      : {}),
    ...(applied.commissionStatus
      ? { commissionStatus: applied.commissionStatus }
      : {}),
  };
}

function monthValue(month?: string) {
  const normalized = normalizeBusinessMonth(month);
  return normalized ? dayjs(`${normalized}-01`) : null;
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

  const [orderNumber, setOrderNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [salespersonName, setSalespersonName] = useState('');
  const [agentName, setAgentName] = useState('');
  const [completionMonth, setCompletionMonth] = useState<string>();
  const [payoutMonth, setPayoutMonth] = useState<string>();
  const [status, setStatus] = useState<Finance.CommissionStatus>();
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

  const applyFilters = () => {
    const next: CommissionFilter = {
      ...(orderNumber.trim() ? { orderNumber: orderNumber.trim() } : {}),
      ...(customerName.trim() ? { customerName: customerName.trim() } : {}),
      ...(salespersonName.trim()
        ? { salespersonName: salespersonName.trim() }
        : {}),
      ...(agentName.trim() ? { agentName: agentName.trim() } : {}),
      ...(completionMonth ? { completionMonth } : {}),
      ...(payoutMonth ? { payoutMonth } : {}),
      ...(status ? { commissionStatus: status } : {}),
    };
    setApplied(next);
    setPage(1);
  };
  const resetFilters = () => {
    setOrderNumber('');
    setCustomerName('');
    setSalespersonName('');
    setAgentName('');
    setCompletionMonth(undefined);
    setPayoutMonth(undefined);
    setStatus(undefined);
    setApplied({});
    setPage(1);
  };
  const hasFilters = Boolean(
    applied.orderNumber ||
      applied.customerName ||
      applied.salespersonName ||
      applied.agentName ||
      applied.completionMonth ||
      applied.payoutMonth ||
      applied.commissionStatus,
  );
  const sourceText = (source?: Finance.PostingSource | null) =>
    source === 'AUTO'
      ? f('commissionSourceAuto')
      : source === 'MANUAL'
        ? f('commissionSourceManual')
        : '—';
  const salesStat = statQuery.data as Finance.SalesCommissionStat | undefined;
  const agentStat = statQuery.data as Finance.AgentCommissionStat | undefined;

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

          <section className={`${styles.panel} ${styles.quoteList}`}>
            <div className={styles.filters}>
              <Input
                className={styles.search}
                aria-label={f('commissionOrderNumber')}
                placeholder={f('commissionOrderNumber')}
                maxLength={64}
                allowClear
                value={orderNumber}
                onChange={(event) => setOrderNumber(event.target.value)}
              />
              {isSales && (
                <Input
                  className={styles.search}
                  aria-label={f('commissionCustomerName')}
                  placeholder={f('commissionCustomerName')}
                  maxLength={256}
                  allowClear
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                />
              )}
              <Input
                className={styles.search}
                aria-label={f('commissionSalespersonName')}
                placeholder={f('commissionSalespersonName')}
                maxLength={128}
                allowClear
                value={salespersonName}
                onChange={(event) => setSalespersonName(event.target.value)}
              />
              {!isSales && (
                <Input
                  className={styles.search}
                  aria-label={f('commissionAgentName')}
                  placeholder={f('commissionAgentName')}
                  maxLength={128}
                  allowClear
                  value={agentName}
                  onChange={(event) => setAgentName(event.target.value)}
                />
              )}
              <DatePicker
                picker="month"
                format="YYYY-MM"
                aria-label={f('commissionCompletionMonth')}
                placeholder={f('commissionCompletionMonth')}
                value={monthValue(completionMonth)}
                onChange={(value) =>
                  setCompletionMonth(
                    value ? value.format('YYYY-MM') : undefined,
                  )
                }
              />
              <DatePicker
                picker="month"
                format="YYYY-MM"
                aria-label={f('commissionPayoutMonth')}
                placeholder={f('commissionPayoutMonth')}
                value={monthValue(payoutMonth)}
                onChange={(value) =>
                  setPayoutMonth(value ? value.format('YYYY-MM') : undefined)
                }
              />
              <Select
                aria-label={f('commissionStatus')}
                className="w-[148px]"
                allowClear
                placeholder={f('commissionAllStatuses')}
                value={status}
                options={[
                  {
                    value: 'CONFIRMED',
                    label: f('commissionConfirmed'),
                  },
                ]}
                onChange={(value) => setStatus(value)}
              />
              <Button type="primary" onClick={applyFilters}>
                {f('commissionSearch')}
              </Button>
              <Button type="link" onClick={resetFilters}>
                {f('commissionReset')}
              </Button>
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
                canOpenOrder={canOpenOrder}
                canOpenPayout={canOpenPayroll}
                onOpenPayout={(payoutId) =>
                  history.push(payoutDetailPath('PAYROLL', payoutId))
                }
                onView={setDetailId}
                sourceText={sourceText}
              />
            ) : (
              <AgentTable
                rows={listQuery.data.records as Finance.AgentCommission[]}
                canOpenOrder={canOpenOrder}
                canOpenPayout={canOpenAgentPayout}
                onOpenPayout={(payoutId) =>
                  history.push(payoutDetailPath('COMMISSION', payoutId))
                }
                onView={setDetailId}
                sourceText={sourceText}
              />
            )}
            {listQuery.data && listQuery.data.records.length > 0 && (
              <footer className={styles.templatePager}>
                <span className={styles.muted}>
                  {f('recordCount', {
                    count: listQuery.data.total,
                  })}
                </span>
                <Paginator
                  page={page}
                  total={listQuery.data.total}
                  onChange={setPage}
                />
              </footer>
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
          onOpenPayout={(payoutId) =>
            history.push(
              payoutDetailPath(
                kind === 'sales' ? 'PAYROLL' : 'COMMISSION',
                payoutId,
              ),
            )
          }
          onClose={() => setDetailId(undefined)}
        />
      )}
    </WorkspacePage>
  );
}

function SalesTable({
  rows,
  canOpenOrder,
  canOpenPayout,
  onOpenPayout,
  onView,
  sourceText,
}: {
  rows: Finance.SalesCommission[];
  canOpenOrder: boolean;
  canOpenPayout: boolean;
  onOpenPayout: (id: Finance.Id) => void;
  onView: (id: Finance.Id) => void;
  sourceText: (source?: Finance.PostingSource | null) => string;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  return (
    <GridTable
      minimum={1380}
      alignRight={[4, 7]}
      headers={[
        f('commissionOrder'),
        f('commissionSalesperson'),
        f('commissionCompletionAndPayoutMonth'),
        f('commissionPostedAt'),
        f('commissionSalesAmount'),
        f('commissionPayoutStatus'),
        f('commissionPayrollNumber'),
        f('commissionPaidAmount'),
        f('commissionStatusLabel'),
        f('commissionActions'),
      ]}
    >
      {rows.map((row) => (
        <tr key={String(row.completionId)}>
          <td className={styles.listTitle}>
            {canOpenOrder ? (
              <Link to={orderDetailPath(row.orderId)}>{row.orderNumber}</Link>
            ) : (
              <strong>{row.orderNumber}</strong>
            )}
            <span className={styles.muted}>{row.customerName || '—'}</span>
          </td>
          <td>{row.salespersonName || '—'}</td>
          <td className="whitespace-nowrap">
            <strong>{businessMonthText(row.completionMonth)}</strong>
            <div className={styles.muted}>
              {businessMonthText(row.payoutMonth)}
            </div>
          </td>
          <td className="whitespace-nowrap">
            {row.postedAt ? dateText(row.postedAt) : '—'}
            <div className={styles.muted}>{sourceText(row.postingSource)}</div>
          </td>
          <td className="quote-right whitespace-nowrap">
            <strong>{cny(row.salespersonAmount)}</strong>
          </td>
          <td>
            <CommissionPayoutStatusTag status={row.payoutStatus} kind="sales" />
          </td>
          <td>
            {row.payrollId != null && canOpenPayout ? (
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
            )}
          </td>
          <td className="quote-right whitespace-nowrap">
            {row.payoutStatus === 'PAID' ? cny(row.paidAmount) : '—'}
          </td>
          <td>
            <Tag color="blue">{f('commissionConfirmed')}</Tag>
          </td>
          <td>
            <Button
              type="link"
              size="small"
              onClick={() => onView(row.completionId)}
            >
              {f('commissionViewDetail')}
            </Button>
          </td>
        </tr>
      ))}
    </GridTable>
  );
}

function AgentTable({
  rows,
  canOpenOrder,
  canOpenPayout,
  onOpenPayout,
  onView,
  sourceText,
}: {
  rows: Finance.AgentCommission[];
  canOpenOrder: boolean;
  canOpenPayout: boolean;
  onOpenPayout: (id: Finance.Id) => void;
  onView: (id: Finance.Id) => void;
  sourceText: (source?: Finance.PostingSource | null) => string;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  return (
    <GridTable
      minimum={1700}
      alignRight={[5, 6, 7, 10]}
      headers={[
        f('commissionOrder'),
        f('commissionSalesperson'),
        f('commissionAgent'),
        f('commissionCompletionAndPayoutMonth'),
        f('commissionPostedAt'),
        f('commissionA1'),
        f('commissionA2'),
        f('commissionAgentAmount'),
        f('commissionPayoutStatus'),
        f('commissionPayoutNumber'),
        f('commissionPaidAmount'),
        f('commissionStatusLabel'),
        f('commissionActions'),
      ]}
    >
      {rows.map((row) => (
        <tr key={String(row.completionId)}>
          <td className={styles.listTitle}>
            {canOpenOrder ? (
              <Link to={orderDetailPath(row.orderId)}>{row.orderNumber}</Link>
            ) : (
              <strong>{row.orderNumber}</strong>
            )}
            <span className={styles.muted}>{row.customerName || '—'}</span>
          </td>
          <td>{row.salespersonName || '—'}</td>
          <td>{row.agentName || '—'}</td>
          <td className="whitespace-nowrap">
            <strong>{businessMonthText(row.completionMonth)}</strong>
            <div className={styles.muted}>
              {businessMonthText(row.payoutMonth)}
            </div>
          </td>
          <td className="whitespace-nowrap">
            {row.postedAt ? dateText(row.postedAt) : '—'}
            <div className={styles.muted}>{sourceText(row.postingSource)}</div>
          </td>
          <td className="quote-right whitespace-nowrap">
            {cny6(row.agentCommissionShare)}
          </td>
          <td className="quote-right whitespace-nowrap">
            {cny6(row.agentProfitShare)}
          </td>
          <td className="quote-right whitespace-nowrap">
            <strong>{cny(row.agentAmount)}</strong>
          </td>
          <td>
            <CommissionPayoutStatusTag status={row.payoutStatus} kind="agent" />
          </td>
          <td>
            {row.payoutId != null && canOpenPayout ? (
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
            )}
          </td>
          <td className="quote-right whitespace-nowrap">
            {row.payoutStatus === 'PAID' ? cny(row.paidAmount) : '—'}
          </td>
          <td>
            <Tag color="blue">{f('commissionConfirmed')}</Tag>
          </td>
          <td>
            <Button
              type="link"
              size="small"
              onClick={() => onView(row.completionId)}
            >
              {f('commissionViewDetail')}
            </Button>
          </td>
        </tr>
      ))}
    </GridTable>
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
