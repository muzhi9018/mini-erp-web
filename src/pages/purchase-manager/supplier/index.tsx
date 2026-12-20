import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button } from 'antd';
import { useState } from 'react';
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
import SupplierFormModal from './SupplierFormModal';

export default function SuppliersPage() {
  const scopeKey = useUserScopeKey();
  return <SuppliersContent key={scopeKey} />;
}

function SuppliersContent() {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();

  const [applied, setApplied] = useState<{
    name?: string;
    contactName?: string;
  }>({});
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
    queryKey: ['suppliers', queryParams],
    queryFn: () => listSuppliers(queryParams),
    retry: false,
  });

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

  const columns: ProColumns<Purchase.Supplier>[] = [
    {
      title: p('colSupplier'),
      dataIndex: 'name',
      key: 'name',
      search: false,
      render: (_, item) => <strong>{item.name}</strong>,
    },
    {
      title: p('contactAndPhone'),
      key: 'contact',
      search: false,
      render: (_, item) => (
        <>
          <div>{item.contactName || '—'}</div>
          <div className={styles.muted}>{item.contactPhone || '—'}</div>
        </>
      ),
    },
    {
      title: p('bankInfo'),
      key: 'bank',
      search: false,
      render: (_, item) => (
        <>
          <div>{item.accountName || '—'}</div>
          <div className={styles.muted}>
            {item.bankName || '—'} ·{' '}
            <span className="font-mono">{item.accountNo || '—'}</span>
          </div>
        </>
      ),
    },
    {
      title: p('status'),
      dataIndex: 'status',
      key: 'status',
      search: false,
      render: (_, item) => <SupplierStatusTag status={item.status} />,
    },
    {
      title: p('actions'),
      key: 'actions',
      valueType: 'option',
      search: false,
      render: (_, item) => (
        <div className={styles.rowActions}>
          {canUpdate && (
            <Button type="link" size="small" onClick={() => setEditing(item)}>
              {p('edit')}
            </Button>
          )}
          {canStatus && (
            <Button
              type="link"
              size="small"
              danger={item.status === 'ENABLED'}
              onClick={() =>
                modal.confirm({
                  title: p(
                    item.status === 'ENABLED'
                      ? 'supplierStatusConfirmDisable'
                      : 'supplierStatusConfirmEnable',
                    { name: item.name },
                  ),
                  content: p('supplierStatusConfirmHint'),
                  okText: p('confirm'),
                  cancelText: p('cancel'),
                  onOk: () =>
                    statusMutation.mutateAsync({
                      id: item.id,
                      version: item.version,
                      status:
                        item.status === 'ENABLED' ? 'DISABLED' : 'ENABLED',
                    }),
                })
              }
            >
              {p(item.status === 'ENABLED' ? 'disable' : 'enable')}
            </Button>
          )}
          {!canUpdate && !canStatus && (
            <span className={styles.muted}>{p('readonly')}</span>
          )}
        </div>
      ),
    },
    {
      title: p('supplierName'),
      dataIndex: 'name',
      key: 'searchName',
      hideInTable: true,
      fieldProps: {
        placeholder: p('supplierNamePlaceholder'),
        allowClear: true,
      },
    },
    {
      title: p('contactName'),
      dataIndex: 'contactName',
      key: 'searchContact',
      hideInTable: true,
      fieldProps: {
        placeholder: p('contactPlaceholder'),
        allowClear: true,
      },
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
      <div className={styles.stack}>
        <Alert showIcon type="info" title={p('supplierDisableBanner')} />
        <ProTable<Purchase.Supplier>
          rowKey="id"
          columns={columns}
          dataSource={query.data?.records ?? []}
          loading={query.isFetching}
          options={false}
          dateFormatter="string"
          search={{ labelWidth: 'auto' }}
          pagination={{
            current: page,
            pageSize: 15,
            total: query.data?.total ?? 0,
            showSizeChanger: false,
            showTotal: (total) => p('recordCount', { count: total }),
            onChange: (nextPage) => setPage(nextPage),
          }}
          onSubmit={(values) => {
            setPage(1);
            setApplied({
              name: cleanInput(values.searchName as string | undefined),
              contactName: cleanInput(
                values.searchContact as string | undefined,
              ),
            });
          }}
          onReset={() => {
            setPage(1);
            setApplied({});
          }}
          locale={{
            emptyText: query.error ? (
              <QueryStatus
                pending={false}
                error={query.error}
                retry={() => query.refetch()}
              />
            ) : (
              <span className={styles.muted}>{p('supplierEmpty')}</span>
            ),
          }}
          scroll={{ x: 820 }}
        />
      </div>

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
