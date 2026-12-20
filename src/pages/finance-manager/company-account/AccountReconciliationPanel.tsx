import type { UseQueryResult } from '@tanstack/react-query';
import { Button, Table, type TableColumnsType } from 'antd';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import { dateText } from '@/utils/date';
import { cny, createFinancePagination, useFinanceText } from '../shared';

export function AccountReconciliationPanel({
  query,
  page,
  onPageChange,
  canOpen,
  onOpen,
  formatRole,
}: {
  query: UseQueryResult<Common.Page<Finance.CompanyAccountReconciliation>>;
  page: number;
  onPageChange: (page: number) => void;
  canOpen: boolean;
  onOpen: () => void;
  formatRole: (code?: string | null) => string;
}) {
  const f = useFinanceText();
  const columns: TableColumnsType<Finance.CompanyAccountReconciliation> = [
    {
      title: f('checkedAt'),
      dataIndex: 'checkedAt',
      key: 'checkedAt',
      render: (_, item) => dateText(item.checkedAt),
    },
    {
      title: f('bankBalance'),
      dataIndex: 'bankBalance',
      key: 'bankBalance',
      align: 'right',
      render: (_, item) => cny(item.bankBalance),
    },
    {
      title: f('periodBookBalance'),
      dataIndex: 'bookBalance',
      key: 'bookBalance',
      align: 'right',
      render: (_, item) => cny(item.bookBalance),
    },
    {
      title: f('differenceAmount'),
      dataIndex: 'differenceAmount',
      key: 'differenceAmount',
      align: 'right',
      render: (_, item) => cny(item.differenceAmount),
    },
    {
      title: f('reconciliationRemark'),
      dataIndex: 'remark',
      key: 'remark',
      render: (_, item) => item.remark ?? '—',
    },
    {
      title: f('operatorRole'),
      dataIndex: 'operatorRoleCode',
      key: 'operatorRoleCode',
      render: (_, item) => formatRole(item.operatorRoleCode),
    },
  ];
  return (
    <Panel
      title={f('reconciliationRecordsTitle')}
      hint={f('reconciliationRecordsHint')}
      action={
        <Button onClick={onOpen} disabled={!canOpen}>
          {f('reconciliationTitle')}
        </Button>
      }
    >
      {query.data?.records.length ? (
        <Table<Finance.CompanyAccountReconciliation>
          rowKey="id"
          columns={columns}
          dataSource={query.data.records}
          pagination={createFinancePagination({
            current: page,
            total: query.data.total,
            t: f,
            onChange: onPageChange,
          })}
          scroll={{ x: 920 }}
        />
      ) : (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
          empty={query.isSuccess ? f('reconciliationEmpty') : undefined}
        />
      )}
    </Panel>
  );
}
