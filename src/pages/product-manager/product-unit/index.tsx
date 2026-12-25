import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  type ProColumns,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button, Empty, Input, type InputRef, Modal } from 'antd';
import { useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles as useWorkspaceStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import {
  createUnit,
  deleteUnit,
  listUnits,
  updateUnit,
} from '@/services/product/unit';
import { useStyles } from '../index.style';
import { LoadError, ProductRecordModal, useRestoreFocus } from '../shared';
import { sameId } from '../utils';

type UnitFormValues = {
  name: string;
  code: string;
  sortOrder?: string | number;
};

type UnitUsageCounts = {
  sku: number;
  spec: number;
};

const MAX_SORT_ORDER = 2147483647;

function getUsageCounts(unit: Product.Unit): UnitUsageCounts | null {
  if (typeof unit.skuCount === 'number' && typeof unit.specCount === 'number') {
    return { sku: unit.skuCount, spec: unit.specCount };
  }
  return null;
}

function BlockedUnitDeleteModal({
  unit,
  counts,
  onClose,
}: {
  unit: Product.Unit;
  counts: UnitUsageCounts;
  onClose: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  useRestoreFocus();
  return (
    <Modal
      open
      width={520}
      title={t('product.unit.inUseTitle', '此单位仍在使用')}
      destroyOnHidden
      mask={{ closable: false }}
      onCancel={onClose}
      footer={
        <Button onClick={onClose}>{t('product.unit.gotIt', '知道了')}</Button>
      }
    >
      <div className={styles.warn}>
        {t(
          'product.unit.inUseDetail',
          '「{name}」被 {sku} 条 SKU 和 {spec} 个规格引用。',
          {
            name: unit.name,
            sku: counts.sku,
            spec: counts.spec,
          },
        )}
      </div>
    </Modal>
  );
}

function ConfirmUnitDeleteModal({
  unit,
  hasKnownZeroCounts,
  deleting,
  fallbackFocus,
  onClose,
  onConfirm,
}: {
  unit: Product.Unit;
  hasKnownZeroCounts: boolean;
  deleting: boolean;
  fallbackFocus: () => HTMLElement | null | undefined;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const t = useI18n();
  useRestoreFocus(fallbackFocus);
  return (
    <Modal
      open
      width={520}
      title={t('product.unit.deleteTitle', '删除计量单位？')}
      destroyOnHidden
      closable={!deleting}
      keyboard={!deleting}
      mask={{ closable: false }}
      okText={t('product.unit.confirmDelete', '确认删除')}
      cancelText={t('product.cancel', '取消')}
      okButtonProps={{ danger: true, loading: deleting, disabled: deleting }}
      cancelButtonProps={{ disabled: deleting }}
      onCancel={() => {
        if (!deleting) onClose();
      }}
      onOk={onConfirm}
    >
      <p className="m-0">
        {hasKnownZeroCounts
          ? t('product.unit.deleteConfirm', '确认删除「{name}」？', {
              name: unit.name,
            })
          : t(
              'product.unit.deleteConfirmUnknown',
              '确认删除「{name}」？若已被 SKU 或规格引用，系统将拒绝删除。',
              { name: unit.name },
            )}
      </p>
    </Modal>
  );
}

export default function ProductUnits() {
  const t = useI18n();
  const { hasPermission } = useAccess();
  const { styles } = useStyles();
  const { styles: workspaceStyles } = useWorkspaceStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  const canQuery = hasPermission('product-manager:product-unit:query');
  const canCreate = hasPermission('product-manager:product-unit:create');
  const canUpdate = hasPermission('product-manager:product-unit:update');
  const canDelete = hasPermission('product-manager:product-unit:delete');

  const query = useQuery({
    queryKey: ['productUnits'],
    queryFn: listUnits,
    enabled: canQuery,
  });

  const searchRef = useRef<InputRef>(null);
  const deletingRef = useRef(false);
  const [keyword, setKeyword] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [editor, setEditor] = useState<{
    unit?: Product.Unit;
  }>();
  const [deleteDialog, setDeleteDialog] = useState<
    | { kind: 'blocked'; unit: Product.Unit; counts: UnitUsageCounts }
    | { kind: 'confirm'; unit: Product.Unit; hasKnownZeroCounts: boolean }
  >();

  const openEditor = (unit?: Product.Unit) => setEditor({ unit });

  const reload = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['productUnits'] }),
      client.invalidateQueries({ queryKey: ['productDetail'] }),
      client.invalidateQueries({ queryKey: ['productSkus'] }),
      client.invalidateQueries({ queryKey: ['products'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: UnitFormValues) => {
      if (!editor) return;
      const rawSort = String(values.sortOrder ?? '').trim();
      const data = {
        name: values.name.trim(),
        sortOrder: rawSort ? Number(rawSort) : 0,
      };
      if (editor.unit) await updateUnit({ ...data, id: editor.unit.id });
      else await createUnit({ ...data, code: values.code.trim() });
    },
    onSuccess: async () => {
      message.success(t('product.saved', '保存成功'));
      setEditor(undefined);
      await reload();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (unit: Product.Unit) => {
      await deleteUnit(unit.id);
    },
    onSuccess: async () => {
      setDeleteDialog(undefined);
      message.success(t('product.deleted', '删除成功'));
      await reload();
    },
    onError: () => {
      // 删除被服务端拒绝时关闭确认窗并刷新列表，确保最新引用状态可见。
      setDeleteDialog(undefined);
      void client.invalidateQueries({ queryKey: ['productUnits'] });
    },
    onSettled: () => {
      deletingRef.current = false;
    },
  });

  const handleRequestDelete = (unit: Product.Unit) => {
    const counts = getUsageCounts(unit);
    if (counts && (counts.sku > 0 || counts.spec > 0)) {
      setDeleteDialog({ kind: 'blocked', unit, counts });
      return;
    }
    setDeleteDialog({
      kind: 'confirm',
      unit,
      hasKnownZeroCounts: counts !== null,
    });
  };

  const handleConfirmDelete = () => {
    if (deleteDialog?.kind !== 'confirm' || deletingRef.current) return;
    deletingRef.current = true;
    deleteMutation.mutate(deleteDialog.unit);
  };

  const allUnits = [...(query.data ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );
  const normalizedKeyword = appliedKeyword.trim().toLowerCase();
  const matches = allUnits.filter((unit) => {
    if (!normalizedKeyword) return true;
    return (
      unit.name.toLowerCase().includes(normalizedKeyword) ||
      unit.code.toLowerCase().includes(normalizedKeyword)
    );
  });

  const columns: ProColumns<Product.Unit>[] = [
    {
      title: t('product.unit.name', '单位名称'),
      dataIndex: 'name',
      render: (_, unit) => (
        <strong className="unit-name-cell">{unit.name}</strong>
      ),
    },
    {
      title: t('product.unit.codeColumn', '编码'),
      dataIndex: 'code',
      render: (_, unit) => (
        <span className={`${styles.mono} unit-code-cell`}>{unit.code}</span>
      ),
    },
    {
      title: t('product.sortOrder', '排序'),
      dataIndex: 'sortOrder',
      className: 'unit-sort-cell',
      render: (_, unit) => (
        <span className="tabular-nums">{unit.sortOrder}</span>
      ),
    },
    {
      title: t('product.unit.usage', '使用情况'),
      key: 'usage',
      className: 'unit-usage-col unit-usage-cell',
      render: (_, unit) => {
        const counts = getUsageCounts(unit);
        if (counts) {
          return (
            <span className="tabular-nums">
              {t('product.unit.usageCount', '{sku} 条 SKU · {spec} 个规格', {
                sku: counts.sku,
                spec: counts.spec,
              })}
            </span>
          );
        }
        return (
          <span
            className={styles.muted}
            title={t(
              'product.unit.usageHint',
              '暂未同步使用统计，删除时仍会校验是否已被 SKU 或规格引用。',
            )}
          >
            {t('product.unit.usageUnavailable', '暂不可用')}
          </span>
        );
      },
    },
    ...(canUpdate || canDelete
      ? [
          {
            title: t('product.actions', '操作'),
            key: 'actions',
            align: 'right' as const,
            render: (_: unknown, unit: Product.Unit) => (
              <div className={styles.recordActions}>
                {canUpdate && (
                  <Button
                    type="link"
                    className={styles.recordAction}
                    aria-label={t(
                      'product.unit.editActionLabel',
                      '编辑单位 {name}',
                      { name: unit.name },
                    )}
                    onClick={() => openEditor(unit)}
                  >
                    {t('product.edit', '编辑')}
                  </Button>
                )}
                {canDelete && (
                  <Button
                    type="link"
                    danger
                    className={styles.recordAction}
                    aria-label={t(
                      'product.unit.deleteActionLabel',
                      '删除单位 {name}',
                      {
                        name: unit.name,
                      },
                    )}
                    onClick={() => handleRequestDelete(unit)}
                  >
                    {t('product.delete', '删除')}
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const showEmptyPanel = !query.isLoading && matches.length === 0;

  return (
    <WorkspacePage
      className={styles.productWorkspace}
      title={t('product.unit.title', '计量单位')}
      subtitle={t('product.unit.subtitle', '维护 SKU 和数值规格使用的单位。')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openEditor()}
          >
            {t('product.unit.create', '新增单位')}
          </Button>
        )
      }
    >
      {query.isError ? (
        <LoadError retry={() => void query.refetch()} />
      ) : (
        <div className={styles.panel}>
          <form
            className={workspaceStyles.queryFilters}
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedKeyword(keyword);
            }}
          >
            <div className="erp-query-field">
              <span>{t('list.unitKeyword', '单位名称 / 编码')}</span>
              <Input
                ref={searchRef}
                prefix={<SearchOutlined />}
                value={keyword}
                allowClear
                placeholder={t('product.unit.search', '搜索单位名称或编码')}
                aria-label={t('product.unit.search', '搜索单位名称或编码')}
                onChange={(event) => setKeyword(event.target.value)}
              />
            </div>
            <div className="erp-query-actions">
              <Button type="primary" htmlType="submit">
                {t('list.query', '查询')}
              </Button>
              <Button
                htmlType="button"
                onClick={() => {
                  setKeyword('');
                  setAppliedKeyword('');
                }}
              >
                {t('list.reset', '重置')}
              </Button>
            </div>
          </form>
          {showEmptyPanel ? (
            <div className={styles.unitEmpty}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  normalizedKeyword
                    ? t('product.unit.empty', '没有匹配单位')
                    : t('product.unit.emptyList', '暂无计量单位')
                }
              />
            </div>
          ) : (
            <ProTable<Product.Unit>
              rowKey="id"
              search={false}
              options={false}
              dateFormatter="string"
              toolBarRender={false}
              cardProps={false}
              loading={query.isLoading}
              className={`${styles.table} ${styles.unitTable}`}
              dataSource={matches}
              pagination={false}
              columns={columns}
            />
          )}
          <div role="status" className={styles.unitFooter}>
            {t('product.unit.total', '共 {total} 个单位', {
              total: matches.length,
            })}
          </div>
        </div>
      )}
      {deleteDialog?.kind === 'blocked' && (
        <BlockedUnitDeleteModal
          unit={deleteDialog.unit}
          counts={deleteDialog.counts}
          onClose={() => setDeleteDialog(undefined)}
        />
      )}
      {deleteDialog?.kind === 'confirm' && (
        <ConfirmUnitDeleteModal
          unit={deleteDialog.unit}
          hasKnownZeroCounts={deleteDialog.hasKnownZeroCounts}
          deleting={deleteMutation.isPending}
          fallbackFocus={() => searchRef.current?.input}
          onClose={() => setDeleteDialog(undefined)}
          onConfirm={handleConfirmDelete}
        />
      )}
      {editor && (
        <ProductRecordModal<UnitFormValues>
          title={
            editor.unit
              ? t('product.unit.edit', '编辑计量单位')
              : t('product.unit.createModal', '新增计量单位')
          }
          saving={saveMutation.isPending}
          initialValues={{
            name: editor.unit?.name ?? '',
            code: editor.unit?.code ?? '',
            sortOrder: String(editor.unit?.sortOrder ?? 0),
          }}
          onClose={() => setEditor(undefined)}
          onSave={(values) => saveMutation.mutateAsync(values)}
        >
          <ProFormText
            name="name"
            label={t('product.unit.name', '单位名称')}
            rules={[
              { required: true, whitespace: true },
              {
                validator: async (_: unknown, value: unknown) => {
                  const trimmed = String(value ?? '').trim();
                  if (!trimmed) return;
                  if ([...trimmed].length > 32) {
                    throw new Error(
                      t('product.unit.nameMaxLength', '单位名称最多 32 个字符'),
                    );
                  }
                  const duplicated = allUnits.some(
                    (item) =>
                      item.name.trim() === trimmed &&
                      !sameId(item.id, editor.unit?.id),
                  );
                  if (duplicated) {
                    throw new Error(
                      t(
                        'product.unit.duplicateName',
                        '单位名称「{name}」已存在',
                        { name: trimmed },
                      ),
                    );
                  }
                },
              },
            ]}
            fieldProps={{ maxLength: 32 }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormText
            name="code"
            label={t('product.unit.code', '单位编码')}
            rules={
              editor.unit
                ? []
                : [
                    { required: true, whitespace: true },
                    {
                      validator: async (_: unknown, value: unknown) => {
                        const trimmed = String(value ?? '').trim();
                        if (!trimmed) return;
                        if ([...trimmed].length > 32) {
                          throw new Error(
                            t(
                              'product.unit.codeMaxLength',
                              '单位编码最多 32 个字符',
                            ),
                          );
                        }
                        const duplicated = allUnits.some(
                          (item) => item.code.trim() === trimmed,
                        );
                        if (duplicated) {
                          throw new Error(
                            t(
                              'product.unit.duplicateCode',
                              '单位编码「{code}」已存在',
                              { code: trimmed },
                            ),
                          );
                        }
                      },
                    },
                  ]
            }
            extra={
              editor.unit
                ? t('product.codeFixed', '编码创建后不可修改。')
                : undefined
            }
            fieldProps={{
              maxLength: 32,
              disabled: Boolean(editor.unit) || saveMutation.isPending,
            }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormText
            name="sortOrder"
            label={t('product.sortOrder', '排序')}
            rules={[
              {
                validator: async (_: unknown, value: unknown) => {
                  const raw = String(value ?? '').trim();
                  if (!raw) return;
                  if (!/^\d+$/.test(raw) || Number(raw) > MAX_SORT_ORDER) {
                    throw new Error(
                      t(
                        'product.unit.sortOrderInvalid',
                        '排序须为 0 至 2147483647 之间的整数',
                      ),
                    );
                  }
                },
              },
            ]}
            fieldProps={{
              inputMode: 'numeric',
              autoComplete: 'off',
            }}
            colProps={{ xs: 24, sm: 12 }}
          />
        </ProductRecordModal>
      )}
    </WorkspacePage>
  );
}
