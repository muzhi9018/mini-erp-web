import { DownOutlined, FolderOutlined, PlusOutlined } from '@ant-design/icons';
import {
  ProFormDigit,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { history, useAccess } from '@umijs/max';
import { App, Button, Empty, Modal, Popconfirm, Spin, Tree } from 'antd';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '@/services/product/category';
import { listProducts } from '@/services/product/product';
import { useStyles } from '../index.style';
import { LoadError, ProductRecordModal, useRestoreFocus } from '../shared';
import { categoryOptions, flattenCategories, sameId } from '../utils';

type CategoryFormValues = {
  parent?: string;
  code: string;
  name: string;
  sortOrder?: number;
  remark?: string;
};

type CategoryViewSnapshot = {
  selected?: string;
  collapsedIds: string[];
  scrollY: number;
};

let savedCategoryView: CategoryViewSnapshot | undefined;

function BlockedDeleteModal({
  name,
  onClose,
}: {
  name: string;
  onClose: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  useRestoreFocus();
  return (
    <Modal
      open
      width={520}
      title={t('product.category.inUse', '此分类仍在使用')}
      onCancel={onClose}
      footer={
        <Button onClick={onClose}>
          {t('product.category.gotIt', '知道了')}
        </Button>
      }
    >
      <div className={styles.warn}>
        {t(
          'product.category.inUseDetail',
          '“{name}”下仍有子分类或商品，请先处理关联记录。',
          { name },
        )}
      </div>
    </Modal>
  );
}

export default function ProductCategories() {
  const t = useI18n();
  const { hasPermission } = useAccess();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  const canQuery = hasPermission('product-manager:product-category:query');
  const query = useQuery({
    queryKey: ['productCategories'],
    queryFn: listCategories,
    enabled: canQuery,
  });
  const restoredRef = useRef<CategoryViewSnapshot | undefined>(
    savedCategoryView,
  );
  if (savedCategoryView) savedCategoryView = undefined;
  const restored = restoredRef.current;

  const [selected, setSelected] = useState<string | undefined>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(
      'categoryId',
    );
    return fromUrl || restored?.selected || undefined;
  });
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(
    () => new Set(restored?.collapsedIds ?? []),
  );
  const [editor, setEditor] = useState<{
    category?: Product.Category;
    parent?: Product.Category;
  }>();
  const [blockedName, setBlockedName] = useState<string>();
  const deletingRef = useRef(false);
  const scrollRestoredRef = useRef(false);

  const flat = flattenCategories(query.data ?? []);
  const current =
    flat.find((item) => sameId(item.category.id, selected)) ?? flat[0];
  const expandableKeys = flat
    .filter(({ category }) => Boolean(category.children?.length))
    .map(({ category }) => String(category.id));
  const expandedKeys = expandableKeys.filter((key) => !collapsedIds.has(key));

  useEffect(() => {
    if (scrollRestoredRef.current || !flat.length) return;
    scrollRestoredRef.current = true;
    const targetScrollY = restoredRef.current?.scrollY ?? 0;
    if (targetScrollY > 0) {
      window.requestAnimationFrame(() => window.scrollTo(0, targetScrollY));
    }
  }, [flat.length]);

  const syncSelectedUrl = (id?: string) => {
    if (typeof history.replace !== 'function') return;
    history.replace(
      id
        ? `${window.location.pathname}?categoryId=${encodeURIComponent(id)}`
        : window.location.pathname,
    );
  };

  const productCounts = useQueries({
    queries: flat.map(({ category }) => {
      const params = { pageNum: 1, pageSize: 1, categoryId: category.id };
      return {
        queryKey: ['products', params],
        queryFn: () => listProducts(params),
        enabled: hasPermission('product-manager:product:query'),
      };
    }),
  });
  const productCount = productCounts[flat.indexOf(current)];
  const countsById = new Map(
    flat.map(({ category }, index) => [
      String(category.id),
      productCounts[index]?.data?.total,
    ]),
  );

  const reload = async () => {
    await client.invalidateQueries({
      queryKey: ['productCategories'],
    });
    await client.invalidateQueries({
      queryKey: ['products'],
    });
    await client.invalidateQueries({
      queryKey: ['productDetail'],
    });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: CategoryFormValues) => {
      if (!editor) return undefined;
      const data = {
        name: values.name.trim(),
        sortOrder: values.sortOrder ?? 0,
        remark: values.remark?.trim() || null,
      };
      if (editor.category) {
        return updateCategory({ id: editor.category.id, ...data });
      }
      return createCategory({
        ...data,
        code: values.code.trim(),
        parentId: editor.parent?.id ?? 0,
      });
    },
    onSuccess: async (saved) => {
      const targetParentId = editor?.parent?.id;
      const isCreate = !editor?.category;
      message.success(t('product.saved', '保存成功'));
      setEditor(undefined);
      if (isCreate && targetParentId != null) {
        const parentKey = String(targetParentId);
        setCollapsedIds((previous) => {
          if (!previous.has(parentKey)) return previous;
          const next = new Set(previous);
          next.delete(parentKey);
          return next;
        });
      }
      await reload();
      if (saved?.id != null) {
        const nextId = String(saved.id);
        setSelected(nextId);
        syncSelectedUrl(nextId);
      }
    },
  });

  const openEditor = (category?: Product.Category, parent?: Product.Category) =>
    setEditor({ category, parent });

  const parentLabelForEditor = editor
    ? ((editor.parent
        ? (flat.find((item) => sameId(item.category.id, editor.parent?.id))
            ?.path ?? editor.parent.name)
        : editor.category
          ? flat.find((item) =>
              sameId(item.category.id, editor.category?.parentId),
            )?.path
          : undefined) ?? t('product.category.root', '顶级分类'))
    : t('product.category.root', '顶级分类');

  const targetParentId = editor
    ? (editor.category?.parentId ?? editor.parent?.id ?? 0)
    : 0;

  return (
    <WorkspacePage
      className={styles.productWorkspace}
      title={t('product.category.title', '商品分类')}
      subtitle={t('product.category.subtitle', '按三级以内的分类树组织商品。')}
      actions={
        hasPermission('product-manager:product-category:create') && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openEditor()}
          >
            {t('product.category.create', '新增顶级分类')}
          </Button>
        )
      }
    >
      {query.isError ? (
        <LoadError retry={() => void query.refetch()} />
      ) : (
        <Spin spinning={query.isPending}>
          <div className={styles.categoryLayout}>
            <section className={styles.panel}>
              <h2
                className={`m-0 border-b px-[17px] py-[15px] text-[19px] font-semibold ${styles.divider}`}
              >
                {t('product.category.tree', '分类树')}
              </h2>
              <div className="p-[9px]">
                {flat.length ? (
                  <Tree
                    className={styles.categoryTree}
                    treeData={categoryOptions(query.data ?? [])}
                    switcherIcon={<DownOutlined />}
                    titleRender={(node) => (
                      <span className="inline-flex items-start gap-[7px] leading-[1.45]">
                        <FolderOutlined className="mt-[3px] shrink-0" />
                        <span>
                          {node.title}
                          {countsById.get(String(node.key)) != null && (
                            <span
                              className={`ml-[6px] text-xs ${styles.muted}`}
                            >
                              {countsById.get(String(node.key))}
                            </span>
                          )}
                        </span>
                      </span>
                    )}
                    expandedKeys={expandedKeys}
                    onExpand={(keys) => {
                      const open = new Set(keys.map(String));
                      setCollapsedIds(
                        new Set(expandableKeys.filter((key) => !open.has(key))),
                      );
                    }}
                    blockNode
                    selectedKeys={current ? [String(current.category.id)] : []}
                    onSelect={(keys) => {
                      if (keys[0] != null) {
                        const next = String(keys[0]);
                        setSelected(next);
                        // 保留节点到地址，供查看分类商品后返回时恢复同一节点。
                        syncSelectedUrl(next);
                      }
                    }}
                  />
                ) : (
                  <Empty
                    description={t(
                      'product.category.empty',
                      '创建分类后即可组织商品档案。',
                    )}
                  />
                )}
              </div>
            </section>
            {current ? (
              <section
                className={`${styles.panel} ${styles.content} ${styles.categoryDetail}`}
              >
                <header className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="m-0 text-[19px] font-semibold wrap-anywhere">
                      {current.category.name}
                    </h2>
                    <p
                      className={`mt-1 mb-0 text-xs wrap-anywhere ${styles.muted}`}
                    >
                      {current.path}
                    </p>
                  </div>
                  <div className={styles.recordActions}>
                    {hasPermission(
                      'product-manager:product-category:create',
                    ) && (
                      <Button
                        type="link"
                        className={styles.recordAction}
                        disabled={current.depth >= 3}
                        onClick={() => openEditor(undefined, current.category)}
                      >
                        {t('product.category.addChild', '新增子分类')}
                      </Button>
                    )}
                    {hasPermission(
                      'product-manager:product-category:update',
                    ) && (
                      <Button
                        type="link"
                        className={styles.recordAction}
                        onClick={() => openEditor(current.category)}
                      >
                        {t('product.edit', '编辑')}
                      </Button>
                    )}
                  </div>
                </header>
                <dl className={styles.categoryMeta}>
                  {[
                    [
                      t('product.category.code', '分类编码'),
                      current.category.code,
                    ],
                    [
                      t('product.category.depth', '层级'),
                      t('product.category.depthValue', '{depth} 级', {
                        depth: current.depth,
                      }),
                    ],
                    [
                      t('product.sortOrder', '排序'),
                      current.category.sortOrder,
                    ],
                    [
                      t('product.category.children', '下级分类'),
                      t('product.category.childrenValue', '{count} 个', {
                        count: current.category.children?.length ?? 0,
                      }),
                    ],
                    ...(productCount?.data
                      ? [
                          [
                            t('product.category.productCount', '关联商品'),
                            t(
                              'product.category.productCountValue',
                              '{count} 款（含下级）',
                              {
                                count: productCount.data.total,
                              },
                            ),
                          ],
                        ]
                      : []),
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className={`mb-1 text-xs ${styles.muted}`}>
                        {label}
                      </dt>
                      <dd className="m-0 wrap-anywhere">{value}</dd>
                    </div>
                  ))}
                </dl>
                {current.depth === 3 && (
                  <div className={styles.note}>
                    {t(
                      'product.category.maxDepth',
                      '已达到第三级，可将商品直接归入此分类。',
                    )}
                  </div>
                )}
                <div>
                  <h3 className="m-0 mb-1 text-[15px] font-semibold">
                    {t('product.category.remark', '备注')}
                  </h3>
                  <p
                    className={`m-0 whitespace-pre-wrap wrap-anywhere text-xs ${styles.muted}`}
                  >
                    {current.category.remark ||
                      t('product.category.noRemark', '暂无备注')}
                  </p>
                </div>
                <div
                  className={styles.recordActions}
                  style={{ justifyContent: 'flex-start' }}
                >
                  {hasPermission('product-manager:product:query') && (
                    <Button
                      type="link"
                      className={styles.recordAction}
                      onClick={() => {
                        const targetId = String(current.category.id);
                        savedCategoryView = {
                          selected: targetId,
                          collapsedIds: Array.from(collapsedIds),
                          scrollY: window.scrollY,
                        };
                        syncSelectedUrl(targetId);
                        history.push(
                          `/product-manager/product?categoryId=${encodeURIComponent(targetId)}`,
                        );
                      }}
                    >
                      {t('product.category.viewProducts', '查看分类商品')}
                    </Button>
                  )}
                  {hasPermission('product-manager:product-category:delete') && (
                    <Popconfirm
                      disabled={Boolean(
                        current.category.children?.length ||
                          productCount?.data?.total,
                      )}
                      title={t('product.delete', '删除')}
                      description={t(
                        'product.category.deleteConfirm',
                        '确认删除分类“{name}”？存在下级分类或商品时无法删除。',
                        {
                          name: current.category.name,
                        },
                      )}
                      onConfirm={async () => {
                        if (deletingRef.current) return;
                        deletingRef.current = true;
                        const target = current.category;
                        try {
                          await deleteCategory(target.id);
                          const nextId =
                            target.parentId && !sameId(target.parentId, 0)
                              ? String(target.parentId)
                              : undefined;
                          await reload();
                          setSelected(nextId);
                          syncSelectedUrl(nextId);
                          message.success(t('product.deleted', '删除成功'));
                        } catch {
                          /* Global request handler reports errors. */
                        } finally {
                          deletingRef.current = false;
                        }
                      }}
                    >
                      <Button
                        danger
                        type="link"
                        className={styles.recordAction}
                        onClick={() => {
                          if (
                            current.category.children?.length ||
                            productCount?.data?.total
                          ) {
                            setBlockedName(current.category.name);
                          }
                        }}
                      >
                        {t('product.category.delete', '删除分类')}
                      </Button>
                    </Popconfirm>
                  )}
                </div>
              </section>
            ) : (
              <div className={`${styles.panel} ${styles.content}`}>
                <Empty
                  description={t(
                    'product.category.empty',
                    '创建分类后即可组织商品档案。',
                  )}
                />
              </div>
            )}
          </div>
        </Spin>
      )}
      {blockedName && (
        <BlockedDeleteModal
          name={blockedName}
          onClose={() => setBlockedName(undefined)}
        />
      )}
      {editor && (
        <ProductRecordModal<CategoryFormValues>
          title={
            editor.category
              ? t('product.category.edit', '编辑分类')
              : editor.parent
                ? t('product.category.addChild', '新增子分类')
                : t('product.category.create', '新增顶级分类')
          }
          saving={saveMutation.isPending}
          initialValues={{
            parent: parentLabelForEditor,
            code: editor.category?.code ?? '',
            name: editor.category?.name ?? '',
            sortOrder: editor.category?.sortOrder ?? 0,
            remark: editor.category?.remark ?? '',
          }}
          onClose={() => setEditor(undefined)}
          onSave={(values) => saveMutation.mutateAsync(values)}
        >
          <ProFormText
            name="parent"
            label={t('product.category.parent', '上级分类')}
            fieldProps={{ disabled: true }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormText
            name="code"
            label={t('product.category.code', '分类编码')}
            extra={
              editor.category
                ? t('product.category.codeFixed', '创建后固定。')
                : undefined
            }
            rules={[
              { required: true, whitespace: true },
              {
                max: 64,
                message: t(
                  'product.category.codeMaxLength',
                  '分类编码最多 64 个字符',
                ),
              },
            ]}
            fieldProps={{
              disabled: Boolean(editor.category) || saveMutation.isPending,
              maxLength: 64,
            }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormText
            name="name"
            label={t('product.category.name', '分类名称')}
            rules={[
              { required: true, whitespace: true },
              {
                max: 128,
                message: t(
                  'product.category.nameMaxLength',
                  '分类名称最多 128 个字符',
                ),
              },
              {
                validator: async (_: unknown, value: unknown) => {
                  const trimmed = String(value ?? '').trim();
                  if (!trimmed) return;
                  const duplicated = flat.some(
                    ({ category }) =>
                      sameId(category.parentId, targetParentId) &&
                      category.name.trim() === trimmed &&
                      !sameId(category.id, editor.category?.id),
                  );
                  if (duplicated) {
                    throw new Error(
                      t(
                        'product.category.duplicateName',
                        '同级分类已使用此名称。',
                      ),
                    );
                  }
                },
              },
            ]}
            fieldProps={{ maxLength: 128 }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormDigit
            name="sortOrder"
            label={t('product.sortOrder', '排序')}
            rules={[
              {
                validator: async (_: unknown, value: unknown) => {
                  if (value == null || value === '') return;
                  if (
                    typeof value !== 'number' ||
                    !Number.isInteger(value) ||
                    value < 0
                  ) {
                    throw new Error(
                      t(
                        'product.category.sortOrderInvalid',
                        '排序必须为非负整数',
                      ),
                    );
                  }
                },
              },
            ]}
            fieldProps={{
              min: 0,
              max: 2147483647,
              precision: 0,
            }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormTextArea
            name="remark"
            label={t('product.category.remark', '备注')}
            rules={[
              {
                max: 1000,
                message: t(
                  'product.category.remarkMaxLength',
                  '备注最多 1000 个字符',
                ),
              },
            ]}
            fieldProps={{ rows: 3, maxLength: 1000, showCount: true }}
            colProps={{ span: 24 }}
          />
        </ProductRecordModal>
      )}
    </WorkspacePage>
  );
}
