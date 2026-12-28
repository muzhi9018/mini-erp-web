import { type ProColumns, ProTable } from '@ant-design/pro-components';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button } from 'antd';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import { useI18n } from '@/hooks/useI18n';
import { dateText } from '@/utils/date';
import { cny, createFinancePagination } from '../shared';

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
  const t = useI18n();
  const columns: ProColumns<Finance.CompanyAccountReconciliation>[] = [
    {
      title: t('finance.checkedAt', '核对时点'),
      dataIndex: 'checkedAt',
      key: 'checkedAt',
      render: (_, item) => dateText(item.checkedAt),
    },
    {
      title: t('finance.bankBalance', '银行余额（CNY）'),
      dataIndex: 'bankBalance',
      key: 'bankBalance',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, item) => cny(item.bankBalance),
    },
    {
      title: t('finance.periodBookBalance', '同期账面余额（CNY）'),
      dataIndex: 'bookBalance',
      key: 'bookBalance',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, item) => cny(item.bookBalance),
    },
    {
      title: t('finance.differenceAmount', '差额（银行 − 账面）（CNY）'),
      dataIndex: 'differenceAmount',
      key: 'differenceAmount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, item) => cny(item.differenceAmount),
    },
    {
      title: t('finance.reconciliationRemark', '差异原因 / 处理说明'),
      dataIndex: 'remark',
      key: 'remark',
      render: (_, item) => item.remark ?? '—',
    },
    {
      title: t('finance.operatorRole', '操作角色'),
      dataIndex: 'operatorRoleCode',
      key: 'operatorRoleCode',
      render: (_, item) => formatRole(item.operatorRoleCode),
    },
  ];
  return (
    <Panel
      title={t('finance.reconciliationRecordsTitle', '余额核对记录')}
      hint={t(
        'finance.reconciliationRecordsHint',
        '核对只追加记录，不修改账面余额。',
      )}
      action={
        <Button onClick={onOpen} disabled={!canOpen}>
          {t('finance.reconciliationTitle', '余额核对')}
        </Button>
      }
    >
      {query.data?.records.length ? (
        <ProTable<Finance.CompanyAccountReconciliation>
          rowKey="id"
          columns={columns}
          dataSource={query.data.records}
          loading={query.isFetching}
          search={false}
          options={false}
          toolBarRender={false}
          cardProps={false}
          dateFormatter="string"
          pagination={createFinancePagination({
            current: page,
            total: query.data.total,
            t,
            onChange: onPageChange,
          })}
          scroll={{ x: 920 }}
        />
      ) : (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
          empty={
            query.isSuccess
              ? t(
                  'finance.reconciliationEmpty',
                  '尚无核对记录，填写银行余额和差异说明，不直接覆盖账面余额。',
                )
              : undefined
          }
        />
      )}
    </Panel>
  );
}
