import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, DatePicker, Input, Select } from 'antd';
import dayjs from 'dayjs';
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
  TemplateEmpty,
} from '../shared/ui';
import {
  consumeQuotationListSnapshot,
  createQuotationPagination,
  saveQuotationListSnapshot,
  useDeletePageFallback,
  useQuotationActions,
} from './shared';

type AppliedFilters = {
  quoteNumber: string;
  title: string;
  customerName: string;
  state?: 'open' | 'generated';
  from?: string;
  to?: string;
};

const emptyAppliedFilters: AppliedFilters = {
  quoteNumber: '',
  title: '',
  customerName: '',
};

export default function QuotationList() {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const canQuery = hasPermission(quotePermission('query'));
  const initialSnapshot = useRef(consumeQuotationListSnapshot());
  const [quoteNumber, setQuoteNumber] = useState(
    () => initialSnapshot.current?.quoteNumber ?? '',
  );
  const [title, setTitle] = useState(
    () => initialSnapshot.current?.title ?? '',
  );
  const [customerName, setCustomerName] = useState(
    () => initialSnapshot.current?.customerName ?? '',
  );
  const [page, setPage] = useState(() => initialSnapshot.current?.page ?? 1);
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
  const [applied, setApplied] = useState<AppliedFilters>(() => ({
    quoteNumber: initialSnapshot.current?.quoteNumber?.trim() ?? '',
    title: initialSnapshot.current?.title?.trim() ?? '',
    customerName: initialSnapshot.current?.customerName?.trim() ?? '',
    state: initialSnapshot.current?.state,
    from: initialSnapshot.current?.from,
    to: initialSnapshot.current?.to,
  }));
  useEffect(() => {
    const snap = initialSnapshot.current;
    if (!snap) return;
    if (snap.scrollY > 0) {
      window.requestAnimationFrame(() => window.scrollTo(0, snap.scrollY));
    }
    initialSnapshot.current = undefined;
  }, []);
  const applyFilters = () => {
    setApplied({
      quoteNumber: quoteNumber.trim(),
      title: title.trim(),
      customerName: customerName.trim(),
      state,
      from,
      to,
    });
    setPage(1);
  };
  const rememberListState = () => {
    saveQuotationListSnapshot({
      quoteNumber: applied.quoteNumber,
      title: applied.title,
      customerName: applied.customerName,
      state: applied.state,
      from: applied.from,
      to: applied.to,
      page,
      pageSize,
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    });
  };
  const filtering = Boolean(
    applied.quoteNumber ||
      applied.title ||
      applied.customerName ||
      applied.state ||
      applied.from ||
      applied.to,
  );
  const params: Sales.QuotationQuery = {
    pageNum: page,
    pageSize,
    quoteNumber: applied.quoteNumber || undefined,
    title: applied.title || undefined,
    customerName: applied.customerName || undefined,
    quotedFrom: applied.from,
    quotedTo: applied.to,
    orderGenerated: applied.state ? applied.state === 'generated' : undefined,
  };
  const query = useQuery({
    queryKey: ['quotations', params],
    queryFn: () => listQuotations(params),
    enabled: canQuery,
    retry: false,
  });
  const resetFilters = () => {
    setQuoteNumber('');
    setTitle('');
    setCustomerName('');
    setState(undefined);
    setFrom(undefined);
    setTo(undefined);
    setApplied(emptyAppliedFilters);
    setPage(1);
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
      title: t('quotation.quoteNumber', '单号'),
      dataIndex: 'quoteNumber',
      key: 'quoteNumber',
      render: (_, row) => (
        <span className="font-mono whitespace-nowrap">{row.quoteNumber}</span>
      ),
    },
    {
      title: t('quotation.title', '报价标题'),
      dataIndex: 'title',
      key: 'title',
      render: (_, row) => (
        <div className={styles.listTitle}>
          <Link
            to={quoteDetailPath(String(row.id))}
            onClick={rememberListState}
          >
            {row.title}
          </Link>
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
        <strong className={`${styles.money} whitespace-nowrap`}>
          {money(row.totalAmount, row.currency)}
        </strong>
      ),
    },
    {
      title: t('quotation.actions', '操作'),
      key: 'actions',
      align: 'left',
      valueType: 'option',
      render: (_, row) => (
        <div className={styles.listRowActions}>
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
            <form
              className={styles.queryFilters}
              onSubmit={(event) => {
                event.preventDefault();
                applyFilters();
              }}
            >
              <div className="erp-query-field">
                <span>{t('quotation.quoteNumber', '单号')}</span>
                <Input
                  aria-label={t('quotation.findQuoteNumber', '搜索单号')}
                  maxLength={16}
                  prefix={<SearchOutlined aria-hidden="true" />}
                  placeholder={t('quotation.findQuoteNumber', '搜索单号')}
                  allowClear
                  value={quoteNumber}
                  onChange={(event) => setQuoteNumber(event.target.value)}
                />
              </div>
              <div className="erp-query-field">
                <span>{t('quotation.title', '报价标题')}</span>
                <Input
                  aria-label={t('quotation.findQuoteTitle', '搜索报价标题')}
                  maxLength={256}
                  prefix={<SearchOutlined aria-hidden="true" />}
                  placeholder={t('quotation.findQuoteTitle', '搜索报价标题')}
                  allowClear
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="erp-query-field">
                <span>{t('quotation.customerName', '客户名称')}</span>
                <Input
                  aria-label={t('quotation.findCustomerName', '搜索客户名称')}
                  maxLength={256}
                  prefix={<SearchOutlined aria-hidden="true" />}
                  placeholder={t('quotation.findCustomerName', '搜索客户名称')}
                  allowClear
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                />
              </div>
              <div className="erp-query-field">
                <span>{t('quotation.state', '转单状态')}</span>
                <Select
                  aria-label={t('quotation.state', '转单状态')}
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
                  onChange={(value) => setState(value)}
                />
              </div>
              <div className="erp-query-field erp-query-range">
                <span>{t('quotation.quoteDates', '报价日期')}</span>
                <DatePicker.RangePicker
                  aria-label={t('quotation.quoteDates', '报价日期')}
                  format="YYYY-MM-DD"
                  allowEmpty={[true, true]}
                  placeholder={[
                    t('quotation.dateStart', '报价开始日期'),
                    t('quotation.dateEnd', '报价结束日期'),
                  ]}
                  value={[from ? dayjs(from) : null, to ? dayjs(to) : null]}
                  onChange={(range) => {
                    setFrom(
                      range?.[0] ? range[0].format('YYYY-MM-DD') : undefined,
                    );
                    setTo(
                      range?.[1] ? range[1].format('YYYY-MM-DD') : undefined,
                    );
                  }}
                />
              </div>
              <div className="erp-query-actions">
                <Button type="primary" htmlType="submit">
                  {t('list.query', '查询')}
                </Button>
                <Button htmlType="button" onClick={resetFilters}>
                  {t('quotation.reset', '重置')}
                </Button>
              </div>
            </form>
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
              scroll={{ x: 960 }}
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
