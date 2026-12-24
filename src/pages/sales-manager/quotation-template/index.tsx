import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, Navigate, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Tabs } from 'antd';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { listTemplates } from '@/services/sales/quotationTemplate';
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
import {
  applyPath,
  consumeTemplateTabFocus,
  editPath,
  getTemplateListSnapshot,
  requestTemplateTabFocus,
  saveTemplateListSnapshot,
  scopePath,
  useTemplateDelete,
  useTemplateLineCounts,
} from './shared';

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
  const initialSnapshot = useRef(getTemplateListSnapshot(scope)).current;
  const search = useSearch(
    initialSnapshot
      ? {
          value: initialSnapshot.value,
          keyword: initialSnapshot.keyword,
          page: initialSnapshot.page,
        }
      : undefined,
  );
  const { page, setPage } = search;
  const [pageSize, setPageSize] = useState(
    () => initialSnapshot?.pageSize ?? 10,
  );
  const tabHostRef = useRef<HTMLDivElement>(null);
  const skipSnapshotWrite = useRef(true);
  const restoredScroll = useRef(false);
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
  const lineCounts = useTemplateLineCounts(scope, records);
  const rememberListState = () => {
    saveTemplateListSnapshot(scope, {
      value: search.value,
      keyword: search.keyword,
      page,
      pageSize,
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    });
  };
  useEffect(() => {
    if (skipSnapshotWrite.current) {
      skipSnapshotWrite.current = false;
      return;
    }
    rememberListState();
  }, [search.value, search.keyword, page, pageSize]);
  useEffect(() => {
    if (!query.data || restoredScroll.current) return;
    restoredScroll.current = true;
    const scrollY = initialSnapshot?.scrollY ?? 0;
    if (scrollY > 0) {
      window.requestAnimationFrame(() => window.scrollTo(0, scrollY));
    }
  }, [query.data, initialSnapshot]);
  useEffect(() => {
    if (!query.data || records.length || page <= 1 || total <= 0) return;
    setPage(Math.max(1, Math.ceil(total / pageSize)));
  }, [query.data, records.length, page, total, pageSize, setPage]);
  useEffect(() => {
    if (!consumeTemplateTabFocus()) return;
    window.requestAnimationFrame(() => {
      tabHostRef.current
        ?.querySelector<HTMLElement>('.ant-tabs-tab-active .ant-tabs-tab-btn')
        ?.focus({ preventScroll: true });
    });
  }, []);
  const switchScope = (next: Sales.Scope) => {
    if (next === scope || !available.includes(next)) return;
    rememberListState();
    requestTemplateTabFocus();
    history.push(scopePath(next));
  };
  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tab = (event.target as HTMLElement).closest('[role="tab"]');
    if (!tab || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    let next: Sales.Scope;
    if (event.key === 'Home') next = available[0];
    else if (event.key === 'End') next = available[available.length - 1];
    else {
      const index = available.indexOf(scope);
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      next = available[(index + delta + available.length) % available.length];
    }
    switchScope(next);
  };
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
            <Link to={detail} onClick={rememberListState}>
              {row.name}
            </Link>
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
        const result = lineCounts[index];
        const count = result?.data;
        return (
          <span
            className={styles.money}
            title={result?.isError ? t('lineCountUnavailable') : undefined}
          >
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
              onClick={() => {
                rememberListState();
                history.push(detail);
              }}
            >
              {t('view')}
            </Button>
            {canUpdate && (
              <Button
                type="link"
                size="small"
                onClick={() => {
                  rememberListState();
                  history.push(editPath(scope, id));
                }}
              >
                {t(row.usable ? 'edit' : 'templateRepairAction')}
              </Button>
            )}
            {canApply && (
              <Button
                type="link"
                size="small"
                disabled={!row.usable}
                onClick={() => {
                  rememberListState();
                  history.push(applyPath(scope, id, 'list'));
                }}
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
            onClick={() => {
              rememberListState();
              history.push(`${scopePath(scope)}/create`);
            }}
          >
            {t('newTemplate')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.templateList}`}>
        <div ref={tabHostRef} onKeyDownCapture={handleTabKeyDown}>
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
                      className={`${styles.quoteTable} ${styles.quoteProTable}`}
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
            onChange={(value) => switchScope(value as Sales.Scope)}
          />
        </div>
      </section>
    </WorkspacePage>
  );
}
