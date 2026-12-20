import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, Button, Modal, Table, type TableColumnsType, Tabs } from 'antd';
import { useState } from 'react';
import { listTemplates } from '@/services/sales/quotationTemplate';
import { useStyles } from './style';
import {
  pageSize,
  QueryStatus,
  Search,
  scopes,
  TemplateStatus,
  templatePermission,
  useSearch,
  useText,
} from './ui';

export default function TemplateChooser({
  busy,
  onCancel,
  onApply,
}: {
  busy: boolean;
  onCancel: () => void;
  onApply: (scope: Sales.Scope, id: Sales.Id) => void;
}) {
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const available = scopes.filter((scope) =>
    hasPermission(templatePermission(scope, 'query')),
  );
  const [scope, setScope] = useState<Sales.Scope>(available[0] ?? 'public');
  const search = useSearch();
  const { page, setPage } = search;
  const params = {
    pageNum: page,
    pageSize,
    keyword: search.keyword || undefined,
  };
  const query = useQuery({
    queryKey: ['quotation-templates', scope, params],
    queryFn: () => listTemplates(scope, params),
    enabled: available.includes(scope),
    retry: false,
  });
  const columns: TableColumnsType<Sales.TemplateSummary> = [
    {
      title: t('templateName'),
      key: 'name',
      render: (_, item) => (
        <>
          <strong>{item.name}</strong>
          <div className={styles.muted}>{item.title}</div>
        </>
      ),
    },
    {
      title: t('templateStatus'),
      key: 'status',
      render: (_, item) => <TemplateStatus {...item} />,
    },
    {
      title: t('actions'),
      key: 'actions',
      align: 'right',
      render: (_, item) => (
        <Button
          type="link"
          disabled={!item.usable || busy}
          onClick={() => onApply(scope, String(item.id))}
        >
          {t('apply')}
        </Button>
      ),
    },
  ];
  return (
    <Modal
      open
      title={t('apply')}
      width={850}
      footer={
        <Button disabled={busy} onClick={onCancel}>
          {t('cancel')}
        </Button>
      }
      onCancel={busy ? undefined : onCancel}
    >
      <Tabs
        activeKey={scope}
        className={styles.tabs}
        items={available.map((key) => ({ key, label: t(key) }))}
        onChange={(key) => {
          setScope(key as Sales.Scope);
          search.reset();
        }}
      />
      <div className={styles.filters}>
        <Search
          label={t('findTemplate')}
          value={search.value}
          onChange={search.setValue}
        />
      </div>
      {query.data?.records.length ? (
        <Table<Sales.TemplateSummary>
          rowKey="id"
          columns={columns}
          dataSource={query.data.records}
          pagination={{
            current: page,
            pageSize,
            total: query.data.total,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      ) : available.length ? (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
          empty={t('noTemplates')}
        />
      ) : (
        <Alert type="info" title={t('noTemplateQuery')} />
      )}
    </Modal>
  );
}
