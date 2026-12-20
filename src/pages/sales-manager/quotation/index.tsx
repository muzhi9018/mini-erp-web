import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, DatePicker, Select } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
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
import {
  createQuotationPagination,
  useDeletePageFallback,
  useQuotationActions,
} from './shared';

export default function QuotationList() {
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const canQuery = hasPermission(quotePermission('query'));
  const search = useSearch();
  const { page, setPage } = search;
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
          <Link to={quoteDetailPath(String(row.id))}>{row.title}</Link>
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
      valueType: 'option',
      render: (_, row) => (
        <div className={styles.rowActions}>
          <Button
            type="link"
            size="small"
            onClick={() => history.push(quoteDetailPath(String(row.id)))}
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
            <div className={styles.filters}>
              <Search
                label={t('findQuote')}
                value={search.value}
                onChange={search.setValue}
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
            ) : (
              <ProTable<Sales.QuotationSummary>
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
                    <TemplateEmpty
                      title={t('noQuotes')}
                      hint={t('quoteSearchHint')}
                    />
                  ) : (
                    <QueryStatus pending />
                  ),
                }}
                scroll={{ x: 830 }}
              />
            )}
          </>
        ) : (
          <Alert showIcon type="info" title={t('noQuotationQuery')} />
        )}
      </section>
      {dialog}
    </WorkspacePage>
  );
}
