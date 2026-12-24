import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button, Form, Input, Tooltip } from 'antd';
import { useEffect, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { isVersionConflict } from '@/pages/finance-manager/shared';
import {
  changeSupplierStatus,
  listSuppliers,
} from '@/services/purchase/supplier';
import { errorMessage } from '@/utils/error';
import { cleanInput } from '@/utils/string';
import { SupplierStatusTag, usePurchaseText } from '../shared/ui';
import { useSupplierStyles } from './index.style';
import SupplierFormModal from './SupplierFormModal';

type SupplierFilterValues = {
  name?: string;
  contactName?: string;
};

export default function SuppliersPage() {
  const scopeKey = useUserScopeKey();
  return <SuppliersContent key={scopeKey} scopeKey={scopeKey} />;
}

function SuppliersContent({ scopeKey }: { scopeKey: string }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { styles: supStyles } = useSupplierStyles();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [filterForm] = Form.useForm<SupplierFilterValues>();

  const [applied, setApplied] = useState<SupplierFilterValues>({});
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Purchase.Supplier | null | undefined>(
    undefined,
  );

  // 供应商权限独立于采购单权限，按各自权限码控制。
  const canCreate = hasPermission('purchase-manager:supplier:create');
  const canUpdate = hasPermission('purchase-manager:supplier:update');
  const canStatus = hasPermission('purchase-manager:supplier:change-status');

  const queryParams: Purchase.SupplierQuery = {
    name: applied.name,
    contactName: applied.contactName,
    pageNum: page,
    pageSize: 15,
  };

  const query = useQuery({
    queryKey: ['suppliers', scopeKey, queryParams],
    queryFn: () => listSuppliers(queryParams),
    retry: false,
  });

  // 末页记录清空时自动回退至有效页码。
  useEffect(() => {
    if (query.isFetching || query.error || !query.data) return;
    const total = query.data.total ?? 0;
    const records = query.data.records ?? [];
    if (page > 1 && records.length === 0 && total > 0) {
      setPage(Math.max(1, Math.ceil(total / 15)));
    }
  }, [page, query.data, query.error, query.isFetching]);

  const statusMutation = useMutation({
    mutationFn: changeSupplierStatus,
    onSuccess: () => {
      message.success(p('supplierStatusUpdated'));
      client.invalidateQueries({ queryKey: ['suppliers'] });
      client.invalidateQueries({ queryKey: ['supplier-options'] });
    },
    onError: (cause) => {
      message.error(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
      );
      client.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });

  const hasFilter = Boolean(applied.name || applied.contactName);

  const resetFilters = () => {
    filterForm.resetFields();
    setPage(1);
    setApplied({});
  };

  const openStatusConfirm = (
    item: Purchase.Supplier,
    trigger: HTMLElement | null,
  ) => {
    if (statusMutation.isPending) return;
    const isDisabling = item.status === 'ENABLED';
    const hint = isDisabling
      ? p('supplierStatusConfirmHint')
      : p('supplierStatusConfirmEnableHint');
    modal.confirm({
      title: p(
        isDisabling
          ? 'supplierStatusConfirmDisable'
          : 'supplierStatusConfirmEnable',
        { name: item.name },
      ),
      content: (
        <div className={supStyles.confirmMeta}>
          <p className="m-0">{hint}</p>
          <dl className={supStyles.confirmMetaBox}>
            <div>
              <dt>{p('colSupplier')}</dt>
              <dd>{item.name}</dd>
            </div>
            <div>
              <dt>{p('supplierCurrentStatus')}</dt>
              <dd>
                <SupplierStatusTag status={item.status} />
              </dd>
            </div>
          </dl>
        </div>
      ),
      okText: p(
        isDisabling ? 'supplierConfirmDisableBtn' : 'supplierConfirmEnableBtn',
      ),
      cancelText: p('cancel'),
      okButtonProps: { danger: isDisabling },
      onOk: () =>
        statusMutation.mutateAsync({
          id: item.id,
          version: item.version,
          status: isDisabling ? 'DISABLED' : 'ENABLED',
        }),
      afterClose: () => {
        window.setTimeout(() => {
          const active = document.activeElement;
          if (
            trigger?.isConnected &&
            (!active ||
              active === document.body ||
              active === document.documentElement)
          ) {
            trigger.focus({ preventScroll: true });
          }
        }, 0);
      },
    });
  };

  const columns: ProColumns<Purchase.Supplier>[] = [
    {
      title: p('colSupplier'),
      dataIndex: 'name',
      key: 'name',
      search: false,
      render: (_, item) => (
        <div className={supStyles.supplierNameCell}>{item.name}</div>
      ),
    },
    {
      title: p('contactAndPhone'),
      key: 'contact',
      search: false,
      render: (_, item) => (
        <>
          <div className={supStyles.cellPrimary}>{item.contactName || '—'}</div>
          <div className={supStyles.cellSecondary}>
            {item.contactPhone || '—'}
          </div>
        </>
      ),
    },
    {
      title: p('bankInfo'),
      key: 'bank',
      search: false,
      render: (_, item) => (
        <>
          <div className={supStyles.cellPrimary}>{item.accountName || '—'}</div>
          <div className={supStyles.cellSecondary}>
            {item.bankName || '—'} ·{' '}
            <span className={supStyles.monoAccount}>
              {item.accountNo || '—'}
            </span>
          </div>
        </>
      ),
    },
    {
      title: p('status'),
      dataIndex: 'status',
      key: 'status',
      width: 96,
      search: false,
      render: (_, item) => <SupplierStatusTag status={item.status} />,
    },
    {
      title: p('actions'),
      key: 'actions',
      width: 136,
      valueType: 'option',
      search: false,
      render: (_, item) => (
        <div className={supStyles.rowActionsLeft}>
          {canUpdate && (
            <Button type="link" size="small" onClick={() => setEditing(item)}>
              {p('edit')}
            </Button>
          )}
          {canStatus && (
            <Tooltip
              title={p(
                item.status === 'ENABLED'
                  ? 'supplierStatusConfirmHint'
                  : 'supplierStatusConfirmEnableHint',
              )}
            >
              <Button
                type="link"
                size="small"
                danger={item.status === 'ENABLED'}
                disabled={statusMutation.isPending}
                onClick={(event) =>
                  openStatusConfirm(item, event.currentTarget)
                }
              >
                {p(item.status === 'ENABLED' ? 'disable' : 'enable')}
              </Button>
            </Tooltip>
          )}
          {!canUpdate && !canStatus && (
            <span className={styles.muted}>{p('readonly')}</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <WorkspacePage
      title={p('suppliersTitle')}
      subtitle={p('suppliersSubtitle')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setEditing(null)}
          >
            {p('newSupplier')}
          </Button>
        )
      }
    >
      <section className={supStyles.listPanel}>
        <Form<SupplierFilterValues>
          form={filterForm}
          layout="vertical"
          className={`${styles.queryFilters} ${supStyles.filterBar}`}
          onFinish={(values) => {
            setPage(1);
            setApplied({
              name: cleanInput(values.name),
              contactName: cleanInput(values.contactName),
            });
          }}
          onReset={() => {
            setPage(1);
            setApplied({});
          }}
        >
          <Form.Item name="name" label={p('supplierName')}>
            <Input
              allowClear
              aria-label={p('supplierName')}
              placeholder={p('supplierNamePlaceholder')}
            />
          </Form.Item>
          <Form.Item name="contactName" label={p('contactName')}>
            <Input
              allowClear
              aria-label={p('contactName')}
              placeholder={p('contactPlaceholder')}
            />
          </Form.Item>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {p('query')}
            </Button>
            <Button htmlType="reset">{p('reset')}</Button>
          </div>
        </Form>

        <div className={supStyles.tableWrap}>
          <ProTable<Purchase.Supplier>
            className={styles.protoProTable}
            rowKey="id"
            columns={columns}
            dataSource={query.data?.records ?? []}
            loading={query.isFetching}
            options={false}
            dateFormatter="string"
            search={false}
            pagination={{
              current: page,
              pageSize: 15,
              total: query.data?.total ?? 0,
              showSizeChanger: false,
              showQuickJumper: true,
              showTotal: (total) => p('recordCount', { count: total }),
              onChange: (nextPage) => setPage(nextPage),
            }}
            locale={{
              emptyText: query.error ? (
                <QueryStatus
                  pending={false}
                  error={query.error}
                  retry={() => query.refetch()}
                />
              ) : (
                <div className={supStyles.emptyBox}>
                  <span>
                    {p(hasFilter ? 'supplierEmpty' : 'supplierEmptyNoData')}
                  </span>
                  {hasFilter && (
                    <Button size="small" onClick={resetFilters}>
                      {p('reset')}
                    </Button>
                  )}
                </div>
              ),
            }}
            scroll={{ x: 780 }}
          />
        </div>
      </section>

      {editing !== undefined && (
        <SupplierFormModal
          supplier={editing}
          onCancel={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            client.invalidateQueries({ queryKey: ['suppliers'] });
            client.invalidateQueries({ queryKey: ['supplier-options'] });
            client.invalidateQueries({ queryKey: ['payment-orders'] });
            client.invalidateQueries({ queryKey: ['payment-order'] });
            client.invalidateQueries({ queryKey: ['payment-order-changes'] });
            client.invalidateQueries({ queryKey: ['purchase-payables'] });
            client.invalidateQueries({ queryKey: ['purchase-payable'] });
          }}
        />
      )}
    </WorkspacePage>
  );
}
