import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQueries, useQuery } from '@tanstack/react-query';
import { history, Link, Navigate, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Tabs } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { getTemplate, listTemplates } from '@/services/sales/quotationTemplate';
import {
  createQuotationPagination,
  useDeletePageFallback,
} from '../quotation/shared';
import { useStyles } from '../shared/style';
import {
  dateText,
  QueryStatus,
  quotePermission,
  Search,
  scopes,
  TemplateEmpty,
  TemplateStatus,
  templateDetailPath,
  templatePermission,
  useSearch,
  useText,
} from '../shared/ui';
import { applyPath, editPath, scopePath, useTemplateDelete } from './shared';

export default function QuotationTemplates() {
  const t = useText();
  const { hasPermission } = useAccess();
  const { scope: segment } = useParams<{ scope: Sales.Scope }>();
  const available = scopes.filter((scope) =>
    hasPermission(templatePermission(scope)),
  );
  const fallback = available[0] ?? 'personal';
  const scope =
    segment === 'personal' || segment === 'public' ? segment : fallback;
  if (!available.length)
    return (
      <WorkspacePage title={t('templates')}>
        <Alert type="warning" showIcon title={t('noTemplateScope')} />
      </WorkspacePage>
    );
  if (!available.includes(scope))
    return <Navigate replace to={scopePath(fallback)} />;
  return <TemplateList key={scope} scope={scope} available={available} />;
}

function TemplateList({
  scope,
  available,
}: {
  scope: Sales.Scope;
  available: Sales.Scope[];
}) {
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const canQuery = hasPermission(templatePermission(scope, 'query'));
  const canCreate = hasPermission(templatePermission(scope, 'create'));
  const canUpdate = hasPermission(templatePermission(scope, 'update'));
  const canApply = hasPermission(quotePermission('create'));
  const search = useSearch();
  const { page, setPage } = search;
  const [pageSize, setPageSize] = useState(10);
  const params = {
    pageNum: page,
    pageSize,
    keyword: search.keyword || undefined,
  };
  const query = useQuery({
    queryKey: ['quotation-templates', scope, params],
    queryFn: () => listTemplates(scope, params),
    enabled: canQuery,
    retry: false,
  });
  const records = query.data?.records ?? [];
  const total = query.data?.total ?? 0;
  // The list response has no line count. A saved template version has a fixed set of lines.
  const lineCounts = useQueries({
    queries: records.map((row) => ({
      queryKey: ['quotation-template-line-count', scope, row.id, row.version],
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const detail = await getTemplate(scope, String(row.id), {
          signal,
          skipErrorHandler: true,
        });
        return detail.items.length;
      },
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
    })),
  });
  const deletePageFallback = useDeletePageFallback(
    page,
    records.length,
    setPage,
  );
  const deleteAction = useTemplateDelete(scope, deletePageFallback);
  const columns: ProColumns<Sales.TemplateSummary>[] = [
    {
      title: t('templateName'),
      key: 'name',
      render: (_, row) => {
        const detail = templateDetailPath(scope, String(row.id));
        return (
          <div className={styles.listTitle}>
            <Link to={detail}>{row.name}</Link>
          </div>
        );
      },
    },
    {
      title: t('title'),
      dataIndex: 'title',
      key: 'title',
    },
    {
      title: t('lines'),
      key: 'lines',
      render: (_, _row, index) => {
        const count = lineCounts[index]?.data;
        return (
          <span className={styles.money}>
            {count === undefined ? '—' : t('lineCount', { count })}
          </span>
        );
      },
    },
    {
      title: t('templateStatus'),
      key: 'status',
      render: (_, row) => <TemplateStatus {...row} />,
    },
    {
      title: t('templateUpdated'),
      dataIndex: 'gmtModified',
      key: 'gmtModified',
      render: (_, row) => (
        <span className={styles.money}>{dateText(row.gmtModified)}</span>
      ),
    },
    {
      title: t('actions'),
      key: 'actions',
      valueType: 'option',
      render: (_, row) => {
        const id = String(row.id);
        const detail = templateDetailPath(scope, id);
        return (
          <div className={styles.rowActions}>
            <Button
              type="link"
              size="small"
              onClick={() => history.push(detail)}
            >
              {t('view')}
            </Button>
            {canUpdate && (
              <Button
                type="link"
                size="small"
                onClick={() => history.push(editPath(scope, id))}
              >
                {t(row.usable ? 'edit' : 'templateRepairAction')}
              </Button>
            )}
            {canApply && (
              <Button
                type="link"
                size="small"
                disabled={!row.usable}
                onClick={() => history.push(applyPath(scope, id))}
              >
                {t('templateApplyAction')}
              </Button>
            )}
            {deleteAction(row, true)}
          </div>
        );
      },
    },
  ];
  return (
    <WorkspacePage
      title={t('templates')}
      subtitle={t(
        scope === 'personal' ? 'personalTemplatesHint' : 'publicTemplatesHint',
      )}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => history.push(`${scopePath(scope)}/create`)}
          >
            {t('newTemplate')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.templateList}`}>
        <Tabs
          className={styles.tabs}
          activeKey={scope}
          items={available.map((value) => ({
            key: value,
            label: t(value),
            children:
              value === scope &&
              (canQuery ? (
                <>
                  <div className={styles.filters}>
                    <Search
                      label={t('findTemplate')}
                      value={search.value}
                      onChange={search.setValue}
                    />
                  </div>
                  <ProTable<Sales.TemplateSummary>
                    rowKey={(row) => String(row.id)}
                    columns={columns}
                    dataSource={records}
                    loading={query.isFetching}
                    options={false}
                    dateFormatter="string"
                    search={false}
                    pagination={
                      query.data
                        ? createQuotationPagination({
                            current: page,
                            pageSize,
                            total,
                            t,
                            onPageChange: setPage,
                            onPageSizeChange: setPageSize,
                          })
                        : false
                    }
                    locale={{
                      emptyText: query.error ? (
                        <QueryStatus
                          pending={false}
                          error={query.error}
                          retry={() => query.refetch()}
                        />
                      ) : query.data ? (
                        <TemplateEmpty
                          title={t('noTemplates')}
                          hint={t('templateSearchHint')}
                        />
                      ) : (
                        <QueryStatus pending />
                      ),
                    }}
                    scroll={{ x: 830 }}
                  />
                </>
              ) : (
                <Alert type="info" showIcon title={t('noTemplateQuery')} />
              )),
          }))}
          onChange={(value) => history.push(scopePath(value as Sales.Scope))}
        />
      </section>
    </WorkspacePage>
  );
}
