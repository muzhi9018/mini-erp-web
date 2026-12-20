import { PlusOutlined } from '@ant-design/icons';
import {
  type ProColumns,
  ProFormText,
  ProFormTextArea,
  ProTable,
} from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess, useIntl } from '@umijs/max';
import { Alert, App, Button, Input, Select } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import {
  changeCostItemStatus,
  createCostItem,
  listCostItems,
  updateCostItem,
} from '@/services/finance/costItem';
import { errorMessage } from '@/utils/error';
import {
  createFinancePagination,
  FinanceRecordModalForm,
  FinanceStatusSelect,
  FinanceStatusText,
  FinanceTableEmpty,
  useFinanceText,
} from '../shared';

export default function CostItems() {
  const f = useFinanceText();
  const intl = useIntl();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Finance.Status>();
  const [source, setSource] = useState<Finance.CostSource>();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Finance.CostItem | null>();
  const canCreate = hasPermission('finance-manager:cost-item:create');
  const canUpdate = hasPermission('finance-manager:cost-item:update');
  // shortcut: 后端仍校验 :change-status，统一为 :status 后才能完成启停联调。
  const canStatus = hasPermission('finance-manager:cost-item:change-status');
  const params: Finance.CostItemQuery = {
    pageNum: page,
    pageSize: 15,
    name: name.trim() || undefined,
    status,
    source,
  };
  const query = useQuery({
    queryKey: ['cost-items', params, intl.locale],
    queryFn: () => listCostItems(params),
    retry: false,
  });
  const toggleMutation = useMutation({
    mutationFn: changeCostItemStatus,
    onSuccess: () => {
      message.success(f('statusUpdated'));
      client.invalidateQueries({ queryKey: ['cost-items'] });
      client.invalidateQueries({ queryKey: ['cost-item-options'] });
    },
    onError: (cause) => {
      message.error(errorMessage(cause, f('actionFailed')));
      client.invalidateQueries({ queryKey: ['cost-items'] });
    },
  });
  const reset = () => {
    setName('');
    setStatus(undefined);
    setSource(undefined);
    setPage(1);
  };
  const columns: ProColumns<Finance.CostItem>[] = [
    {
      title: f('costItemName'),
      dataIndex: 'name',
      key: 'name',
      render: (_, item) => (
        <>
          <strong>{item.name}</strong>
          {item.source === 'PURCHASE' && (
            <div className={styles.muted}>{f('systemHint')}</div>
          )}
        </>
      ),
    },
    {
      title: f('description'),
      dataIndex: 'description',
      key: 'description',
      render: (_, item) => item.description || '—',
    },
    {
      title: f('source'),
      dataIndex: 'source',
      key: 'source',
      render: (_, item) =>
        f(item.source === 'PURCHASE' ? 'sourcePurchase' : 'sourceManual'),
    },
    {
      title: f('status'),
      dataIndex: 'status',
      key: 'status',
      render: (_, item) => <FinanceStatusText status={item.status} />,
    },
    {
      title: f('actions'),
      key: 'actions',
      valueType: 'option',
      render: (_, item) => (
        <div className={styles.rowActions}>
          {item.source === 'MANUAL' ? (
            <>
              {canUpdate && (
                <Button
                  type="link"
                  size="small"
                  onClick={() => setEditing(item)}
                >
                  {f('edit')}
                </Button>
              )}
              {canStatus && (
                <Button
                  type="link"
                  size="small"
                  danger={item.status === 'ENABLED'}
                  onClick={() =>
                    modal.confirm({
                      title: f(
                        item.status === 'ENABLED'
                          ? 'disableTitle'
                          : 'enableTitle',
                      ),
                      content: f('statusHint'),
                      okText: f('confirm'),
                      cancelText: f('cancel'),
                      onOk: () =>
                        toggleMutation.mutate({
                          id: item.id,
                          version: item.version,
                          status:
                            item.status === 'ENABLED' ? 'DISABLED' : 'ENABLED',
                        }),
                    })
                  }
                >
                  {f(item.status === 'ENABLED' ? 'disable' : 'enable')}
                </Button>
              )}
            </>
          ) : (
            <span className={styles.muted}>{f('readonly')}</span>
          )}
        </div>
      ),
    },
  ];
  return (
    <WorkspacePage
      title={f('costItemsTitle')}
      subtitle={f('costItemsSubtitle')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setEditing(null)}
          >
            {f('newCostItem')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.listRows}`}>
        <div className={styles.filters}>
          <Input
            className={styles.search}
            aria-label={f('findCostItem')}
            placeholder={f('findCostItem')}
            allowClear
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label={f('source')}
            className="w-[160px]"
            allowClear
            placeholder={f('allSources')}
            value={source}
            options={(['MANUAL', 'PURCHASE'] as const).map((value) => ({
              value,
              label: f(
                value === 'PURCHASE' ? 'sourcePurchase' : 'sourceManual',
              ),
            }))}
            onChange={(value) => {
              setSource(value);
              setPage(1);
            }}
          />
          <FinanceStatusSelect
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <Button type="link" onClick={reset}>
            {f('reset')}
          </Button>
        </div>
        <Alert
          className="mx-4 mt-4"
          showIcon
          type="info"
          title={f('costItemsHint')}
        />
        <ProTable<Finance.CostItem>
          rowKey="id"
          columns={columns}
          dataSource={query.data?.records ?? []}
          loading={query.isFetching}
          options={false}
          dateFormatter="string"
          search={false}
          pagination={createFinancePagination({
            current: page,
            total: query.data?.total ?? 0,
            t: f,
            onChange: setPage,
          })}
          locale={{
            emptyText: (
              <FinanceTableEmpty
                error={query.error}
                retry={() => query.refetch()}
                empty={f('costItemsEmpty')}
              />
            ),
          }}
          scroll={{ x: 760 }}
        />
      </section>
      {editing !== undefined && (
        <CostItemModal
          key={editing ? `edit-${editing.id}` : 'create'}
          item={editing}
          onCancel={() => setEditing(undefined)}
          onSaved={() => {
            setEditing((current) =>
              current === editing ? undefined : current,
            );
            client.invalidateQueries({ queryKey: ['cost-items'] });
            client.invalidateQueries({ queryKey: ['cost-item-options'] });
          }}
        />
      )}
    </WorkspacePage>
  );
}

type CostItemFormValues = {
  name: string;
  description?: string;
};

function CostItemModal({
  item,
  onCancel,
  onSaved,
}: {
  item: Finance.CostItem | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { message } = App.useApp();
  const [error, setError] = useState<string>();
  const mutation = useMutation({
    mutationFn: (values: CostItemFormValues) => {
      const input: Finance.CostItemInput = {
        name: values.name.trim(),
        description: values.description?.trim() || null,
      };
      return item
        ? updateCostItem({ ...input, id: item.id, version: item.version })
        : createCostItem(input);
    },
    onSuccess: () => {
      message.success(f('saved'));
      onSaved();
    },
    onError: (cause) => setError(errorMessage(cause, f('actionFailed'))),
  });
  return (
    <FinanceRecordModalForm<CostItemFormValues>
      width={520}
      title={item ? f('editCostItem') : f('newCostItem')}
      saving={mutation.isPending}
      initialValues={{
        name: item?.name ?? '',
        description: item?.description ?? '',
      }}
      onClose={onCancel}
      onSave={(values) => {
        setError(undefined);
        return mutation.mutateAsync(values);
      }}
    >
      <ProFormText
        name="name"
        label={f('costItemName')}
        rules={[
          { required: true, whitespace: true, message: f('nameRequired') },
        ]}
        fieldProps={{ maxLength: 128 }}
      />
      <ProFormTextArea
        name="description"
        label={f('description')}
        fieldProps={{ maxLength: 512, rows: 3 }}
      />
      {error && <Alert showIcon type="error" title={error} />}
    </FinanceRecordModalForm>
  );
}
