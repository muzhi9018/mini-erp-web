import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  history,
  Link,
  Navigate,
  useAccess,
  useLocation,
  useModel,
  useParams,
} from '@umijs/max';
import { Alert, App, Button, Tabs } from 'antd';
import { useState } from 'react';
import {
  deleteTemplate,
  getTemplate,
  listTemplates,
} from '@/services/sales/quotationTemplate';
import { useStyles } from '../shared/style';
import {
  DiscountText,
  dateText,
  GridTable,
  Paginator,
  Panel,
  ProductLabel,
  pageSize,
  QueryStatus,
  QuotationTheme,
  quotePath,
  quotePermission,
  Search,
  scopes,
  TemplateLineStatus,
  TemplateStatus,
  templatePath,
  templatePermission,
  useSearch,
  useText,
  Workspace,
} from '../shared/ui';
import TemplateEditor from './TemplateEditor';

const scopePath = (scope: Sales.Scope) => `${templatePath}/${scope}`;
const detailPath = (scope: Sales.Scope, id: Sales.Id) =>
  `${scopePath(scope)}?id=${encodeURIComponent(id)}`;
const applyPath = (scope: Sales.Scope, id: Sales.Id) =>
  `${quotePath}?mode=new&scope=${scope}&template=${encodeURIComponent(id)}`;

function useTemplateDelete(scope: Sales.Scope, afterDelete: () => void) {
  const t = useText();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  return (row: Sales.TemplateSummary, compact = false) =>
    row.ownedByCurrentUser &&
    hasPermission(templatePermission(scope, 'delete')) && (
      <Button
        type={compact ? 'link' : 'default'}
        size={compact ? 'small' : 'middle'}
        danger
        icon={!compact && <DeleteOutlined aria-hidden="true" />}
        onClick={() =>
          modal.confirm({
            title: t('deleteTemplate'),
            content: t('deleteHint', { name: row.name }),
            okText: t('delete'),
            okButtonProps: { danger: true },
            width: 520,
            onOk: async () => {
              await deleteTemplate(scope, {
                id: String(row.id),
                expectedVersion: row.version,
              });
              void client.invalidateQueries({
                queryKey: ['quotation-templates', scope],
              });
              message.success(t('templateDeleted'));
              afterDelete();
            },
          })
        }
      >
        {t('delete')}
      </Button>
    );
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
  const canApply = hasPermission(quotePermission('create'));
  const search = useSearch();
  const [page, setPage] = useState(1);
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
  const deleteAction = useTemplateDelete(scope, () => {
    if (page > 1 && query.data?.records.length === 1) setPage(page - 1);
  });
  return (
    <Workspace
      area="templates"
      title={t('templates')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => history.push(`${scopePath(scope)}?mode=new`)}
          >
            {t('newTemplate')}
          </Button>
        )
      }
    >
      <section className={styles.panel}>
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
                  {query.data?.records.length ? (
                    <>
                      <GridTable
                        minimum={680}
                        headers={[
                          t('templateName'),
                          t('templateStatus'),
                          t('templateUpdated'),
                          t('actions'),
                        ]}
                        alignRight={[3]}
                      >
                        {query.data.records.map((row) => (
                          <tr key={String(row.id)}>
                            <td>
                              <Link to={detailPath(scope, String(row.id))}>
                                <strong>{row.name}</strong>
                              </Link>
                              <div className={styles.muted}>{row.title}</div>
                            </td>
                            <td>
                              <TemplateStatus {...row} />
                            </td>
                            <td className={styles.money}>
                              {dateText(row.gmtModified)}
                            </td>
                            <td>
                              <div className="flex justify-end whitespace-nowrap">
                                <Button
                                  type="link"
                                  size="small"
                                  onClick={() =>
                                    history.push(
                                      detailPath(scope, String(row.id)),
                                    )
                                  }
                                >
                                  {t('view')}
                                </Button>
                                {canApply && (
                                  <Button
                                    type="link"
                                    size="small"
                                    disabled={!row.usable}
                                    onClick={() =>
                                      history.push(
                                        applyPath(scope, String(row.id)),
                                      )
                                    }
                                  >
                                    {t('apply')}
                                  </Button>
                                )}
                                {deleteAction(row, true)}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </GridTable>
                      <Paginator
                        page={page}
                        total={query.data.total}
                        onChange={setPage}
                      />
                    </>
                  ) : (
                    <QueryStatus
                      pending={query.isPending}
                      error={query.error}
                      retry={() => query.refetch()}
                      empty={t('noTemplates')}
                    />
                  )}
                </>
              ) : (
                <Alert type="info" showIcon title={t('noTemplateQuery')} />
              )),
          }))}
          onChange={(value) => history.push(scopePath(value as Sales.Scope))}
        />
      </section>
    </Workspace>
  );
}

