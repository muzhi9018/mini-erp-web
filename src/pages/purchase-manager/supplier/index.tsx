import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button, Input } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import { cleanInput, isVersionConflict } from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  GridTable,
  Paginator,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  changeSupplierStatus,
  listSuppliers,
} from '@/services/purchase/supplier';
import { SupplierStatusTag, usePurchaseText } from '../shared/ui';
import SupplierFormModal from './SupplierFormModal';

export default function SuppliersPage() {
  const scopeKey = useFinanceScopeKey();
  return <SuppliersContent key={scopeKey} />;
}

function SuppliersContent() {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();

  const [nameInput, setNameInput] = useState('');
  const [contactInput, setContactInput] = useState('');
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

  const handleSearch = () => {
    setPage(1);
    setApplied({
      name: cleanInput(nameInput),
      contactName: cleanInput(contactInput),
    });
  };

  const handleReset = () => {
    setNameInput('');
    setContactInput('');
    setPage(1);
    setApplied({});
  };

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
        <section className={`${styles.panel} ${styles.quoteList}`}>
          <div className={styles.filters}>
            <Input
              className="w-[220px] max-w-full"
              aria-label={p('supplierName')}
              placeholder={p('supplierNamePlaceholder')}
              allowClear
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onPressEnter={handleSearch}
            />
            <Input
              className="w-[200px] max-w-full"
              aria-label={p('contactName')}
              placeholder={p('contactPlaceholder')}
              allowClear
              value={contactInput}
              onChange={(e) => setContactInput(e.target.value)}
              onPressEnter={handleSearch}
            />
            <Button type="primary" onClick={handleSearch}>
              {p('query')}
            </Button>
            <Button onClick={handleReset}>{p('reset')}</Button>
          </div>

          {query.data?.records.length ? (
            <>
              <GridTable
                minimum={820}
                headers={[
                  p('colSupplier'),
                  p('contactAndPhone'),
                  p('bankInfo'),
                  p('status'),
                  p('actions'),
                ]}
              >
                {query.data.records.map((item) => (
                  <tr key={String(item.id)}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td>
                      <div>{item.contactName || '—'}</div>
                      <div className={styles.muted}>
                        {item.contactPhone || '—'}
                      </div>
                    </td>
                    <td>
                      <div>{item.accountName || '—'}</div>
                      <div className={styles.muted}>
                        {item.bankName || '—'} ·{' '}
                        <span className="font-mono">
                          {item.accountNo || '—'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <SupplierStatusTag status={item.status} />
                    </td>
                    <td>
                      <div className={styles.templateActions}>
                        {canUpdate && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setEditing(item)}
                          >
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
                                      item.status === 'ENABLED'
                                        ? 'DISABLED'
                                        : 'ENABLED',
                                  }),
                              })
                            }
                          >
                            {p(
                              item.status === 'ENABLED' ? 'disable' : 'enable',
                            )}
                          </Button>
                        )}
                        {!canUpdate && !canStatus && (
                          <span className={styles.muted}>{p('readonly')}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </GridTable>
              <footer className={styles.templatePager}>
                <span className={styles.muted}>
                  {p('recordCount', { count: query.data.total })}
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
              {p('supplierEmpty')}
            </p>
          ) : (
            <QueryStatus
              pending={query.isPending}
              error={query.error}
              retry={() => query.refetch()}
            />
          )}
        </section>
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
