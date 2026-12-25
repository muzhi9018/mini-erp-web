import {
  PictureOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { ProTable } from '@ant-design/pro-components';
import { useQueries, useQuery } from '@tanstack/react-query';
import { history, useAccess, useLocation } from '@umijs/max';
import { Button, Empty, Image, Input, Select, TreeSelect } from 'antd';
import dayjs from 'dayjs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type Key, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles as useWorkspaceStyles } from '@/components/WorkspacePage/index.style';
import WorkspaceTabs from '@/components/WorkspaceTabs';
import { useI18n } from '@/hooks/useI18n';
import { listProducts } from '@/services/product/product';
import { useStyles } from '../index.style';
import { LoadError, StatusTag, useProductCategories } from '../shared';
import { categoryOptions, flattenCategories, sameId } from '../utils';
import { InlineSkuTable } from './SkuTable';

const expandColumnWidth = 45;
const statuses = [undefined, 'ENABLED', 'DISABLED'] as const;

type CatalogViewSnapshot = {
  keyword: string;
  search: string;
  status?: Product.Status;
  categoryId?: string;
  appliedCategoryId?: string;
  page: { pageNum: number; pageSize: number };
  expandedRows: readonly Key[];
};

let savedCatalogView: CatalogViewSnapshot | undefined;

export default function ProductCatalog() {
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: workspaceStyles } = useWorkspaceStyles();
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
  const [appliedCategoryId, setAppliedCategoryId] = useState<
    string | undefined
  >(urlCategoryId ?? restored?.appliedCategoryId ?? restored?.categoryId);
  const [page, setPage] = useState(
    restored?.page ?? {
      pageNum: 1,
      pageSize: 6,
    },
  );
  const [expandedRows, setExpandedRows] = useState<readonly Key[]>(
    restored?.expandedRows ?? [],
  );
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
  const applyFilters = () => {
    setSearch(keyword.trim());
    setAppliedCategoryId(categoryId);
    setPage((previous) => ({ ...previous, pageNum: 1 }));
  };
  const reset = () => {
    setKeyword('');
    setSearch('');
    setCategoryId(undefined);
    setAppliedCategoryId(undefined);
    setStatus(undefined);
    setPage((previous) => ({ ...previous, pageNum: 1 }));
  };
  const params: Product.Query = {
    ...page,
    keyword: search || undefined,
    categoryId: appliedCategoryId,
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
      appliedCategoryId,
      page,
      expandedRows,
    };
    history.push(`/product-manager/product/${encodeURIComponent(String(id))}`);
  };
  return (
    <WorkspacePage
      className={styles.productWorkspace}
      title={t('product.title', '商品档案')}
      subtitle={t('product.subtitle', '维护经营商品、规格组合和 SKU 库存。')}
      actions={
        hasPermission('product-manager:product:create') && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => history.push('/product-manager/product/create')}
          >
            {t('product.create', '新增商品')}
          </Button>
        )
      }
    >
      <div className={styles.panel}>
        <WorkspaceTabs
          inset
          activeKey={status ?? 'ALL'}
          aria-label={t('product.status', '状态')}
          items={statuses.map((value, index) => ({
            key: value ?? 'ALL',
            label:
              value === 'ENABLED'
                ? t('product.enabledFilter', '已启用')
                : value === 'DISABLED'
                  ? t('product.disabledFilter', '已停用')
                  : t('product.all', '全部商品'),
            count: counts[index].data?.total,
          }))}
          onChange={(key) => {
            setStatus(key === 'ALL' ? undefined : (key as Product.Status));
            setPage((previous) => ({ ...previous, pageNum: 1 }));
          }}
        />
        <form
          className={workspaceStyles.queryFilters}
          onSubmit={(event) => {
            event.preventDefault();
            applyFilters();
          }}
        >
          <div className="erp-query-field">
            <span>{t('list.keyword', '关键词')}</span>
            <Input
              prefix={<SearchOutlined />}
              value={keyword}
              placeholder={t(
                'product.search',
                '搜索商品名称、编码、货号或型号',
              )}
              aria-label={t('product.search', '搜索商品名称、编码、货号或型号')}
              allowClear
              onChange={(event) => {
                setKeyword(event.target.value);
              }}
            />
          </div>
          {hasPermission('product-manager:product-category:query') && (
            <div className="erp-query-field">
              <span>{t('product.category', '商品分类')}</span>
              <TreeSelect
                placeholder={t('product.allCategories', '全部分类')}
                aria-label={t('product.category', '商品分类')}
                allowClear
                showSearch={{
                  treeNodeFilterProp: 'title',
                }}
                treeDefaultExpandAll
                treeData={categoryOptions(categories.data ?? [])}
                value={categoryId}
                onChange={(value) => {
                  setCategoryId(value);
                }}
              />
            </div>
          )}
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {t('list.query', '查询')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {t('list.reset', '重置')}
            </Button>
          </div>
        </form>
        {query.isError && !query.data ? (
          <LoadError retry={() => void query.refetch()} />
        ) : (
          <ProTable<Product.Item>
            rowKey={(product) => String(product.id)}
            rowClassName={(product) =>
              expandedRows.includes(String(product.id))
                ? styles.expandedProduct
                : ''
            }
            className={`${styles.table} ${styles.catalogTable}`}
            size="medium"
            search={false}
            options={false}
            dateFormatter="string"
            toolBarRender={false}
            cardProps={false}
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
                    aria-label={
                      expanded
                        ? t('product.collapseSkus', '收起 {name} 的 SKU', {
                            name: record.name,
                          })
                        : t('product.expandSkus', '展开 {name} 的 SKU', {
                            name: record.name,
                          })
                    }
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
                  description={t('product.emptyCatalog', '没有匹配商品')}
                >
                  <Button
                    type="link"
                    className={styles.recordAction}
                    onClick={reset}
                  >
                    {t('product.reset', '清除筛选')}
                  </Button>
                </Empty>
              ),
            }}
            columns={[
              {
                title: t('product.productIdentity', '商品 / 编码'),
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
                title: t('product.category', '商品分类'),
                dataIndex: 'categoryName',
                width: '25%',
                render: (_, product) => (
                  <div className={styles.catalogCategory}>
                    {flat.find((item) =>
                      sameId(item.category.id, product.categoryId),
                    )?.path ??
                      product.categoryName ??
                      '—'}
                  </div>
                ),
              },
              {
                title: t('product.skuCount', 'SKU 数'),
                dataIndex: 'skuCount',
                width: '8%',
                render: (_, product) => (
                  <span className="tabular-nums whitespace-nowrap">
                    {product.skuCount}
                  </span>
                ),
              },
              {
                title: t('product.status', '状态'),
                dataIndex: 'status',
                render: (_, product) => <StatusTag status={product.status} />,
                width: '10%',
              },
              {
                title: t('product.updatedAt', '更新时间'),
                dataIndex: 'gmtModified',
                render: (_, product) => (
                  <span
                    className={`${styles.muted} whitespace-nowrap tabular-nums text-xs`}
                  >
                    {product.gmtModified
                      ? dayjs(product.gmtModified).format('YYYY-MM-DD HH:mm')
                      : '—'}
                  </span>
                ),
                width: '17%',
              },
              {
                title: t('product.actions', '操作'),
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
                      {t('product.view', '查看详情')}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
        <div className={styles.catalogPager}>
          <span role="status">
            {t('product.total', '共 {total} 条', { total })}
            {total ? ` · ${from}–${to}` : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={t('product.pageSize', '每页数量')}
              className="w-[112px]"
              value={page.pageSize}
              options={[6, 10, 20].map((value) => ({
                value,
                label: t('product.pageSizeOption', '{count} 条 / 页', {
                  count: value,
                }),
              }))}
              onChange={(nextSize) =>
                setPage({ pageNum: 1, pageSize: nextSize })
              }
            />
            <Button
              aria-label={t('product.previousPage', '上一页')}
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
              aria-label={t('product.currentPage', '当前页')}
              className="tabular-nums text-xs"
            >
              {page.pageNum} / {pageCount}
            </span>
            <Button
              aria-label={t('product.nextPage', '下一页')}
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
