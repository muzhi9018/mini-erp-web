import { PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, DatePicker, Pagination, Select } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { listQuotations } from '@/services/sales/quotation';
import { useStyles } from '../shared/style';
import {
  dateText,
  GridTable,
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
import { useQuotationActions } from './shared';

export default function QuotationList() {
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
    </WorkspacePage>
  );
}
