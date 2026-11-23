import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, Link, useAccess, useLocation } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Modal,
  Pagination,
  Select,
} from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import {
  copyQuotation,
  deleteQuotation,
  getQuotation,
  listQuotations,
} from '@/services/sales/quotation';
import { applyTemplate } from '@/services/sales/quotationTemplate';
import {
  type Draft,
  fromDetail,
  noDiscount,
  replaceWithTemplate,
} from '../shared/model';
import { useStyles } from '../shared/style';
import {
  customerFields,
  DiscountText,
  dateText,
  GridTable,
  money,
  Panel,
  ProductLabel,
  QueryStatus,
  QuotationLineAmount,
  QuotationLinePrice,
  QuotationLineTable,
  QuotationTheme,
  QuoteStatus,
  quotePath,
  quotePermission,
  Search,
  TemplateEmpty,
  Totals,
  taipei,
  templatePermission,
  useSearch,
  useText,
  Workspace,
} from '../shared/ui';
import QuotationEditor from './QuotationEditor';
import QuotationPaper from './QuotationPaper';

const quoteDetailPath = (id: Sales.Id) =>
  `${quotePath}?id=${encodeURIComponent(id)}`;

type ActionRecord = {
  id: Sales.Id;
  version: Sales.Version;
  quoteNumber?: string | null;
  title: string;
  orderGenerated: boolean;
};

function useQuotationActions(fromDetailPage: boolean) {
  const t = useText();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [copy, setCopy] = useState<ActionRecord>();
  const [clearCustomer, setClearCustomer] = useState(false);
  const actions = (row: ActionRecord) => (
    <>
      {!row.orderGenerated && hasPermission(quotePermission('update')) && (
        <Button
          type={fromDetailPage ? 'default' : 'link'}
          size={fromDetailPage ? 'middle' : 'small'}
          icon={fromDetailPage && <EditOutlined aria-hidden="true" />}
          onClick={() =>
            history.push(
              `${quoteDetailPath(row.id)}&mode=edit${fromDetailPage ? '&from=detail' : ''}`,
            )
          }
        >
          {t('edit')}
        </Button>
      )}
      {hasPermission(quotePermission('create')) &&
        hasPermission(quotePermission('query')) && (
          <Button
            type={fromDetailPage ? 'default' : 'link'}
            size={fromDetailPage ? 'middle' : 'small'}
            icon={fromDetailPage && <CopyOutlined aria-hidden="true" />}
            onClick={() => {
              setClearCustomer(false);
              setCopy(row);
            }}
          >
            {t('copy')}
          </Button>
        )}
      {!row.orderGenerated && hasPermission(quotePermission('delete')) && (
        <Button
          type={fromDetailPage ? 'default' : 'link'}
          size={fromDetailPage ? 'middle' : 'small'}
          danger
          icon={fromDetailPage && <DeleteOutlined aria-hidden="true" />}
          onClick={() =>
            modal.confirm({
              title: t('deleteQuote'),
              content: t('deleteHint', { name: row.title }),
              okText: t('delete'),
              okButtonProps: { danger: true },
              onOk: async () => {
                await deleteQuotation({
                  id: String(row.id),
                  expectedVersion: row.version,
                });
                await client.invalidateQueries({ queryKey: ['quotations'] });
                message.success(t('quoteDeleted'));
                if (fromDetailPage) history.replace(quotePath);
              },
            })
          }
        >
          {t('delete')}
        </Button>
      )}
    </>
  );
  const dialog = copy && (
    <Modal
      open
      title={t('copy')}
      width={520}
      okText={t('copyDraft')}
      onCancel={() => setCopy(undefined)}
      onOk={() => {
        setCopy(undefined);
        history.push(
          `${quoteDetailPath(copy.id)}&mode=copy&clearCustomer=${clearCustomer}${fromDetailPage ? '&from=detail' : ''}`,
        );
      }}
    >
      <div className="grid gap-3">
        <div>
          {t('source')} · {copy.quoteNumber} · {copy.title}
        </div>
        {([false, true] as const).map((clear) => (
          <label
            key={String(clear)}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-solid border-current/15 p-3"
          >
            <input
              type="radio"
              name="copy-customer"
              className="mt-1"
              checked={clearCustomer === clear}
              onChange={() => setClearCustomer(clear)}
            />
            <span>
              <strong>{t(clear ? 'clearCustomer' : 'keepCustomer')}</strong>
              <br />
              {t(clear ? 'clearCustomerHint' : 'keepCustomerHint')}
            </span>
          </label>
        ))}
      </div>
    </Modal>
  );
  return { actions, dialog };
}

