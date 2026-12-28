import {
  DownOutlined,
  InfoCircleOutlined,
  LockOutlined,
  PictureOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useParams } from '@umijs/max';
import { App, Button, Collapse, Empty, Image, Spin } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import {
  changeProductStatus,
  deleteProduct,
  getProduct,
} from '@/services/product/product';
import { useStyles } from '../../index.style';
import {
  LoadError,
  ProductCount,
  StatusTag,
  useProductCategories,
  useProductUnits,
  useRefreshProduct,
} from '../../shared';
import {
  coverImage,
  flattenCategories,
  normalizeDecimal,
  sameId,
} from '../../utils';
import AddSkusModal from '../AddSkusModal';
import EditModal, { type ProductEdit } from '../EditModal';
import SkuTable from '../SkuTable';
export default function ProductDetail() {
  const { id = '' } = useParams<{
    id: string;
  }>();
  const t = useI18n();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['productDetail', id],
    queryFn: () => getProduct(id),
  });
  const { hasPermission } = useAccess();
  const canEdit = hasPermission('product-manager:product:update');
  const categories = useProductCategories();
  const units = useProductUnits();
  const [editor, setEditor] = useState<ProductEdit>();
  const [addSkus, setAddSkus] = useState(false);
  const product = query.data;
  const refresh = useRefreshProduct(id);
  const cover = coverImage(product?.images ?? []);
  const specUsed = (value: Product.SpecValue) =>
    product?.skus.some((sku) =>
      sku.specValues.some((selection) =>
        sameId(selection.specValueId, value.id),
      ),
    );
  const productActions = product && (
    <>
      {canEdit && hasPermission('product-manager:product-category:query') && (
        <Button
          type="link"
          className={styles.recordAction}
          disabled={!categories.data}
          onClick={() => setEditor({ type: 'info' })}
        >
          {t('product.editInfo', '编辑资料')}
        </Button>
      )}
      {hasPermission('product-manager:product:change-status') && (
        <Button
          type="link"
          className={styles.recordAction}
          onClick={() => {
            const status =
              product.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
            const isDisabling = status === 'DISABLED';
            modal.confirm({
              centered: true,
              width: 416,
              maskClosable: false,
              className: isDisabling ? undefined : 'erp-alert-info',
              icon: isDisabling ? undefined : <InfoCircleOutlined />,
              autoFocusButton: isDisabling ? 'cancel' : 'ok',
              title: t(
                'product.statusConfirm',
                '确认将“{name}”设为{status}？',
                {
                  name: product.name,
                  status:
                    status === 'ENABLED'
                      ? t('product.enabled', '启用')
                      : t('product.disabled', '停用'),
                },
              ),
              okText: isDisabling
                ? t('product.confirmDisable', '确认停用')
                : t('product.confirmEnable', '确认启用'),
              cancelText: t('product.cancel', '取消'),
              okButtonProps: isDisabling ? { danger: true } : undefined,
              onOk: async () => {
                await changeProductStatus({
                  id: product.id,
                  expectedVersion: product.version,
                  status,
                });
                message.success(t('product.saved', '保存成功'));
                await refresh();
              },
            });
          }}
        >
          {product.status === 'ENABLED'
            ? t('product.disableProduct', '停用商品')
            : t('product.enableProduct', '启用商品')}
        </Button>
      )}
      {hasPermission('product-manager:product:delete') && (
        <Button
          danger
          type="link"
          className={styles.recordAction}
          disabled={product.skus.some(
            (sku) => normalizeDecimal(sku.stockQuantity) !== '0',
          )}
          onClick={() => {
            modal.confirm({
              centered: true,
              width: 416,
              maskClosable: false,
              className: 'erp-alert-danger',
              autoFocusButton: 'cancel',
              title: t(
                'product.deleteConfirm',
                '确认删除“{name}”？库存必须为零，历史快照将保留。',
                {
                  name: product.name,
                },
              ),
              okText: t('product.confirmDelete', '确认删除'),
              cancelText: t('product.cancel', '取消'),
              okButtonProps: { danger: true },
              onOk: async () => {
                await deleteProduct({
                  id: product.id,
                  expectedVersion: product.version,
                });
                message.success(t('product.deleted', '删除成功'));
                await client.invalidateQueries({
                  queryKey: ['products'],
                });
                history.replace('/product-manager/product');
              },
            });
          }}
        >
          {t('product.deleteProduct', '删除商品')}
        </Button>
      )}
      <Button
        type="link"
        className={styles.recordAction}
        onClick={() => {
          void refresh();
        }}
      >
        {t('product.refresh', '刷新')}
      </Button>
    </>
  );
  return (
    <WorkspacePage
      title={product?.name ?? t('product.detail', '商品详情')}
      subtitle={product?.code}
      badge={
        product && (
          <>
            <StatusTag status={product.status} />
            <ProductCount>V{product.version}</ProductCount>
          </>
        )
      }
      compact
    >
      {query.isError && !product ? (
        <LoadError retry={() => void query.refetch()} />
      ) : !product ? (
        <Spin />
      ) : (
        <>
          {(categories.isError || units.isError) && (
            <LoadError
              retry={() => {
                if (categories.isError) void categories.refetch();
                if (units.isError) void units.refetch();
              }}
            />
          )}
          <div className="flex min-w-0 flex-col gap-4">
            <section
              className={`${styles.panel} ${styles.content}`}
              aria-label={t('product.overview', '商品概览')}
            >
              <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={styles.mono}>{product.code}</span>
                    <StatusTag status={product.status} />
                    <ProductCount>V{product.version}</ProductCount>
                  </div>
                  <h1 className={styles.archiveTitle}>{product.name}</h1>
                </div>
                <div className="flex flex-wrap items-start justify-end gap-1">
                  {productActions}
                </div>
              </header>
              <div className={styles.archiveBody}>
                <section className="grid min-w-0 content-start gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="m-0 text-[15px] font-semibold">
                      {t('product.images', '商品图片')}{' '}
                      {!!product.images.length && (
                        <ProductCount>{product.images.length}</ProductCount>
                      )}
                    </h2>
                    {canEdit && (
                      <Button
                        type="link"
                        className={styles.recordAction}
                        onClick={() => setEditor({ type: 'images' })}
                      >
                        {t('product.manageImages', '管理图片')}
                      </Button>
                    )}
                  </div>
                  {cover ? (
                    <Image.PreviewGroup>
                      <div className="flex flex-wrap items-start gap-[9px]">
                        <div
                          className={`${styles.archivePhoto} ${styles.archiveCover} relative aspect-square`}
                        >
                          <Image
                            src={cover.url}
                            alt={t('product.cover', '主图')}
                            width="100%"
                            height="100%"
                          />
                          <span className={styles.coverBadge}>
                            {t('product.cover', '主图')}
                          </span>
                        </div>
                        {product.images.length > 1 && (
                          <div className="flex flex-wrap gap-[6px]">
                            {product.images
                              .filter((image) => image !== cover)
                              .map((image) => (
                                <div
                                  key={image.attachmentId}
                                  className={`${styles.archivePhoto} size-[42px]`}
                                >
                                  <Image
                                    src={image.url}
                                    alt={t('product.images', '商品图片')}
                                    width={42}
                                    height={42}
                                  />
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    </Image.PreviewGroup>
                  ) : (
                    <div className={styles.galleryPlaceholder}>
                      <PictureOutlined />
                      <span>{t('product.emptyImages', '暂无图片')}</span>
                    </div>
                  )}
                </section>
                <section className={styles.archiveInfo}>
                  <h2 className="m-0 text-[15px] font-semibold">
                    {t('product.archiveInfo', '档案资料')}
                  </h2>
                  <dl className="m-0 grid max-w-[730px] grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-x-4 gap-y-3">
                    {[
                      [
                        t('product.category', '商品分类'),
                        flattenCategories(categories.data ?? []).find(
                          ({ category }) =>
                            sameId(category.id, product.categoryId),
                        )?.path ??
                          product.categoryName ??
                          '—',
                      ],
                      [t('product.brand', '品牌'), product.brand || '—'],
                      [
                        t('product.updatedAt', '更新时间'),
                        product.gmtModified
                          ? dayjs(product.gmtModified).format(
                              'YYYY-MM-DD HH:mm',
                            )
                          : '—',
                      ],
                      [t('product.sortOrder', '排序'), product.sortOrder],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className={`mb-1 text-xs ${styles.muted}`}>
                          {label}
                        </dt>
                        <dd className="m-0 text-[13px] font-medium wrap-anywhere">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div>
                    <h3 className="mb-1 text-[15px] font-semibold">
                      {t('product.description', '简要说明')}
                    </h3>
                    <p className="m-0 max-w-[72ch] whitespace-pre-wrap wrap-anywhere">
                      {product.description || '—'}
                    </p>
                  </div>
                </section>
              </div>
            </section>
            <section
              className={styles.panel}
              aria-label={t('product.skuList', 'SKU 列表')}
            >
              <SkuTable
                product={product}
                title={
                  <h2 className="m-0 flex items-center gap-2 text-[19px] font-semibold">
                    {t('product.skuList', 'SKU 列表')}{' '}
                    <ProductCount>{product.skus.length}</ProductCount>
                  </h2>
                }
                actions={
                  canEdit &&
                  hasPermission('product-manager:product-unit:query') && (
                    <Button
                      type="link"
                      className={styles.recordAction}
                      disabled={
                        !units.data ||
                        (!product.specs.length && !!product.skus.length)
                      }
                      onClick={() => setAddSkus(true)}
                    >
                      {t('product.newSku', '新增 SKU')}
                    </Button>
                  )
                }
                notice={
                  product.status === 'DISABLED' && (
                    <div className={`mx-4 mb-3 ${styles.warn}`}>
                      {t(
                        'product.productDisabled',
                        '当前商品已停用，所属 SKU 不出现在新增业务的选品结果中。',
                      )}
                    </div>
                  )
                }
              />
            </section>
            <Collapse
              className={`${styles.panel} ${styles.specPanel}`}
              expandIconPlacement="end"
              expandIcon={({ isActive }) => (
                <DownOutlined rotate={isActive ? 180 : 0} aria-hidden="true" />
              )}
              items={[
                {
                  key: 'specs',
                  label: (
                    <span className="flex items-center gap-2 text-[19px] font-semibold">
                      {t('product.specs', '结构化规格')}{' '}
                      <ProductCount>{product.specs.length}</ProductCount>
                    </span>
                  ),
                  children: (
                    <div className="grid gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className={styles.muted}>
                          {t(
                            'product.specChoiceHint',
                            '候选值用于组成 SKU，每个维度选一个值。',
                          )}
                        </p>
                        {canEdit && (
                          <Button
                            type="link"
                            className={styles.recordAction}
                            disabled={!!product.skus.length}
                            onClick={() => setEditor({ type: 'spec' })}
                          >
                            {t('product.addSpec', '新增维度')}
                          </Button>
                        )}
                      </div>
                      {!!product.skus.length && (
                        <div className={styles.note}>
                          {t(
                            'product.specLocked',
                            '已有 SKU 时不能增删维度或修改类型、单位；可修正名称、排序并新增候选值。',
                          )}
                        </div>
                      )}
                      {!product.specs.length && (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={t(
                            'product.emptySpecs',
                            '暂无结构化规格',
                          )}
                        />
                      )}
                      {product.specs.map((spec) => {
                        const unit = units.data?.find((item) =>
                          sameId(item.id, spec.unitId),
                        );
                        return (
                          <section
                            className={`grid gap-2 border-b py-3 last:border-b-0 ${styles.divider}`}
                            key={spec.id}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="m-0 flex items-center gap-2 text-[15px] font-semibold">
                                {spec.name}
                                <ProductCount>
                                  {spec.valueType === 'TEXT'
                                    ? t('product.textType', '文本')
                                    : t('product.numberType', '数值')}
                                  {unit && ` · ${unit.name}`}
                                </ProductCount>
                              </h3>
                              {canEdit && (
                                <div className={styles.recordActions}>
                                  <Button
                                    type="link"
                                    className={styles.recordAction}
                                    onClick={() =>
                                      setEditor({ type: 'spec', spec })
                                    }
                                  >
                                    {t('product.editSpec', '编辑维度')}
                                  </Button>
                                  <Button
                                    type="link"
                                    className={styles.recordAction}
                                    onClick={() =>
                                      setEditor({ type: 'value', spec })
                                    }
                                  >
                                    {t('product.addValue', '新增候选值')}
                                  </Button>
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {spec.values.map((value) => {
                                const label = String(
                                  value.textValue ?? value.numberValue,
                                );
                                const locked = specUsed(value);
                                return canEdit ? (
                                  <Button
                                    key={value.id}
                                    size="small"
                                    icon={locked ? <LockOutlined /> : undefined}
                                    iconPlacement="end"
                                    aria-label={`${t('product.editValue', '编辑候选值')} ${spec.name} ${label}`}
                                    onClick={() =>
                                      setEditor({ type: 'value', spec, value })
                                    }
                                  >
                                    {label}
                                  </Button>
                                ) : (
                                  <ProductCount key={value.id}>
                                    {label}
                                  </ProductCount>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  ),
                },
              ]}
            />
          </div>
          {editor && (
            <EditModal
              editor={editor}
              product={product}
              categories={categories.data ?? []}
              units={units.data ?? []}
              onClose={() => {
                setEditor(undefined);
                void refresh();
              }}
              onSaved={refresh}
            />
          )}
          {addSkus && (
            <AddSkusModal
              product={product}
              units={units.data ?? []}
              onClose={() => {
                setAddSkus(false);
                void refresh();
              }}
              onSaved={refresh}
            />
          )}
        </>
      )}
    </WorkspacePage>
  );
}
