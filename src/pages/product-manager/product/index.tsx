import {
  PictureOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useQueries, useQuery } from '@tanstack/react-query';
import { history, useAccess, useLocation } from '@umijs/max';
import { Button, Empty, Image, Input, Select, Table, TreeSelect } from 'antd';
import dayjs from 'dayjs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type Key, useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { listProducts } from '@/services/product/product';
import { useStyles } from '../index.style';
import {
  LoadError,
  StatusTag,
  useProductCategories,
  useProductText,
} from '../shared';
import { categoryOptions, flattenCategories, sameId } from '../utils';
import { InlineSkuTable } from './SkuTable';

const expandColumnWidth = 45;
const statuses = [undefined, 'ENABLED', 'DISABLED'] as const;

type CatalogViewSnapshot = {
  keyword: string;
  search: string;
  status?: Product.Status;
  categoryId?: string;
  page: { pageNum: number; pageSize: number };
  expandedRows: readonly Key[];
};

let savedCatalogView: CatalogViewSnapshot | undefined;

export default function ProductCatalog() {
  const t = useProductText();
  const { styles } = useStyles();
  const location = useLocation();
  const { hasPermission } = useAccess();
  const canQuery = hasPermission('product-manager:product:query');
  const categories = useProductCategories();
  const urlCategoryId =
    new URLSearchParams(location.search).get('categoryId') || undefined;
  const restoredRef = useRef<CatalogViewSnapshot | undefined>(
    urlCategoryId ? undefined : savedCatalogView,
  );
  if (savedCatalogView) savedCatalogView = undefined;
  const restored = restoredRef.current;
  const [keyword, setKeyword] = useState(restored?.keyword ?? '');
  const [search, setSearch] = useState(restored?.search ?? '');
  const [status, setStatus] = useState<Product.Status | undefined>(
    restored?.status,
  );
  const [categoryId, setCategoryId] = useState<string | undefined>(
    urlCategoryId ?? restored?.categoryId,
  );
  const [page, setPage] = useState(
    restored?.page ?? {
      pageNum: 1,
      pageSize: 6,
    },
  );
  const [expandedRows, setExpandedRows] = useState<readonly Key[]>(
    restored?.expandedRows ?? [],
  );
  const searchRef = useRef(restored?.search ?? '');
  const commitSearch = (value: string) => {
    const nextSearch = value.trim();
    if (nextSearch === searchRef.current) return;
    searchRef.current = nextSearch;
    setSearch(nextSearch);
    setPage((previous) => ({ ...previous, pageNum: 1 }));
  };
  useEffect(() => {
    const timeout = window.setTimeout(() => commitSearch(keyword), 300);
    return () => window.clearTimeout(timeout);
  }, [keyword]);
  const counts = useQueries({
    queries: statuses.map((status) => {
      const params = { pageNum: 1, pageSize: 1, status };
      return {
        queryKey: ['products', params],
        queryFn: () => listProducts(params),
        staleTime: 60_000,
        enabled: canQuery,
      };
    }),
  });
  const reset = () => {
    searchRef.current = '';
    setKeyword('');
    setSearch('');
    setCategoryId(undefined);
    setStatus(undefined);
    setPage((previous) => ({ ...previous, pageNum: 1 }));
  };
  const params: Product.Query = {
    ...page,
    keyword: search || undefined,
    categoryId,
    status,
  };
  const query = useQuery({
    queryKey: ['products', params],
    queryFn: () => listProducts(params),
    enabled: canQuery,
  });
  const flat = flattenCategories(categories.data ?? []);
  const total = query.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / page.pageSize));
  const from = total ? (page.pageNum - 1) * page.pageSize + 1 : 0;
  const to = Math.min(total, page.pageNum * page.pageSize);
  const open = (id: Product.Id) => {
    savedCatalogView = {
      keyword,
      search,
      status,
      categoryId,
      page,
      expandedRows,
    };
    history.push(`/product-manager/product/${encodeURIComponent(String(id))}`);
  };
  return (
    <WorkspacePage
      className={styles.productWorkspace}
      title={t('title')}
      subtitle={t('subtitle')}
      actions={
        hasPermission('product-manager:product:create') && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => history.push('/product-manager/product/create')}
          >
            {t('create')}
          </Button>
        )
      }
    >
      <div className={styles.panel}>
        <fieldset className={styles.statusBar} aria-label={t('status')}>
          {statuses.map((value, index) => (
            <Button
              className={styles.statusFilter}
              key={value ?? 'all'}
              type="text"
              aria-pressed={value === status}
              onClick={() => {
                setStatus(value);
                setPage((previous) => ({ ...previous, pageNum: 1 }));
              }}
            >
              {t(
                value === 'ENABLED'
                  ? 'enabledFilter'
                  : value === 'DISABLED'
                    ? 'disabledFilter'
                    : 'all',
              )}
              {counts[index].data && (
                <span className="text-[11px] tabular-nums">
                  {counts[index].data.total}
                </span>
              )}
            </Button>
          ))}
        </fieldset>
        <div className={styles.filters}>
          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              className={`w-full ${styles.searchBox}`}
              prefix={<SearchOutlined />}
              value={keyword}
              placeholder={t('search')}
              aria-label={t('search')}
              allowClear
              onChange={(event) => {
                setKeyword(event.target.value);
              }}
              onPressEnter={() => commitSearch(keyword)}
            />
            {hasPermission('product-manager:product-category:query') && (
              <TreeSelect
                className="min-w-[160px] flex-1 sm:flex-none sm:w-[235px]"
                placeholder={t('allCategories')}
                aria-label={t('category')}
                allowClear
                showSearch={{
                  treeNodeFilterProp: 'title',
                }}
                treeDefaultExpandAll
                treeData={categoryOptions(categories.data ?? [])}
                value={categoryId}
                onChange={(value) => {
                  setCategoryId(value);
                  setPage({
                    ...page,
                    pageNum: 1,
                  });
                }}
              />
            )}
            <Button type="link" className={styles.recordAction} onClick={reset}>
              {t('reset')}
            </Button>
          </div>
        </div>
        {query.isError && !query.data ? (
          <LoadError retry={() => void query.refetch()} />
        ) : (
          <Table<Product.Item>
            rowKey={(product) => String(product.id)}
            rowClassName={(product) =>
              expandedRows.includes(String(product.id))
                ? styles.expandedProduct
                : ''
            }
            className={`${styles.table} ${styles.catalogTable}`}
            size="medium"
            loading={query.isFetching}
            dataSource={query.data?.records}
            scroll={{
              x: 720,
            }}
            expandable={{
              columnWidth: expandColumnWidth,
              expandedRowKeys: expandedRows,
              onExpandedRowsChange: setExpandedRows,
              rowExpandable: (product) => product.skuCount > 0,
              expandedRowClassName: styles.expandedSkuRow,
              expandIcon: ({ expanded, expandable, onExpand, record }) =>
                expandable && (
                  <Button
                    type="text"
                    size="small"
                    className={styles.catalogExpand}
                    icon={<ChevronRight size={16} aria-hidden="true" />}
                    aria-expanded={expanded}
                    aria-label={t(expanded ? 'collapseSkus' : 'expandSkus', {
                      name: record.name,
                    })}
                    onClick={(event) => onExpand(record, event)}
                  />
                ),
              expandedRowRender: (product, _index, _indent, expanded) =>
                expanded && (
                  <div className={styles.inlineSkuWrap}>
                    <InlineSkuTable product={product} />
                  </div>
                ),
            }}
            pagination={false}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t('emptyCatalog')}
                >
                  <Button
                    type="link"
                    className={styles.recordAction}
                    onClick={reset}
                  >
                    {t('reset')}
                  </Button>
                </Empty>
              ),
            }}
            columns={[
              Table.EXPAND_COLUMN,
              {
                title: t('productIdentity'),
                key: 'product',
                width: '26%',
                render: (_, product) => (
                  <div className={styles.productIdentity}>
                    <div
                      className={`${styles.thumbnail} ${styles.catalogThumb}`}
                    >
                      {product.coverImageUrl ? (
                        <Image
                          src={product.coverImageUrl}
                          alt={product.name}
                          width={42}
                          height={42}
                        />
                      ) : (
                        <PictureOutlined />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Button
                        type="link"
                        className={styles.productName}
                        style={{
                          padding: 0,
                          height: 'auto',
                          maxWidth: '100%',
                          whiteSpace: 'normal',
                          textAlign: 'start',
                        }}
                        onClick={() => open(product.id)}
                      >
                        {product.name}
                      </Button>
                      <div className={`${styles.mono} wrap-anywhere`}>
                        {product.code}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                title: t('category'),
                dataIndex: 'categoryName',
                width: '25%',
                render: (name, product) => (
                  <div className={styles.catalogCategory}>
                    {flat.find((item) =>
                      sameId(item.category.id, product.categoryId),
                    )?.path ??
                      name ??
                      '—'}
                  </div>
                ),
              },
              {
                title: t('skuCount'),
                dataIndex: 'skuCount',
                width: '8%',
                render: (count) => (
                  <span className="tabular-nums whitespace-nowrap">
                    {count}
                  </span>
                ),
              },
              {
                title: t('status'),
                dataIndex: 'status',
                render: (value) => <StatusTag status={value} />,
                width: '10%',
              },
              {
                title: t('updatedAt'),
                dataIndex: 'gmtModified',
                render: (value) => (
                  <span
                    className={`${styles.muted} whitespace-nowrap tabular-nums text-xs`}
                  >
                    {value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—'}
                  </span>
                ),
                width: '17%',
              },
              {
                title: t('actions'),
                key: 'actions',
                align: 'right',

                render: (_, product) => (
                  <div className={styles.recordActions}>
                    <Button
                      type="link"
                      className={styles.recordAction}
                      size="small"
                      onClick={() => open(product.id)}
                    >
                      {t('view')}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
        <div className={styles.catalogPager}>
          <span role="status">
            {t('total', { total })}
            {total ? ` · ${from}–${to}` : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={t('pageSize')}
              className="w-[112px]"
              value={page.pageSize}
              options={[6, 10, 20].map((value) => ({
                value,
                label: t('pageSizeOption', { count: value }),
              }))}
              onChange={(nextSize) =>
                setPage({ pageNum: 1, pageSize: nextSize })
              }
            />
            <Button
              aria-label={t('previousPage')}
              className={styles.catalogPagerButton}
              icon={<ChevronLeft size={16} aria-hidden="true" />}
              disabled={page.pageNum <= 1}
              onClick={() =>
                setPage((previous) => ({
                  ...previous,
                  pageNum: Math.max(1, previous.pageNum - 1),
                }))
              }
            />
            <span
              role="status"
              aria-label={t('currentPage')}
              className="tabular-nums text-xs"
            >
              {page.pageNum} / {pageCount}
            </span>
            <Button
              aria-label={t('nextPage')}
              className={styles.catalogPagerButton}
              icon={<ChevronRight size={16} aria-hidden="true" />}
              disabled={page.pageNum >= pageCount}
              onClick={() =>
                setPage((previous) => ({
                  ...previous,
                  pageNum: Math.min(pageCount, previous.pageNum + 1),
                }))
              }
            />
          </div>
        </div>
      </div>
    </WorkspacePage>
  );
}
