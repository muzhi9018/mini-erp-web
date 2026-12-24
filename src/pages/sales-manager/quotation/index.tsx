import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, Select } from 'antd';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { listQuotations } from '@/services/sales/quotation';
import { useStyles } from '../shared/style';
import {
  dateText,
  money,
  QueryStatus,
  QuoteStatus,
  quoteDetailPath,
  quotePath,
  quotePermission,
  Search,
  TemplateEmpty,
  useSearch,
  useText,
} from '../shared/ui';
import DateRangeFilter from './DateRangeFilter';
import {
  consumeQuotationListSnapshot,
  createQuotationPagination,
  saveQuotationListSnapshot,
  useDeletePageFallback,
  useQuotationActions,
} from './shared';

export default function QuotationList() {
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const canQuery = hasPermission(quotePermission('query'));
  const initialSnapshot = useRef(consumeQuotationListSnapshot());
  const search = useSearch();
  const { page, setPage } = search;
  const [pageSize, setPageSize] = useState(
    () => initialSnapshot.current?.pageSize ?? 10,
  );
  const [state, setState] = useState<'open' | 'generated' | undefined>(
    () => initialSnapshot.current?.state,
  );
  const [from, setFrom] = useState<string | undefined>(
    () => initialSnapshot.current?.from,
  );
  const [to, setTo] = useState<string | undefined>(
    () => initialSnapshot.current?.to,
  );
  useEffect(() => {
    const snap = initialSnapshot.current;
    if (!snap) return;
    if (snap.search) search.setValue(snap.search);
    if (snap.page > 1) setPage(snap.page);
    if (snap.scrollY > 0) {
      window.requestAnimationFrame(() => window.scrollTo(0, snap.scrollY));
    }
    initialSnapshot.current = undefined;
  }, []);
  const rememberListState = () => {
    saveQuotationListSnapshot({
      search: search.value,
      state,
      from,
      to,
      page,
      pageSize,
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    });
  };
  const filtering = Boolean(
    search.keyword || search.value || state || from || to,
  );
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
    enabled: canQuery,
    retry: false,
  });
  const resetFilters = () => {
    search.reset();
    setState(undefined);
    setFrom(undefined);
    setTo(undefined);
  };
  const records = query.data?.records ?? [];
  const deletePageFallback = useDeletePageFallback(
    page,
    records.length,
    setPage,
  );
  const { actions, dialog } = useQuotationActions(false, deletePageFallback);
  const columns: ProColumns<Sales.QuotationSummary>[] = [
    {
      title: t('titleAndNumber'),
      key: 'title',
      render: (_, row) => (
        <div className={styles.listTitle}>
          <Link
            to={quoteDetailPath(String(row.id))}
            onClick={rememberListState}
          >
            {row.title}
          </Link>
          <span className={`${styles.muted} font-mono`}>{row.quoteNumber}</span>
        </div>
      ),
    },
    {
      title: t('customerName'),
      dataIndex: 'customerName',
      key: 'customerName',
      render: (_, row) => row.customerName || '—',
    },
    {
      title: t('date'),
      dataIndex: 'quotedAt',
      key: 'quotedAt',
      render: (_, row) => (
        <span className={styles.money}>{dateText(row.quotedAt)}</span>
      ),
    },
    {
      title: t('state'),
      key: 'state',
      render: (_, row) => <QuoteStatus generated={row.orderGenerated} />,
    },
    {
      title: t('total'),
      key: 'total',
      align: 'right',
      render: (_, row) => (
        <span className="whitespace-nowrap">
          <strong>{money(row.totalAmount, row.currency)}</strong>
          <div className={styles.amountCaption}>{row.currency}</div>
        </span>
      ),
    },
    {
      title: t('actions'),
      key: 'actions',
      align: 'right',
      valueType: 'option',
      render: (_, row) => (
        <div className={styles.rowActions}>
          <Button
            type="link"
            size="small"
            onClick={() => {
              rememberListState();
              history.push(quoteDetailPath(String(row.id)));
            }}
          >
            {t('view')}
          </Button>
          {actions({ ...row, id: String(row.id) })}
        </div>
      ),
    },
  ];
  return (
    <WorkspacePage
      title={t('management')}
      subtitle={t('listHint')}
      actions={
        hasPermission(quotePermission('create')) && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => history.push(`${quotePath}/create`)}
          >
            {t('newQuote')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.listRows}`}>
        {canQuery ? (
          <>
            <div className={styles.quoteFilters}>
              <Search
                label={t('findQuote')}
                value={search.value}
                onChange={search.setValue}
              />
              <Select
                aria-label={t('state')}
                className="min-w-[144px]"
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
              <DateRangeFilter
                from={from}
                to={to}
                t={t}
                onChange={(nextFrom, nextTo) => {
                  setFrom(nextFrom);
                  setTo(nextTo);
                  setPage(1);
                }}
              />
              <Button type="link" onClick={resetFilters}>
                {t('reset')}
              </Button>
            </div>
            <ProTable<Sales.QuotationSummary>
              className={styles.quoteTable}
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
                      total: query.data.total,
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
                  <div className="grid justify-items-center gap-1">
                    <TemplateEmpty
                      title={t(filtering ? 'noQuotes' : 'noQuotesFirst')}
                      hint={t(
                        filtering ? 'quoteSearchHint' : 'noQuotesFirstHint',
                      )}
                    />
                    {filtering && (
                      <Button type="link" onClick={resetFilters}>
                        {t('reset')}
                      </Button>
                    )}
                  </div>
                ) : (
                  <QueryStatus pending />
                ),
              }}
              scroll={{ x: 830 }}
            />
          </>
        ) : (
          <Alert showIcon type="info" title={t('noQuotationQuery')} />
        )}
      </section>
      {dialog}
    </WorkspacePage>
  );
}