function TemplateDetail({
  scope,
  data,
}: {
  scope: Sales.Scope;
  data: Sales.TemplateDetail;
}) {
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const back = () => history.push(scopePath(scope));
  const deleteAction = useTemplateDelete(scope, back);
  return (
    <Workspace
      area="templates"
      title={data.name}
      subtitle={`${t(scope)} · ${dateText(data.gmtModified)}`}
      badge={<TemplateStatus {...data} />}
      actions={
        <>
          <Button onClick={back}>{t('backTemplates')}</Button>
          {deleteAction(data)}
          {hasPermission(templatePermission(scope, 'update')) && (
            <Button
              icon={<EditOutlined aria-hidden="true" />}
              onClick={() =>
                history.push(`${detailPath(scope, String(data.id))}&mode=edit`)
              }
            >
              {t(data.usable ? 'editTemplate' : 'repairTemplate')}
            </Button>
          )}
          {hasPermission(quotePermission('create')) && (
            <Button
              type="primary"
              disabled={!data.usable}
              onClick={() => history.push(applyPath(scope, String(data.id)))}
            >
              {t('apply')}
            </Button>
          )}
        </>
      }
    >
      {!data.usable && (
        <Alert type="warning" showIcon title={t('templateIssue')} />
      )}
      <Panel title={t('templateInfo')}>
        <dl className={`${styles.fields} ${styles.customers}`}>
          <div>
            <dt className={styles.muted}>{t('title')}</dt>
            <dd className={styles.prose}>{data.title}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('templateScope')}</dt>
            <dd>{t(scope)}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('orderFold')}</dt>
            <dd>
              <DiscountText discount={data} />
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('orderRemark')}</dt>
            <dd className={styles.prose}>{data.remark || '—'}</dd>
          </div>
        </dl>
      </Panel>
      <section className={styles.panel}>
        <div className={styles.section}>
          <div className="flex items-center gap-3">
            <h2>{t('templateItems')}</h2>
            <span className={styles.muted}>
              {t('lineCount', { count: data.items.length })}
            </span>
          </div>
        </div>
        <GridTable
          minimum={720}
          headers={[
            t('index'),
            t('sku'),
            t('currency'),
            t('lineFold'),
            t('remark'),
            t('templateStatus'),
          ]}
        >
          {data.items.map((item) => (
            <tr key={item.sortOrder}>
              <td className={styles.index}>
                {String(item.sortOrder + 1).padStart(2, '0')}
              </td>
              <td>
                {item.product ? (
                  <ProductLabel
                    name={item.product.productName}
                    code={item.product.code}
                    model={item.product.model}
                    specification={item.product.specificationText}
                  />
                ) : (
                  item.skuId
                )}
              </td>
              <td>{item.referenceSaleCurrency || '—'}</td>
              <td>
                <DiscountText discount={item} />
              </td>
              <td className={styles.prose}>{item.remark || '—'}</td>
              <td>
                <TemplateLineStatus issues={item.issues} />
              </td>
            </tr>
          ))}
        </GridTable>
      </section>
    </Workspace>
  );
}

function TemplateRoute() {
  const t = useText();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const { scope: segment } = useParams();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const id = params.get('id');
  const mode = params.get('mode');
  const canList = (scope: Sales.Scope) =>
    hasPermission(templatePermission(scope, 'query'));
  const available = scopes.filter((scope) =>
    hasPermission(templatePermission(scope)),
  );
  const fallback = available[0] ?? 'personal';
  const isScope = segment === 'personal' || segment === 'public';
  const scope = isScope ? segment : fallback;
  const editing = mode === 'edit';
  const creating = mode === 'new';
  const listing = !id && !creating && !editing;
  const canRead =
    scope === 'public' ? Boolean(initialState?.currentUser) : canList(scope);
  const authorized =
    isScope &&
    (creating
      ? hasPermission(templatePermission(scope, 'create'))
      : canRead &&
        (!editing || hasPermission(templatePermission(scope, 'update'))));
  const query = useQuery({
    queryKey: ['quotation-template', scope, id],
    queryFn: () => getTemplate(scope, String(id)),
    enabled: Boolean(authorized && id && !creating),
    retry: false,
    gcTime: 0,
  });
  if (listing && available.length) {
    if (!available.includes(scope)) {
      return <Navigate replace to={scopePath(fallback)} />;
    }
    return <TemplateList key={scope} scope={scope} available={available} />;
  }
  if (!authorized || (!id && !creating))
    return (
      <Workspace
        area="templates"
        title={t('templates')}
        actions={
          <Button onClick={() => history.push(templatePath)}>
            {t('back')}
          </Button>
        }
      >
        <Alert
          type="warning"
          showIcon
          title={t(listing ? 'noTemplateScope' : 'noTemplateQuery')}
        />
      </Workspace>
    );
  if (creating)
    return <TemplateEditor key={scope} scope={scope} back={scopePath(scope)} />;
  if (!query.data)
    return (
      <Workspace
        area="templates"
        title={t('templateDetail')}
        actions={
          <Button onClick={() => history.push(scopePath(scope))}>
            {t('backTemplates')}
          </Button>
        }
      >
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
        />
      </Workspace>
    );
  return editing ? (
    <TemplateEditor
      key={`${scope}-${id}`}
      scope={scope}
      initial={query.data}
      back={detailPath(scope, String(id))}
    />
  ) : (
    <TemplateDetail scope={scope} data={query.data} />
  );
}

export default function QuotationTemplates() {
  return (
    <QuotationTheme>
      <TemplateRoute />
    </QuotationTheme>
  );
}
