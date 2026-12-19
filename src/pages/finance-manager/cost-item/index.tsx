import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess, useIntl } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Select } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  Field,
  GridTable,
  Paginator,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  changeCostItemStatus,
  createCostItem,
  listCostItems,
  updateCostItem,
} from '@/services/finance/costItem';
import { accountStatusKey, useFinanceText } from '../shared';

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
      <section className={`${styles.panel} ${styles.quoteList}`}>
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
          <Select
            aria-label={f('status')}
            className="w-[130px]"
            allowClear
            placeholder={f('allStatuses')}
            value={status}
            options={(['ENABLED', 'DISABLED'] as const).map((value) => ({
              value,
              label: f(accountStatusKey(value)),
            }))}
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
        {query.data?.records.length ? (
          <>
            <GridTable
              minimum={760}
              headers={[
                f('costItemName'),
                f('description'),
                f('source'),
                f('status'),
                f('actions'),
              ]}
            >
              {query.data.records.map((item) => (
                <tr key={String(item.id)}>
                  <td>
                    <strong>{item.name}</strong>
                    {item.source === 'PURCHASE' && (
                      <div className={styles.muted}>{f('systemHint')}</div>
                    )}
                  </td>
                  <td>{item.description || '—'}</td>
                  <td>
                    {f(
                      item.source === 'PURCHASE'
                        ? 'sourcePurchase'
                        : 'sourceManual',
                    )}
                  </td>
                  <td>
                    <span
                      className={
                        item.status === 'ENABLED'
                          ? 'text-green-600'
                          : styles.muted
                      }
                    >
                      {f(accountStatusKey(item.status))}
                    </span>
                  </td>
                  <td>
                    <div className={styles.templateActions}>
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
                              {f(
                                item.status === 'ENABLED'
                                  ? 'disable'
                                  : 'enable',
                              )}
                            </Button>
                          )}
                        </>
                      ) : (
                        <span className={styles.muted}>{f('readonly')}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </GridTable>
            <footer className={styles.templatePager}>
              <span className={styles.muted}>
                {f('recordCount', { count: query.data.total })}
              </span>
              <Paginator
                page={page}
                total={query.data.total}
                onChange={setPage}
              />
            </footer>
          </>
        ) : query.data ? (
          <p className={`${styles.muted} px-4 py-10 text-center`}>
            {f('costItemsEmpty')}
          </p>
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        )}
      </section>
      {editing !== undefined && (
        <CostItemModal
          item={editing}
          onCancel={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            client.invalidateQueries({ queryKey: ['cost-items'] });
            client.invalidateQueries({ queryKey: ['cost-item-options'] });
          }}
        />
      )}
    </WorkspacePage>
  );
}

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
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [error, setError] = useState<string>();
  const mutation = useMutation({
    mutationFn: () => {
      const values: Finance.CostItemInput = {
        name: name.trim(),
        description: description.trim() || null,
      };
      return item
        ? updateCostItem({ ...values, id: item.id, version: item.version })
        : createCostItem(values);
    },
    onSuccess: () => {
      message.success(f('saved'));
      onSaved();
    },
    onError: (cause) => setError(errorMessage(cause, f('actionFailed'))),
  });
  return (
    <Modal
      open
      width={520}
      title={item ? f('editCostItem') : f('newCostItem')}
      onCancel={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel}>{f('cancel')}</Button>
          <Button
            type="primary"
            loading={mutation.isPending}
            onClick={() => {
              if (!name.trim()) {
                setError(f('nameRequired'));
                return;
              }
              mutation.mutate();
            }}
          >
            {f('save')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <div className={styles.fields}>
          <div className="col-span-2">
            <Field label={f('costItemName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              )}
            </Field>
          </div>
          <div className="col-span-2">
            <Field label={f('description')}>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={3}
                  maxLength={512}
                  value={description ?? ''}
                  onChange={(event) => setDescription(event.target.value)}
                />
              )}
            </Field>
          </div>
        </div>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