function QuotationList() {
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const canQuery = hasPermission(quotePermission('query'));
  const search = useSearch();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [state, setState] = useState<'open' | 'generated'>();
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState<string>();
  const validDates = !from || !to || from <= to;
  const params: Sales.QuotationQuery = {
    pageNum: page,
    pageSize,
    keyword: search.keyword || undefined,
    quotedFrom: from,
    quotedTo: to,
    orderGenerated: state ? state === 'generated' : undefined,
  };
  const query = useQuery({
    queryKey: ['quotations', params],
    queryFn: () => listQuotations(params),
    enabled: canQuery && validDates,
    retry: false,
  });
  const { actions, dialog } = useQuotationActions(false);
  return (
    <Workspace
      area="list"
      title={t('management')}
      subtitle={t('listHint')}
      actions={
        hasPermission(quotePermission('create')) && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => history.push(`${quotePath}?mode=new`)}
          >
            {t('newQuote')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.quoteList}`}>
        {canQuery ? (
          <>
            <div className={styles.filters}>
              <Search
                label={t('findQuote')}
                value={search.value}
                onChange={(value) => {
                  search.setValue(value);
                  setPage(1);
                }}
              />
              <Select
                aria-label={t('state')}
                className="w-[118px]"
                value={state}
                allowClear
                placeholder={t('allStates')}
                options={(['open', 'generated'] as const).map((value) => ({
                  value,
                  label: t(value),
                }))}
                onChange={(value) => {
                  setState(value);
                  setPage(1);
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className={styles.muted}>{t('quoteDates')}</span>
                <DatePicker
                  aria-label={t('dateStart')}
                  className="w-[148px]"
                  value={from ? dayjs(from) : null}
                  onChange={(value) => {
                    setFrom(value?.format('YYYY-MM-DD'));
                    setPage(1);
                  }}
                />
                <span className={styles.muted}>{t('to')}</span>
                <DatePicker
                  aria-label={t('dateEnd')}
                  className="w-[148px]"
                  value={to ? dayjs(to) : null}
                  onChange={(value) => {
                    setTo(value?.format('YYYY-MM-DD'));
                    setPage(1);
                  }}
                />
              </div>
              <Button
                type="link"
                onClick={() => {
                  search.reset();
                  setPage(1);
                  setState(undefined);
                  setFrom(undefined);
                  setTo(undefined);
                }}
              >
                {t('reset')}
              </Button>
            </div>
            {!validDates ? (
              <Alert showIcon type="error" title={t('dateInvalid')} />
            ) : query.data?.records.length ? (
              <GridTable
                minimum={830}
                alignRight={[4, 5]}
                headers={[
                  t('titleAndNumber'),
                  t('customerName'),
                  t('date'),
                  t('state'),
                  t('total'),
                  t('actions'),
                ]}
              >
                {query.data.records.map((row) => (
                  <tr key={String(row.id)}>
                    <td className={styles.listTitle}>
                      <Link to={quoteDetailPath(String(row.id))}>
                        {row.title}
                      </Link>
                      <span className={`${styles.muted} font-mono`}>
                        {row.quoteNumber}
                      </span>
                    </td>
                    <td>{row.customerName || '—'}</td>
                    <td className={styles.money}>{dateText(row.quotedAt)}</td>
                    <td>
                      <QuoteStatus generated={row.orderGenerated} />
                    </td>
                    <td className="quote-right whitespace-nowrap">
                      <strong>{money(row.totalAmount, row.currency)}</strong>
                      <div className={styles.amountCaption}>{row.currency}</div>
                    </td>
                    <td>
                      <div className={styles.templateActions}>
                        <Button
                          type="link"
                          size="small"
                          onClick={() =>
                            history.push(quoteDetailPath(String(row.id)))
                          }
                        >
                          {t('view')}
                        </Button>
                        {actions({ ...row, id: String(row.id) })}
                      </div>
                    </td>
                  </tr>
                ))}
              </GridTable>
            ) : query.data ? (
              <TemplateEmpty
                title={t('noQuotes')}
                hint={t('quoteSearchHint')}
              />
            ) : (
              <QueryStatus
                pending={query.isPending}
                error={query.error}
                retry={() => query.refetch()}
              />
            )}
            {validDates && query.data && (
              <footer className={styles.templatePager}>
                <span className={styles.muted}>
                  {t('templateRecordCount', { count: query.data.total })}
                </span>
                <div className="flex items-center gap-2">
                  <Select
                    aria-label={t('templatePageSize')}
                    size="small"
                    value={pageSize}
                    options={[5, 10, 20].map((value) => ({
                      value,
                      label: t('templatePageSizeOption', { count: value }),
                    }))}
                    onChange={(value) => {
                      setPageSize(value);
                      setPage(1);
                    }}
                  />
                  <Pagination
                    simple={{ readOnly: true }}
                    current={page}
                    total={Math.max(1, query.data.total)}
                    pageSize={pageSize}
                    onChange={setPage}
                    showSizeChanger={false}
                  />
                </div>
              </footer>
            )}
          </>
        ) : (
          <Alert showIcon type="info" title={t('noQuotationQuery')} />
        )}
      </section>
      {dialog}
    </Workspace>
  );
}

function QuotationDetails({ detail }: { detail: Sales.Detail }) {
  const t = useText();
  const { styles } = useStyles();
  const [paper, setPaper] = useState(false);
  const { document, orderGenerated } = detail;
  const { actions, dialog } = useQuotationActions(true);
  return (
    <>
      <Workspace
        area="list"
        title={document.title}
        breadcrumb={t('quoteDetail')}
        subtitle={`${document.quoteNumber} · ${dateText(document.quotedAt)}`}
        badge={<QuoteStatus generated={orderGenerated} />}
        actions={
          <>
            <Button onClick={() => history.push(quotePath)}>{t('back')}</Button>
            {actions({
              id: detail.id,
              version: detail.version,
              orderGenerated,
              title: document.title,
              quoteNumber: document.quoteNumber,
            })}
            <Button
              type="primary"
              icon={<EyeOutlined aria-hidden="true" />}
              onClick={() => setPaper(true)}
            >
              {t('viewPaper')}
            </Button>
          </>
        }
      >
        {orderGenerated && <Alert showIcon type="info" title={t('locked')} />}
        <div className={styles.columns}>
          <div className={styles.stack}>
            <Panel title={t('customer')}>
              <dl
                className={`${styles.fields} ${styles.customers} ${styles.detailFacts}`}
                style={{ marginTop: 14 }}
              >
                {(Object.keys(customerFields) as (keyof Sales.Customer)[]).map(
                  (field) => (
                    <div key={field}>
                      <dt className={styles.muted}>{t(field)}</dt>
                      <dd className={styles.prose}>
                        {document.customer?.[field] || '—'}
                      </dd>
                    </div>
                  ),
                )}
              </dl>
            </Panel>
            <section className={styles.panel}>
              <div className={styles.section}>
                <div className="flex items-center gap-3">
                  <h2>{t('lines')}</h2>
                  <span className={styles.muted}>
                    {t('lineCount', { count: document.items.length })} ·{' '}
                    {document.currency}
                  </span>
                </div>
              </div>
              <QuotationLineTable>
                {document.items.map((line, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: The server document is ordered and allows duplicate SKUs.
                  <tr key={`${index}-${line.skuCode}`}>
                    <td className={styles.index}>
                      {String(index + 1).padStart(2, '0')}
                    </td>
                    <td>
                      <ProductLabel
                        name={line.productName}
                        code={line.skuCode}
                        model={line.model}
                        specification={line.specificationText}
                      />
                    </td>
                    <QuotationLinePrice
                      price={line.unitPrice}
                      currency={document.currency}
                    />
                    <td className={styles.money}>
                      {line.quantity} {line.unitName}
                    </td>
                    <td>
                      <DiscountText
                        discount={line.discount}
                        currency={document.currency}
                      />
                      {line.discount?.discountedAmount != null && (
                        <div className={styles.amountCaption}>
                          {document.currency}
                        </div>
                      )}
                    </td>
                    <QuotationLineAmount
                      amount={line.lineAmount}
                      original={line.originalAmount}
                      currency={document.currency}
                    />
                    <td>
                      <div
                        className={styles.detailLineRemark}
                        title={line.remark || undefined}
                      >
                        {line.remark || '—'}
                      </div>
                    </td>
                  </tr>
                ))}
              </QuotationLineTable>
            </section>
            {document.remark && (
              <Panel title={t('quoteRemark')}>
                <div className={`mt-[15px] ${styles.prose}`}>
                  {document.remark}
                </div>
              </Panel>
            )}
          </div>
          <aside className={styles.detailSummary}>
            <Panel title={t('summary')}>
              <div className={styles.detailDiscount}>
                <span className={styles.muted}>{t('orderDiscountMode')}</span>
                <strong>
                  <DiscountText
                    discount={document.discount}
                    currency={document.currency}
                  />
                </strong>
              </div>
              <Totals values={document.totals} currency={document.currency} />
            </Panel>
          </aside>
        </div>
      </Workspace>
      {dialog}
      {paper && (
        <QuotationPaper document={document} onBack={() => setPaper(false)} />
      )}
    </>
  );
}

function QuotationRoute() {
  const t = useText();
  const { hasPermission } = useAccess();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const id = params.get('id');
  const mode = params.get('mode');
  const templateId = params.get('template');
  const templateScope =
    params.get('scope') === 'public' ? 'public' : 'personal';
  const copy = mode === 'copy';
  const editing = mode === 'edit';
  const creating = mode === 'new' || copy;
  const clearCustomer = params.get('clearCustomer') === 'true';
  const canQuery = hasPermission(quotePermission('query'));
  const authorized = creating
    ? hasPermission(quotePermission('create')) && (!copy || canQuery)
    : canQuery && (!editing || hasPermission(quotePermission('update')));
  const query = useQuery<Sales.Detail | Sales.Copy>({
    queryKey: ['quotation', id, copy, clearCustomer],
    queryFn: () =>
      copy
        ? copyQuotation(String(id), clearCustomer)
        : getQuotation(String(id)),
    enabled: Boolean(id && authorized),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const template = useQuery({
    queryKey: ['quotation-apply', templateScope, templateId],
    queryFn: () => applyTemplate(templateScope, String(templateId)),
    enabled: Boolean(
      mode === 'new' &&
        authorized &&
        templateId &&
        (templateScope === 'public' ||
          hasPermission(templatePermission('personal', 'query'))),
    ),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const back =
    params.get('from') === 'detail' && id
      ? quoteDetailPath(id)
      : templateId
        ? `${templatePathForReturn(templateScope, templateId)}`
        : quotePath;
  if (!creating && !editing && !id) return <QuotationList />;
  if (!authorized || (!id && (copy || editing)))
    return (
      <Workspace area="list" title={t('management')}>
        <Alert type="warning" showIcon title={t('operationFailed')} />
        <div>
          <Button onClick={() => history.push(quotePath)}>{t('back')}</Button>
        </div>
      </Workspace>
    );
  if (
    (id && !query.data) ||
    (templateId && template.isFetching && !template.data)
  ) {
    const current = id ? query : template;
    return (
      <Workspace
        area="list"
        title={t(editing ? 'editQuote' : creating ? 'newQuote' : 'quoteDetail')}
        actions={
          <Button onClick={() => history.push(back)}>{t('back')}</Button>
        }
      >
        <QueryStatus
          pending={current.isPending}
          error={current.error}
          retry={() => current.refetch()}
        />
      </Workspace>
    );
  }
  const detail = query.data;
  if (detail && 'id' in detail && (!editing || detail.orderGenerated))
    return <QuotationDetails detail={detail} />;
  let initial: Draft =
    detail && (copy || editing)
      ? fromDetail(detail, editing)
      : {
          title: t('defaultTitle'),
          quotedAt: dayjs().tz(taipei).format(),
          customer: {},
          remark: '',
          discount: noDiscount,
          lines: [],
        };
  if (template.data) initial = replaceWithTemplate(initial, template.data);
  return (
    <QuotationEditor
      key={search}
      initial={initial}
      mode={editing ? 'edit' : copy ? 'copy' : 'new'}
      quoteNumber={editing ? detail?.document.quoteNumber : undefined}
      back={back}
      initialError={template.error}
      canQuery={canQuery}
    />
  );
}

const templatePathForReturn = (scope: Sales.Scope, id: Sales.Id) =>
  `/sales-manager/quotation-template/${scope}?id=${encodeURIComponent(id)}`;

export default function Quotations() {
  return (
    <QuotationTheme>
      <QuotationRoute />
    </QuotationTheme>
  );
}
