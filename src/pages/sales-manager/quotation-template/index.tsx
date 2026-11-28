import { PlusOutlined } from '@ant-design/icons';
import { useQueries, useQuery } from '@tanstack/react-query';
import { history, Link, Navigate, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Pagination, Select, Tabs } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { getTemplate, listTemplates } from '@/services/sales/quotationTemplate';
import { useStyles } from '../shared/style';
import {
  dateText,
  GridTable,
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
  const [page, setPage] = useState(1);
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
  const deleteAction = useTemplateDelete(scope, () => {
    if (page > 1 && records.length === 1) setPage(page - 1);
  });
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
                      onChange={(value) => {
                        search.setValue(value);
                        setPage(1);
                      }}
                    />
                  </div>
                  {records.length ? (
                    <GridTable
                      minimum={830}
                      headers={[
                        t('templateName'),
                        t('title'),
                        t('lines'),
                        t('templateStatus'),
                        t('templateUpdated'),
                        t('actions'),
                      ]}
                      alignRight={[5]}
                    >
                      {records.map((row, index) => {
                        const id = String(row.id);
                        const count = lineCounts[index]?.data;
                        const detail = templateDetailPath(scope, id);
                        return (
                          <tr key={id}>
                            <td className={styles.listTitle}>
                              <Link to={detail}>{row.name}</Link>
                            </td>
                            <td>{row.title}</td>
                            <td className={styles.money}>
                              {count === undefined
                                ? '—'
                                : t('lineCount', { count })}
                            </td>
                            <td>
                              <TemplateStatus {...row} />
                            </td>
                            <td className={styles.money}>
                              {dateText(row.gmtModified)}
                            </td>
                            <td>
                              <div className={styles.templateActions}>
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
                                    onClick={() =>
                                      history.push(editPath(scope, id))
                                    }
                                  >
                                    {t(
                                      row.usable
                                        ? 'edit'
                                        : 'templateRepairAction',
                                    )}
                                  </Button>
                                )}
                                {canApply && (
                                  <Button
                                    type="link"
                                    size="small"
                                    disabled={!row.usable}
                                    onClick={() =>
                                      history.push(applyPath(scope, id))
                                    }
                                  >
                                    {t('templateApplyAction')}
                                  </Button>
                                )}
                                {deleteAction(row, true)}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </GridTable>
                  ) : query.data ? (
                    <TemplateEmpty
                      title={t('noTemplates')}
                      hint={t('templateSearchHint')}
                    />
                  ) : (
                    <QueryStatus
                      pending={query.isPending}
                      error={query.error}
                      retry={() => query.refetch()}
                    />
                  )}
                  {query.data && (
                    <footer className={styles.templatePager}>
                      <span className={styles.muted}>
                        {t('templateRecordCount', { count: total })}
                      </span>
                      <div className="flex items-center gap-2">
                        <Select
                          aria-label={t('templatePageSize')}
                          size="small"
                          value={pageSize}
                          options={[5, 10, 20].map((value) => ({
                            value,
                            label: t('templatePageSizeOption', {
                              count: value,
                            }),
                          }))}
                          onChange={(value) => {
                            setPageSize(value);
                            setPage(1);
                          }}
                        />
                        <Pagination
                          simple={{ readOnly: true }}
                          current={page}
                          total={Math.max(1, total)}
                          pageSize={pageSize}
                          onChange={setPage}
                          showSizeChanger={false}
                        />
                      </div>
                    </footer>
                  )}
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
