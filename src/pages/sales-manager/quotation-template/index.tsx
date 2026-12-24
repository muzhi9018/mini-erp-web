import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, Navigate, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Input } from 'antd';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import WorkspaceTabs from '@/components/WorkspaceTabs';
import { useI18n } from '@/hooks/useI18n';
import quotationZh from '@/locales/zh-CN/quotation';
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
  scopes,
  TemplateEmpty,
  TemplateStatus,
  templateDetailPath,
  templatePermission,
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
  const t = useI18n();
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
      <WorkspacePage title={t('quotation.templates', '报价模板')}>
        <Alert
          type="warning"
          showIcon
          title={t(
            'quotation.noTemplateScope',
            '当前账号没有可访问的模板页签。',
          )}
        />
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
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const canQuery = hasPermission(templatePermission(scope, 'query'));
  const canCreate = hasPermission(templatePermission(scope, 'create'));
  const canUpdate = hasPermission(templatePermission(scope, 'update'));
  const canApply = hasPermission(quotePermission('create'));
  const initialSnapshot = useRef(getTemplateListSnapshot(scope)).current;
  const [keywordInput, setKeywordInput] = useState(
    () => initialSnapshot?.value ?? '',
  );
  const [appliedKeyword, setAppliedKeyword] = useState(
    () => initialSnapshot?.keyword ?? '',
  );
  const [page, setPage] = useState(() => initialSnapshot?.page ?? 1);
  const [pageSize, setPageSize] = useState(
    () => initialSnapshot?.pageSize ?? 10,
  );
  const tabHostRef = useRef<HTMLDivElement>(null);
  const skipSnapshotWrite = useRef(true);
  const restoredScroll = useRef(false);
  const params = {
    pageNum: page,
    pageSize,
    keyword: appliedKeyword || undefined,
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
      value: keywordInput,
      keyword: appliedKeyword,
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
  }, [keywordInput, appliedKeyword, page, pageSize]);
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
      title: t('quotation.templateName', '模板名称'),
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
      title: t('quotation.title', '报价标题'),
      dataIndex: 'title',
      key: 'title',
    },
    {
      title: t('quotation.lines', '商品明细'),
      key: 'lines',
      render: (_, _row, index) => {
        const result = lineCounts[index];
        const count = result?.data;
        return (
          <span
            className={styles.money}
            title={
              result?.isError
                ? t('quotation.lineCountUnavailable', '明细数量暂不可用')
                : undefined
            }
          >
            {count === undefined
              ? '—'
              : t('quotation.lineCount', '{count} 行', { count })}
          </span>
        );
      },
    },
    {
      title: t('quotation.templateStatus', '当前可用性'),
      key: 'status',
      render: (_, row) => <TemplateStatus {...row} />,
    },
    {
      title: t('quotation.templateUpdated', '更新时间'),
      dataIndex: 'gmtModified',
      key: 'gmtModified',
      render: (_, row) => (
        <span className={styles.money}>{dateText(row.gmtModified)}</span>
      ),
    },
    {
      title: t('quotation.actions', '操作'),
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
              {t('quotation.view', '详情')}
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
                {row.usable
                  ? t('quotation.edit', '修改')
                  : t('quotation.templateRepairAction', '修复')}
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
                {t('quotation.templateApplyAction', '套用')}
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
      title={t('quotation.templates', '报价模板')}
      subtitle={
        scope === 'personal'
          ? t(
              'quotation.personalTemplatesHint',
              '维护自己常用的报价标题、商品组合和折扣。',
            )
          : t(
              'quotation.publicTemplatesHint',
              '查看或维护 ERP 登录用户可套用的报价模板。',
            )
      }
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
            {t('quotation.newTemplate', '新建模板')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.templateList}`}>
        <div ref={tabHostRef} onKeyDownCapture={handleTabKeyDown}>
          <WorkspaceTabs
            inset
            activeKey={scope}
            items={available.map((value) => ({
              key: value,
              label: t(
                `quotation.${value}`,
                (quotationZh as Record<string, string>)[value],
              ),
              children:
                value === scope &&
                (canQuery ? (
                  <>
                    <form
                      className={styles.queryFilters}
                      onSubmit={(event) => {
                        event.preventDefault();
                        setAppliedKeyword(keywordInput.trim());
                        setPage(1);
                      }}
                    >
                      <div className="erp-query-field">
                        <span>
                          {t('list.templateKeyword', '模板名称 / 报价标题')}
                        </span>
                        <Input
                          prefix={<SearchOutlined aria-hidden="true" />}
                          aria-label={t(
                            'quotation.findTemplate',
                            '搜索模板名称或报价标题',
                          )}
                          placeholder={t(
                            'quotation.findTemplate',
                            '搜索模板名称或报价标题',
                          )}
                          allowClear
                          value={keywordInput}
                          onChange={(event) =>
                            setKeywordInput(event.target.value)
                          }
                        />
                      </div>
                      <div className="erp-query-actions">
                        <Button type="primary" htmlType="submit">
                          {t('list.query', '查询')}
                        </Button>
                        <Button
                          htmlType="button"
                          onClick={() => {
                            setKeywordInput('');
                            setAppliedKeyword('');
                            setPage(1);
                          }}
                        >
                          {t('quotation.reset', '重置')}
                        </Button>
                      </div>
                    </form>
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
                            title={t(
                              'quotation.noTemplates',
                              '没有符合条件的模板',
                            )}
                            hint={t(
                              'quotation.templateSearchHint',
                              '试试其他模板名称或报价标题。',
                            )}
                          />
                        ) : (
                          <QueryStatus pending />
                        ),
                      }}
                      scroll={{ x: 830 }}
                    />
                  </>
                ) : (
                  <Alert
                    type="info"
                    showIcon
                    title={t(
                      'quotation.noTemplateQuery',
                      '当前账号没有此范围的模板查询权限。',
                    )}
                  />
                )),
            }))}
            onChange={(value) => switchScope(value as Sales.Scope)}
          />
        </div>
      </section>
    </WorkspacePage>
  );
}
