import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { ProFormDigit, ProFormText } from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button, Empty, Input, Popconfirm, Table } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import {
  createUnit,
  deleteUnit,
  listUnits,
  updateUnit,
} from '@/services/product/unit';
import { useStyles } from '../index.style';
import { LoadError, ProductRecordModal, useProductText } from '../shared';
export default function ProductUnits() {
  const t = useProductText();
  const { hasPermission } = useAccess();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  const canQuery = hasPermission('product-manager:product-unit:query');
  const query = useQuery({
    queryKey: ['productUnits'],
    queryFn: listUnits,
    enabled: canQuery,
  });
  const [keyword, setKeyword] = useState('');
  const [editor, setEditor] = useState<{
    unit?: Product.Unit;
  }>();
  const openEditor = (unit?: Product.Unit) => setEditor({ unit });
  const reload = async () => {
    await client.invalidateQueries({
      queryKey: ['productUnits'],
    });
    await client.invalidateQueries({
      queryKey: ['productDetail'],
    });
  };
  const saveMutation = useMutation({
    mutationFn: async (values: {
      name: string;
      code: string;
      sortOrder?: number;
    }) => {
      if (!editor) return;
      const data = {
        name: values.name.trim(),
        sortOrder: values.sortOrder ?? 0,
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
  const matches = (query.data ?? []).filter((unit) =>
    `${unit.code} ${unit.name}`
      .toLowerCase()
      .includes(keyword.trim().toLowerCase()),
  );
  return (
    <WorkspacePage
      title={t('unit.title')}
      subtitle={t('unit.subtitle')}
      actions={
        hasPermission('product-manager:product-unit:create') && (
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
          <div className={styles.filters}>
            <Input
              prefix={<SearchOutlined />}
              className={styles.searchBox}
              value={keyword}
              allowClear
              placeholder={t('unit.search')}
              aria-label={t('unit.search')}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <Table<Product.Unit>
            rowKey="id"
            loading={query.isPending}
            className={styles.table}
            dataSource={matches}
            pagination={false}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t('unit.empty')}
                />
              ),
            }}
            scroll={{
              x: 650,
            }}
            columns={[
              {
                title: t('unit.name'),
                dataIndex: 'name',
                render: (name) => <strong>{name}</strong>,
              },
              {
                title: t('unit.code'),
                dataIndex: 'code',
                render: (code) => <span className={styles.mono}>{code}</span>,
              },
              {
                title: t('sortOrder'),
                dataIndex: 'sortOrder',
              },
              {
                title: t('actions'),
                key: 'actions',
                align: 'right',
                render: (_, unit) => (
                  <div className={styles.recordActions}>
                    {hasPermission('product-manager:product-unit:update') && (
                      <Button
                        type="link"
                        className={styles.recordAction}
                        onClick={() => openEditor(unit)}
                      >
                        {t('edit')}
                      </Button>
                    )}
                    {hasPermission('product-manager:product-unit:delete') && (
                      <Popconfirm
                        title={t('delete')}
                        description={t('unit.deleteConfirm', {
                          name: unit.name,
                        })}
                        onConfirm={async () => {
                          try {
                            await deleteUnit(unit.id);
                            message.success(t('deleted'));
                            await reload();
                          } catch {
                            /* Global request handler reports errors. */
                          }
                        }}
                      >
                        <Button
                          type="link"
                          danger
                          className={styles.recordAction}
                        >
                          {t('delete')}
                        </Button>
                      </Popconfirm>
                    )}
                  </div>
                ),
              },
            ]}
          />
          <div role="status" className={`px-4 py-3 text-xs ${styles.muted}`}>
            {t('unit.total', { total: matches.length })}
          </div>
        </div>
      )}
      {editor && (
        <ProductRecordModal<{ name: string; code: string; sortOrder?: number }>
          title={t(editor.unit ? 'unit.edit' : 'unit.create')}
          saving={saveMutation.isPending}
          initialValues={{
            name: editor.unit?.name ?? '',
            code: editor.unit?.code ?? '',
            sortOrder: editor.unit?.sortOrder ?? 0,
          }}
          onClose={() => setEditor(undefined)}
          onSave={(values) => saveMutation.mutateAsync(values)}
        >
          <ProFormText
            name="name"
            label={t('unit.name')}
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 32 }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormText
            name="code"
            label={t('unit.code')}
            rules={[{ required: true, whitespace: true }]}
            extra={editor.unit ? t('codeFixed') : undefined}
            fieldProps={{
              maxLength: 32,
              disabled: Boolean(editor.unit) || saveMutation.isPending,
            }}
            colProps={{ xs: 24, sm: 12 }}
          />
          <ProFormDigit
            name="sortOrder"
            label={t('sortOrder')}
            fieldProps={{
              min: -2147483648,
              max: 2147483647,
              precision: 0,
            }}
            colProps={{ xs: 24, sm: 12 }}
          />
        </ProductRecordModal>
      )}
    </WorkspacePage>
  );
}
