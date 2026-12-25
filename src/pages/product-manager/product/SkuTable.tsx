import { FilterOutlined, PictureOutlined } from '@ant-design/icons';
import { ProTable, type ProTableProps } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button, Form, Input, Modal, Popconfirm, Select } from 'antd';
import { type ReactNode, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import {
  changeSkuStatus,
  deleteSku,
  getProduct,
  listSkus,
} from '@/services/product/product';
import { useStyles } from '../index.style';
import {
  DecimalField,
  LoadError,
  StatusTag,
  useProductUnits,
  useRefreshProduct,
  useRestoreFocus,
} from '../shared';
import { coverImage, formatSkuPrice, normalizeDecimal, sameId } from '../utils';
import EditModal, { type ProductEdit } from './EditModal';
import ImageEditor from './ImageEditor';
import StockModal from './StockModal';

type Filters = {
  keyword?: string;
  skuStatus?: Product.Status;
  specs?: Omit<Product.SpecFilter, 'specId'>[];
};
export default function SkuTable({
  product,
  title,
  actions,
  notice,
}: {
  product: Product.Detail;
  title?: ReactNode;
  actions?: ReactNode;
  notice?: ReactNode;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const [form] = Form.useForm<Filters>();
  const [filterOpen, setFilterOpen] = useState(false);
  const filters: Filters['specs'] = Form.useWatch('specs', form) ?? [];
  const [query, setQuery] = useState<Partial<Product.SkuQuery>>({});
  const [page, setPage] = useState({
    pageNum: 1,
    pageSize: 15,
  });
  const params = {
    ...query,
    ...page,
    productId: product.id,
  };
  const result = useQuery({
    queryKey: ['productSkus', String(product.id), params],
    queryFn: () => listSkus(params),
  });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 px-[17px] py-[15px]">
        {title}
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <Button
            type="text"
            className={styles.quiet}
            icon={<FilterOutlined />}
            aria-label={t('product.skuFilters', '筛选 SKU')}
            aria-expanded={filterOpen}
            onClick={() => setFilterOpen((open) => !open)}
          />
          {actions}
        </div>
      </div>
      {notice}
      <div hidden={!filterOpen} className="px-4 pb-3">
        <Form
          className={styles.form}
          form={form}
          onFinish={(values) => {
            setQuery({
              keyword: values.keyword?.trim() || undefined,
              skuStatus: values.skuStatus,
              specs: (values.specs ?? []).flatMap((value, index) => {
                if (
                  !value ||
                  (value.specValueId == null &&
                    (value.minimum == null || value.minimum === '') &&
                    (value.maximum == null || value.maximum === ''))
                )
                  return [];
                const spec = product.specs[index];
                if (value.specValueId != null && spec.valueType === 'NUMBER') {
                  const numberValue = spec.values.find((candidate) =>
                    sameId(candidate.id, value.specValueId),
                  )?.numberValue;
                  return [
                    {
                      specId: spec.id,
                      minimum: numberValue,
                      maximum: numberValue,
                    },
                  ];
                }
                return [
                  {
                    specId: spec.id,
                    ...(value.specValueId != null
                      ? {
                          specValueId: value.specValueId,
                        }
                      : {
                          minimum:
                            value.minimum === '' ? undefined : value.minimum,
                          maximum:
                            value.maximum === '' ? undefined : value.maximum,
                        }),
                  },
                ];
              }),
            });
            setPage({
              ...page,
              pageNum: 1,
            });
          }}
        >
          <div className="flex flex-wrap items-start gap-3">
            <Form.Item
              name="keyword"
              className="w-full sm:w-72"
              style={{ marginBottom: 0 }}
            >
              <Input
                placeholder={t('product.searchSku', '搜索货号或型号')}
                aria-label={t('product.searchSku', '搜索货号或型号')}
                allowClear
              />
            </Form.Item>
            <Form.Item
              name="skuStatus"
              className="w-40"
              style={{ marginBottom: 0 }}
            >
              <Select
                placeholder={t('product.allStatuses', '全部状态')}
                aria-label={t('product.status', '状态')}
                allowClear
                options={[
                  {
                    value: 'ENABLED',
                    label: t('product.enabled', '启用'),
                  },
                  {
                    value: 'DISABLED',
                    label: t('product.disabled', '停用'),
                  },
                ]}
              />
            </Form.Item>
            <Button htmlType="submit" type="primary">
              {t('product.applyFilters', '查询')}
            </Button>
            <Button
              onClick={() => {
                form.resetFields();
                setQuery({});
                setPage({
                  ...page,
                  pageNum: 1,
                });
              }}
            >
              {t('product.reset', '清除筛选')}
            </Button>
          </div>
          {!!product.specs.length && (
            <details className="mt-3">
              <summary className="cursor-pointer">
                {t('product.filterBySpec', '按规格筛选')}
              </summary>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {product.specs.map((spec, index) => (
                  <div key={spec.id}>
                    <Form.Item
                      name={['specs', index, 'specValueId']}
                      label={spec.name}
                      className="mb-2"
                    >
                      <Select
                        allowClear
                        disabled={
                          (filters[index]?.minimum != null &&
                            filters[index]?.minimum !== '') ||
                          (filters[index]?.maximum != null &&
                            filters[index]?.maximum !== '')
                        }
                        options={spec.values.map((value) => ({
                          value: value.id,
                          label: String(value.textValue ?? value.numberValue),
                        }))}
                      />
                    </Form.Item>
                    {spec.valueType === 'NUMBER' && (
                      <div className="grid grid-cols-2 gap-2">
                        <DecimalField
                          name={['specs', index, 'minimum']}
                          label={t('product.min', '最小值')}
                          signed
                          disabled={filters[index]?.specValueId != null}
                        />
                        <DecimalField
                          name={['specs', index, 'maximum']}
                          label={t('product.max', '最大值')}
                          signed
                          disabled={filters[index]?.specValueId != null}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </details>
          )}
        </Form>
      </div>
      {result.isError && !result.data ? (
        <LoadError retry={() => void result.refetch()} />
      ) : (
        <SkuRows
          product={product}
          loading={result.isFetching}
          dataSource={result.data?.records}
          pagination={{
            current: page.pageNum,
            hideOnSinglePage: true,
            pageSize: page.pageSize,
            total: result.data?.total ?? 0,
            showSizeChanger: true,
            showTotal: (total) =>
              t('product.total', '共 {total} 条', {
                total,
              }),
            onChange: (pageNum, pageSize) =>
              setPage({
                pageNum,
                pageSize,
              }),
          }}
        />
      )}
    </>
  );
}

export function InlineSkuTable({ product }: { product: Product.Item }) {
  const t = useI18n();
  const id = String(product.id);
  const result = useQuery({
    queryKey: ['productDetail', id],
    queryFn: () => getProduct(id),
  });
  return (
    <section
      aria-label={t('product.inlineSkuList', '{name} 的 SKU 子列表', {
        name: product.name,
      })}
    >
      {result.isError && !result.data ? (
        <LoadError retry={() => void result.refetch()} />
      ) : (
        <SkuRows
          product={result.data}
          productCover={product.coverImageUrl}
          inline
          loading={result.isFetching}
          dataSource={result.data?.skus}
          pagination={false}
        />
      )}
    </section>
  );
}

function SkuRows({
  product,
  productCover,
  inline = false,
  ...table
}: Pick<
  ProTableProps<Product.Sku, Record<string, unknown>>,
  'dataSource' | 'loading' | 'pagination' | 'scroll'
> & {
  product?: Product.Detail;
  productCover?: string;
  inline?: boolean;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const { hasPermission } = useAccess();
  const canEdit = hasPermission('product-manager:product:update');
  const units = useProductUnits();
  const [editor, setEditor] = useState<ProductEdit>();
  const [stockSku, setStockSku] = useState<Product.Id>();
  const [imageSku, setImageSku] = useState<Product.Sku>();
  const refresh = useRefreshProduct(product?.id ?? '');
  const fallbackImage = coverImage(product?.images ?? []);
  const fallbackCover = fallbackImage?.url ?? productCover;
  const mutate = async (operation: () => Promise<unknown>) => {
    try {
      await operation();
      message.success(t('product.saved', '保存成功'));
      await refresh();
    } catch {
      /* The request handler reports failures. */
    }
  };
  return (
    <>
      <ProTable<Product.Sku>
        {...table}
        rowKey="id"
        size="small"
        tableLayout="auto"
        search={false}
        options={false}
        dateFormatter="string"
        toolBarRender={false}
        cardProps={false}
        className={`${styles.table} ${styles.skuTable}`}
        columns={[
          {
            title: t('product.skuIdentity', '图片 / 货号 / 型号'),
            key: 'identity',
            className: 'sku-col-id',
            width: inline ? '19%' : '18%',
            render: (_, sku) => {
              const images = sku.images ?? [];
              const url = images.length
                ? coverImage(images)?.url
                : fallbackCover;
              return (
                <div
                  className={`flex items-center ${inline ? 'gap-[11px]' : 'gap-[7px]'}`}
                >
                  <button
                    type="button"
                    className={`block shrink-0 cursor-pointer border-0 bg-transparent rounded-[6px] p-0 ${inline ? 'w-[42px]' : ''}`}
                    aria-label={t(
                      'product.viewSkuImages',
                      '查看 {code} 的图片',
                      { code: sku.code },
                    )}
                    onClick={() => setImageSku(sku)}
                  >
                    <span
                      className={`${styles.thumbnail} ${styles.skuThumbnail}`}
                    >
                      {url ? (
                        <img src={url} alt="" className="block" />
                      ) : (
                        <PictureOutlined />
                      )}
                    </span>
                  </button>
                  <div className="min-w-0 wrap-anywhere">
                    <div className={styles.skuCode}>{sku.code}</div>
                    <div className={`text-xs ${styles.muted}`}>
                      {sku.model || '—'}
                    </div>
                  </div>
                </div>
              );
            },
          },
          {
            title: t('product.specification', '规格'),
            key: 'specification',
            className: 'sku-col-spec',
            width: '24%',
            render: (_, sku) =>
              sku.specValues.some((spec) => spec.specName) ? (
                <div className="grid grid-cols-[repeat(2,minmax(0,max-content))] gap-x-3 gap-y-1">
                  {sku.specValues.map((spec) => (
                    <span className="wrap-anywhere" key={spec.specId}>
                      {spec.specName} {spec.textValue ?? spec.numberValue}{' '}
                      {spec.unitName}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="wrap-anywhere">
                  {sku.specificationText ||
                    t('product.defaultSpec', '默认规格')}
                </span>
              ),
          },
          {
            title: t('product.referencePrices', '参考价格'),
            key: 'price',
            className: 'sku-col-price',
            width: inline ? '15%' : '15%',
            render: (_, sku) => (
              <div>
                <div className="sku-price-line">
                  <span className="sku-price-label">
                    {t('product.purchaseShort', '采购')}
                  </span>
                  <span>
                    {formatSkuPrice(
                      sku.referencePurchasePrice,
                      sku.referencePurchaseCurrency,
                    )}
                  </span>
                </div>
                <div className="sku-price-line">
                  <span className="sku-price-label">
                    {t('product.saleShort', '售价')}
                  </span>
                  <span>
                    {formatSkuPrice(
                      sku.referenceSalePrice,
                      sku.referenceSaleCurrency,
                    )}
                  </span>
                </div>
              </div>
            ),
          },
          {
            title: t('product.currentStock', '当前库存'),
            key: 'stock',
            className: 'sku-col-stock',
            width: '10%',
            render: (_, sku) => (
              <>
                <span className="sku-stock-label">
                  {t('product.stock', '库存')}
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  {normalizeDecimal(sku.stockQuantity)}{' '}
                  <span className={styles.muted}>{sku.unitName}</span>
                </span>
                <small className={`block text-xs ${styles.muted}`}>
                  {t('product.quantityScaleShort', '{scale} 位小数', {
                    scale: sku.quantityScale,
                  })}
                </small>
              </>
            ),
          },
          {
            title: t('product.status', '状态'),
            dataIndex: 'status',
            className: 'sku-col-state',
            render: (_, sku) => <StatusTag status={sku.status} />,
            width: '8%',
          },
          {
            title: t('product.actions', '操作'),
            key: 'actions',
            className: 'sku-col-actions',
            align: 'right',
            render: (_, sku) => {
              const nextStatus =
                sku.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
              const statusLabel =
                nextStatus === 'ENABLED'
                  ? t('product.enabled', '启用')
                  : t('product.disabled', '停用');
              const cannotDelete = normalizeDecimal(sku.stockQuantity) !== '0';
              const stock = hasPermission(
                'product-manager:product:stock:set',
              ) && (
                <Button
                  type="link"
                  className={styles.recordAction}
                  size="small"
                  onClick={() => setStockSku(sku.id)}
                >
                  {t('product.stock', '库存')}
                </Button>
              );
              const actions = (
                <>
                  {canEdit && units.data && (
                    <Button
                      type="link"
                      className={styles.recordAction}
                      size="small"
                      onClick={() => {
                        setEditor({ type: 'sku', sku });
                      }}
                    >
                      {t('product.edit', '编辑')}
                    </Button>
                  )}
                  {stock}
                  {canEdit && (
                    <Button
                      type="link"
                      className={styles.recordAction}
                      size="small"
                      onClick={() => {
                        setEditor({ type: 'skuImages', sku });
                      }}
                    >
                      {t('product.skuImagesAction', '图片')}
                    </Button>
                  )}
                  {hasPermission('product-manager:product:change-status') && (
                    <Popconfirm
                      title={t(
                        'product.statusConfirm',
                        '确认将“{name}”设为{status}？',
                        {
                          name: sku.code,
                          status: statusLabel,
                        },
                      )}
                      onConfirm={() =>
                        mutate(() =>
                          changeSkuStatus({
                            id: sku.id,
                            expectedVersion: sku.version,
                            status: nextStatus,
                          }),
                        )
                      }
                    >
                      <Button
                        type="link"
                        className={styles.recordAction}
                        size="small"
                      >
                        {statusLabel}
                      </Button>
                    </Popconfirm>
                  )}
                  {hasPermission('product-manager:product:delete') && (
                    <Popconfirm
                      title={t('product.delete', '删除')}
                      description={t(
                        'product.deleteConfirm',
                        '确认删除“{name}”？库存必须为零，历史快照将保留。',
                        { name: sku.code },
                      )}
                      onConfirm={() =>
                        mutate(() =>
                          deleteSku({
                            id: sku.id,
                            expectedVersion: sku.version,
                          }),
                        )
                      }
                    >
                      <Button
                        danger
                        type="link"
                        className={styles.recordAction}
                        size="small"
                        disabled={cannotDelete}
                        title={
                          cannotDelete
                            ? t(
                                'product.nonzeroStock',
                                '库存不为零，不能删除。',
                              )
                            : undefined
                        }
                      >
                        {t('product.delete', '删除')}
                      </Button>
                    </Popconfirm>
                  )}
                </>
              );
              return <div className={styles.recordActions}>{actions}</div>;
            },
          },
        ]}
      />
      {imageSku && (
        <SkuImagePreviewModal
          sku={imageSku}
          fallbackImage={fallbackImage}
          canEdit={Boolean(canEdit && product)}
          onClose={() => setImageSku(undefined)}
          onManage={() => {
            setEditor({ type: 'skuImages', sku: imageSku });
            setImageSku(undefined);
          }}
        />
      )}
      {product && editor && (
        <EditModal
          editor={editor}
          product={product}
          categories={[]}
          units={units.data ?? []}
          onClose={() => setEditor(undefined)}
          onSaved={refresh}
        />
      )}
      {product && stockSku != null && (
        <StockModal
          productId={product.id}
          skuId={stockSku}
          onClose={() => setStockSku(undefined)}
          onSaved={refresh}
        />
      )}
    </>
  );
}

function SkuImagePreviewModal({
  sku,
  fallbackImage,
  canEdit,
  onClose,
  onManage,
}: {
  sku: Product.Sku;
  fallbackImage?: Product.Image;
  canEdit: boolean;
  onClose: () => void;
  onManage: () => void;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const hasOwn = Boolean(sku.images?.length);
  return (
    <Modal
      open
      title={t('product.skuImages', 'SKU 图片')}
      width={(sku.images?.length ?? 0) > 1 ? 850 : 520}
      onCancel={onClose}
      footer={
        <div className="flex items-center justify-end gap-2">
          {canEdit && (
            <Button
              type="link"
              className={styles.recordAction}
              onClick={onManage}
            >
              {t('product.manageSkuImages', '管理 SKU 图片')}
            </Button>
          )}
          <Button onClick={onClose}>{t('product.close', '关闭')}</Button>
        </div>
      }
    >
      <div className="grid gap-3">
        <div>
          <p className="m-0 font-semibold">{sku.code}</p>
          {sku.specificationText && (
            <p className={`m-0 text-xs ${styles.muted}`}>
              {sku.specificationText}
            </p>
          )}
        </div>
        {!hasOwn && fallbackImage && (
          <p className={`m-0 text-xs ${styles.muted}`}>
            {t(
              'product.skuImageFallback',
              '没有自定义图片时，SKU 缩略图显示商品主图。',
            )}
          </p>
        )}
        <div className={!hasOwn && fallbackImage ? 'max-w-[140px]' : undefined}>
          <ImageEditor
            readOnly
            value={
              hasOwn ? (sku.images ?? []) : fallbackImage ? [fallbackImage] : []
            }
          />
        </div>
      </div>
    </Modal>
  );
}
