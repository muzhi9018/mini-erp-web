import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, Select } from 'antd';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import quotationZh from '@/locales/zh-CN/quotation';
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
  const t = useI18n();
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
      title: t('quotation.titleAndNumber', '报价标题 / 单号'),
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
      title: t('quotation.customerName', '客户名称'),
      dataIndex: 'customerName',
      key: 'customerName',
      render: (_, row) => row.customerName || '—',
    },
    {
      title: t('quotation.date', '报价时间'),
      dataIndex: 'quotedAt',
      key: 'quotedAt',
      render: (_, row) => (
        <span className={styles.money}>{dateText(row.quotedAt)}</span>
      ),
    },
    {
      title: t('quotation.state', '转单状态'),
      key: 'state',
      render: (_, row) => <QuoteStatus generated={row.orderGenerated} />,
    },
    {
      title: t('quotation.total', '报价总额'),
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
      title: t('quotation.actions', '操作'),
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
            {t('quotation.view', '详情')}
          </Button>
          {actions({ ...row, id: String(row.id) })}
        </div>
      ),
    },
  ];
  return (
    <WorkspacePage
      title={t('quotation.management', '报价单列表')}
      subtitle={t('quotation.listHint', '仅显示由你创建的报价单。')}
      actions={
        hasPermission(quotePermission('create')) && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => history.push(`${quotePath}/create`)}
          >
            {t('quotation.newQuote', '新建报价单')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.listRows}`}>
        {canQuery ? (
          <>
            <div className={styles.quoteFilters}>
              <Search
                label={t('quotation.findQuote', '搜索单号、标题或客户名称')}
                value={search.value}
                onChange={search.setValue}
              />
              <Select
                aria-label={t('quotation.state', '转单状态')}
                className="min-w-[144px]"
                value={state}
                allowClear
                placeholder={t('quotation.allStates', '全部转单状态')}
                options={(['open', 'generated'] as const).map((value) => ({
                  value,
                  label: t(
                    `quotation.${value}`,
                    (quotationZh as Record<string, string>)[value],
                  ),
                }))}
                onChange={(value) => {
                  setState(value);
                  setPage(1);
                }}
              />
              <DateRangeFilter
                from={from}
                to={to}
                onChange={(nextFrom, nextTo) => {
                  setFrom(nextFrom);
                  setTo(nextTo);
                  setPage(1);
                }}
              />
              <Button type="link" onClick={resetFilters}>
                {t('quotation.reset', '重置')}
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
                      title={
                        filtering
                          ? t('quotation.noQuotes', '没有符合条件的报价单')
                          : t('quotation.noQuotesFirst', '还没有报价单')
                      }
                      hint={
                        filtering
                          ? t(
                              'quotation.quoteSearchHint',
                              '试试其他关键词或报价日期。',
                            )
                          : t(
                              'quotation.noQuotesFirstHint',
                              '创建第一张报价单后可在此查看。',
                            )
                      }
                    />
                    {filtering && (
                      <Button type="link" onClick={resetFilters}>
                        {t('quotation.reset', '重置')}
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
          <Alert
            showIcon
            type="info"
            title={t(
              'quotation.noQuotationQuery',
              '当前账号没有报价查询权限。',
            )}
          />
        )}
      </section>
      {dialog}
    </WorkspacePage>
  );
}
