import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { ProFormText } from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button, Empty, Input, type InputRef, Modal, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import {
  createUnit,
  deleteUnit,
  listUnits,
  updateUnit,
} from '@/services/product/unit';
import { useStyles } from '../index.style';
import {
  LoadError,
  ProductRecordModal,
  useProductText,
  useRestoreFocus,
} from '../shared';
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
  const t = useProductText();
  const { styles } = useStyles();
  useRestoreFocus();
  return (
    <Modal
      open
      width={520}
      title={t('unit.inUseTitle')}
      destroyOnHidden
      mask={{ closable: false }}
      onCancel={onClose}
      footer={<Button onClick={onClose}>{t('unit.gotIt')}</Button>}
    >
      <div className={styles.warn}>
        {t('unit.inUseDetail', {
          name: unit.name,
          sku: counts.sku,
          spec: counts.spec,
        })}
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
  const t = useProductText();
  useRestoreFocus(fallbackFocus);
  return (
    <Modal
      open
      width={520}
      title={t('unit.deleteTitle')}
      destroyOnHidden
      closable={!deleting}
      keyboard={!deleting}
      mask={{ closable: false }}
      okText={t('unit.confirmDelete')}
      cancelText={t('cancel')}
      okButtonProps={{ danger: true, loading: deleting, disabled: deleting }}
      cancelButtonProps={{ disabled: deleting }}
      onCancel={() => {
        if (!deleting) onClose();
      }}
      onOk={onConfirm}
    >
      <p className="m-0">
        {t(
          hasKnownZeroCounts
            ? 'unit.deleteConfirm'
            : 'unit.deleteConfirmUnknown',
          { name: unit.name },
        )}
      </p>
    </Modal>
  );
}

export default function ProductUnits() {
  const t = useProductText();
  const { hasPermission } = useAccess();
  const { styles } = useStyles();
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
      message.success(t('saved'));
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
      message.success(t('deleted'));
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
  const normalizedKeyword = keyword.trim().toLowerCase();
  const matches = allUnits.filter((unit) => {
    if (!normalizedKeyword) return true;
    return (
      unit.name.toLowerCase().includes(normalizedKeyword) ||
      unit.code.toLowerCase().includes(normalizedKeyword)
    );
  });

  const columns: ColumnsType<Product.Unit> = [
    {
      title: t('unit.name'),
      dataIndex: 'name',
      render: (name: string) => (
        <strong className="unit-name-cell">{name}</strong>
      ),
    },
    {
      title: t('unit.codeColumn'),
      dataIndex: 'code',
      render: (code: string) => (
        <span className={`${styles.mono} unit-code-cell`}>{code}</span>
      ),
    },
    {
      title: t('sortOrder'),
      dataIndex: 'sortOrder',
      className: 'unit-sort-cell',
      render: (value: number) => <span className="tabular-nums">{value}</span>,
    },
    {
      title: t('unit.usage'),
      key: 'usage',
      className: 'unit-usage-col unit-usage-cell',
      render: (_, unit) => {
        const counts = getUsageCounts(unit);
        if (counts) {
          return (
            <span className="tabular-nums">
              {t('unit.usageCount', { sku: counts.sku, spec: counts.spec })}
            </span>
          );
        }
        return (
          <span className={styles.muted} title={t('unit.usageHint')}>
            {t('unit.usageUnavailable')}
          </span>
        );
      },
    },
    ...(canUpdate || canDelete
      ? [
          {
            title: t('actions'),
            key: 'actions',
            align: 'right' as const,
            render: (_: unknown, unit: Product.Unit) => (
              <div className={styles.recordActions}>
                {canUpdate && (
                  <Button
                    type="link"
                    className={styles.recordAction}
                    aria-label={t('unit.editActionLabel', { name: unit.name })}
                    onClick={() => openEditor(unit)}
                  >
                    {t('edit')}
                  </Button>
                )}
                {canDelete && (
                  <Button
                    type="link"
                    danger
                    className={styles.recordAction}
                    aria-label={t('unit.deleteActionLabel', {
                      name: unit.name,
                    })}
                    onClick={() => handleRequestDelete(unit)}
                  >
                    {t('delete')}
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
      title={t('unit.title')}
      subtitle={t('unit.subtitle')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openEditor()}
          >
            {t('unit.create')}
          </Button>
        )
      }
    >
      {query.isError ? (
        <LoadError retry={() => void query.refetch()} />
      ) : (
        <div className={styles.panel}>
          <div className={styles.unitFilters}>
            <Input
              ref={searchRef}
              prefix={<SearchOutlined />}
              className={styles.searchBox}
              value={keyword}
              allowClear
              placeholder={t('unit.search')}
              aria-label={t('unit.search')}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          {showEmptyPanel ? (
            <div className={styles.unitEmpty}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  normalizedKeyword ? t('unit.empty') : t('unit.emptyList')
                }
              />
            </div>
          ) : (
            <Table<Product.Unit>
              rowKey="id"
              loading={query.isLoading}
              className={`${styles.table} ${styles.unitTable}`}
              dataSource={matches}
              pagination={false}
              columns={columns}
            />
          )}
          <div role="status" className={styles.unitFooter}>
            {t('unit.total', { total: matches.length })}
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
          title={t(editor.unit ? 'unit.edit' : 'unit.createModal')}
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
            label={t('unit.name')}
            rules={[
              { required: true, whitespace: true },
              {
                validator: async (_: unknown, value: unknown) => {
                  const trimmed = String(value ?? '').trim();
                  if (!trimmed) return;
                  if ([...trimmed].length > 32) {
                    throw new Error(t('unit.nameMaxLength'));
                  }
                  const duplicated = allUnits.some(
                    (item) =>
                      item.name.trim() === trimmed &&
                      !sameId(item.id, editor.unit?.id),
                  );
                  if (duplicated) {
                    throw new Error(t('unit.duplicateName', { name: trimmed }));
                  }
                },
              },
            ]}
            fieldProps={{ maxLength: 32 }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormText
            name="code"
            label={t('unit.code')}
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
                          throw new Error(t('unit.codeMaxLength'));
                        }
                        const duplicated = allUnits.some(
                          (item) => item.code.trim() === trimmed,
                        );
                        if (duplicated) {
                          throw new Error(
                            t('unit.duplicateCode', { code: trimmed }),
                          );
                        }
                      },
                    },
                  ]
            }
            extra={editor.unit ? t('codeFixed') : undefined}
            fieldProps={{
              maxLength: 32,
              disabled: Boolean(editor.unit) || saveMutation.isPending,
            }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormText
            name="sortOrder"
            label={t('sortOrder')}
            rules={[
              {
                validator: async (_: unknown, value: unknown) => {
                  const raw = String(value ?? '').trim();
                  if (!raw) return;
                  if (!/^\d+$/.test(raw) || Number(raw) > MAX_SORT_ORDER) {
                    throw new Error(t('unit.sortOrderInvalid'));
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
