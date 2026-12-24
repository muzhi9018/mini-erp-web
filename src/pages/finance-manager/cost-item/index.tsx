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
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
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
  FinanceStatusText,
  FinanceTableEmpty,
  useFinanceText,
} from '../shared';

export default function CostItems() {
  const f = useFinanceText();
  const intl = useIntl();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const scopeKey = useFinanceScopeKey();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Finance.Status>();
  const [applied, setApplied] = useState<{
    name?: string;
    status?: Finance.Status;
  }>({});
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Finance.CostItem | null>();
  const canCreate = hasPermission('finance-manager:cost-item:create');
  const canUpdate = hasPermission('finance-manager:cost-item:update');
  // shortcut: 后端仍校验 :change-status，统一为 :status 后才能完成启停联调。
  const canStatus = hasPermission('finance-manager:cost-item:change-status');
  const params: Finance.CostItemQuery = {
    pageNum: page,
    pageSize: 15,
    ...applied,
  };
  const query = useQuery({
    queryKey: ['cost-items', scopeKey, params, intl.locale],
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
    setApplied({});
    setPage(1);
  };
  const applyQuery = () => {
    setApplied({
      name: name.trim() || undefined,
      status,
    });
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
      render: (_, item) => (
        <>
          {item.description ||
            (item.source === 'PURCHASE' ? f('sourcePurchaseDescription') : '—')}
          <div className={styles.muted}>
            {f('sourceInline', {
              source: f(
                item.source === 'PURCHASE' ? 'sourcePurchase' : 'sourceManual',
              ),
            })}
          </div>
        </>
      ),
    },
    {
      title: f('status'),
      dataIndex: 'status',
      key: 'status',
      render: (_, item) => (
        <>
          <FinanceStatusText status={item.status} />
          {item.status === 'DISABLED' && (
            <div className={styles.muted}>{f('disabledReason')}</div>
          )}
        </>
      ),
    },
    ...(canUpdate || canStatus
      ? [
          {
            title: f('actions'),
            key: 'actions',
            valueType: 'option' as const,
            render: (_: unknown, item: Finance.CostItem) => (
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
                                  item.status === 'ENABLED'
                                    ? 'DISABLED'
                                    : 'ENABLED',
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
        ]
      : []),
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
      <div className={`${styles.groupHint} !mb-0`} role="note">
        {f('costItemsHint')}
      </div>
      <section className={`${styles.panel} ${styles.listRows}`}>
        <form
          className={`${styles.queryFilters} ${styles.evenFirst}`}
          onSubmit={(event) => {
            event.preventDefault();
            applyQuery();
          }}
        >
          <div className="erp-query-field">
            <span>{f('costItemSearchLabel')}</span>
            <Input
              aria-label={f('findCostItem')}
              placeholder={f('findCostItem')}
              allowClear
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{f('status')}</span>
            <Select
              aria-label={f('status')}
              allowClear
              placeholder={f('allStatuses')}
              value={status}
              options={(['ENABLED', 'DISABLED'] as const).map((value) => ({
                value,
                label: f(value === 'ENABLED' ? 'enabled' : 'disabled'),
              }))}
              onChange={setStatus}
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {f('query')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {f('reset')}
            </Button>
          </div>
        </form>
        <p
          className={`${styles.muted} border-b border-[var(--ant-color-border-secondary)] px-5 pb-3 text-xs`}
        >
          {f('descriptionSearchGap')}
        </p>
        <ProTable<Finance.CostItem>
          className={styles.protoProTable}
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
