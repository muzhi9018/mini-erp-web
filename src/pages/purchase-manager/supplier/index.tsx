import { InfoCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button, Form, Input, Tooltip } from 'antd';
import { useEffect, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { isVersionConflict } from '@/pages/finance-manager/shared';
import {
  changeSupplierStatus,
  listSuppliers,
} from '@/services/purchase/supplier';
import { errorMessage } from '@/utils/error';
import { cleanInput } from '@/utils/string';
import { SupplierStatusTag } from '../shared/ui';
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
  const t = useI18n();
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
      message.success(t('purchase.supplierStatusUpdated', '供应商状态已更新'));
      client.invalidateQueries({ queryKey: ['suppliers'] });
      client.invalidateQueries({ queryKey: ['supplier-options'] });
    },
    onError: (cause) => {
      message.error(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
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
      ? t(
          'purchase.supplierStatusConfirmHint',
          '停用仅影响后续新采购或更换供应商选择，不影响已有采购、审批、变更、付款、报销、验收及核票，历史快照完整保留。',
        )
      : t(
          'purchase.supplierStatusConfirmEnableHint',
          '启用后可供后续新采购选择，历史采购和付款资料不发生变化。',
        );
    modal.confirm({
      centered: true,
      width: 416,
      maskClosable: false,
      className: isDisabling ? undefined : 'erp-alert-info',
      icon: isDisabling ? undefined : <InfoCircleOutlined />,
      autoFocusButton: isDisabling ? 'cancel' : 'ok',
      title: isDisabling
        ? t(
            'purchase.supplierStatusConfirmDisable',
            '确认停用供应商「{name}」？',
            { name: item.name },
          )
        : t(
            'purchase.supplierStatusConfirmEnable',
            '确认启用供应商「{name}」？',
            { name: item.name },
          ),
      content: (
        <div className={supStyles.confirmMeta}>
          <p className="m-0">{hint}</p>
          <dl className={supStyles.confirmMetaBox}>
            <div>
              <dt>{t('purchase.colSupplier', '供应商')}</dt>
              <dd>{item.name}</dd>
            </div>
            <div>
              <dt>{t('purchase.supplierCurrentStatus', '当前状态')}</dt>
              <dd>
                <SupplierStatusTag status={item.status} />
              </dd>
            </div>
          </dl>
        </div>
      ),
      okText: isDisabling
        ? t('purchase.supplierConfirmDisableBtn', '确认停用')
        : t('purchase.supplierConfirmEnableBtn', '确认启用'),
      cancelText: t('purchase.cancel', '取消'),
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
      title: t('purchase.colSupplier', '供应商'),
      dataIndex: 'name',
      key: 'name',
      search: false,
      render: (_, item) => (
        <div className={supStyles.supplierNameCell}>{item.name}</div>
      ),
    },
    {
      title: t('purchase.contactAndPhone', '联系人 / 电话'),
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
      title: t('purchase.bankInfo', '财务收款资料'),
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
      title: t('purchase.status', '状态'),
      dataIndex: 'status',
      key: 'status',
      width: 96,
      search: false,
      render: (_, item) => <SupplierStatusTag status={item.status} />,
    },
    {
      title: t('purchase.actions', '操作'),
      key: 'actions',
      width: 136,
      valueType: 'option',
      search: false,
      render: (_, item) => (
        <div className={supStyles.rowActionsLeft}>
          {canUpdate && (
            <Button type="link" size="small" onClick={() => setEditing(item)}>
              {t('purchase.edit', '编辑')}
            </Button>
          )}
          {canStatus && (
            <Tooltip
              title={
                item.status === 'ENABLED'
                  ? t(
                      'purchase.supplierStatusConfirmHint',
                      '停用仅影响后续新采购或更换供应商选择，不影响已有采购、审批、变更、付款、报销、验收及核票，历史快照完整保留。',
                    )
                  : t(
                      'purchase.supplierStatusConfirmEnableHint',
                      '启用后可供后续新采购选择，历史采购和付款资料不发生变化。',
                    )
              }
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
                {item.status === 'ENABLED'
                  ? t('purchase.disable', '停用')
                  : t('purchase.enable', '启用')}
              </Button>
            </Tooltip>
          )}
          {!canUpdate && !canStatus && (
            <span className={styles.muted}>
              {t('purchase.readonly', '只读')}
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <WorkspacePage
      title={t('purchase.suppliersTitle', '供应商')}
      subtitle={t(
        'purchase.suppliersSubtitle',
        '维护采购往来及收款资料，历史付款保留当时的快照。',
      )}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setEditing(null)}
          >
            {t('purchase.newSupplier', '新增供应商')}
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
          <Form.Item
            name="name"
            label={t('purchase.supplierName', '供应商名称')}
          >
            <Input
              allowClear
              aria-label={t('purchase.supplierName', '供应商名称')}
              placeholder={t(
                'purchase.supplierNamePlaceholder',
                '按供应商名称筛选',
              )}
            />
          </Form.Item>
          <Form.Item
            name="contactName"
            label={t('purchase.contactName', '联系人')}
          >
            <Input
              allowClear
              aria-label={t('purchase.contactName', '联系人')}
              placeholder={t('purchase.contactPlaceholder', '按联系人筛选')}
            />
          </Form.Item>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {t('purchase.query', '查询')}
            </Button>
            <Button htmlType="reset">{t('purchase.reset', '重置筛选')}</Button>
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
              showTotal: (total) =>
                t('purchase.recordCount', '共 {count} 条', { count: total }),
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
                    {hasFilter
                      ? t('purchase.supplierEmpty', '暂无符合条件的供应商')
                      : t('purchase.supplierEmptyNoData', '暂无供应商')}
                  </span>
                  {hasFilter && (
                    <Button size="small" onClick={resetFilters}>
                      {t('purchase.reset', '重置筛选')}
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
