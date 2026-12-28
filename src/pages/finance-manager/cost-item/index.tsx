import { InfoCircleOutlined, PlusOutlined } from '@ant-design/icons';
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
import { useI18n } from '@/hooks/useI18n';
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
} from '../shared';

export default function CostItems() {
  const intl = useIntl();
  const t = useI18n();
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
      message.success(t('finance.statusUpdated', '配置状态已更新。'));
      client.invalidateQueries({ queryKey: ['cost-items'] });
      client.invalidateQueries({ queryKey: ['cost-item-options'] });
    },
    onError: (cause) => {
      message.error(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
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
      title: t('finance.costItemName', '成本项名称'),
      dataIndex: 'name',
      key: 'name',
      render: (_, item) => (
        <>
          <strong>{item.name}</strong>
          {item.source === 'PURCHASE' && (
            <div className={`${styles.muted} mt-[2px]`}>
              {t('finance.systemHint', '系统保留 · 不可编辑或停用')}
            </div>
          )}
        </>
      ),
    },
    {
      title: t('finance.description', '说明'),
      dataIndex: 'description',
      key: 'description',
      render: (_, item) => (
        <>
          {item.description ||
            (item.source === 'PURCHASE'
              ? t(
                  'finance.sourcePurchaseDescription',
                  '采购验收通过时自动归集的系统成本项',
                )
              : '—')}
          <div className={`${styles.muted} mt-[2px]`}>
            {t('finance.sourceInline', '来源：{source}', {
              source:
                item.source === 'PURCHASE'
                  ? t('finance.sourcePurchase', '系统采购成本')
                  : t('finance.sourceManual', '人工配置'),
            })}
          </div>
        </>
      ),
    },
    {
      title: t('finance.status', '状态'),
      dataIndex: 'status',
      key: 'status',
      render: (_, item) => (
        <>
          <FinanceStatusText status={item.status} />
          {item.status === 'DISABLED' && (
            <div className={`${styles.muted} mt-[2px]`}>
              {t(
                'finance.disabledReason',
                '停用项不可用于新成本选择，历史记录保留。',
              )}
            </div>
          )}
        </>
      ),
    },
    ...(canUpdate || canStatus
      ? [
          {
            title: t('finance.actions', '操作'),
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
                        {t('finance.edit', '编辑')}
                      </Button>
                    )}
                    {canStatus && (
                      <Button
                        type="link"
                        size="small"
                        danger={item.status === 'ENABLED'}
                        onClick={() => {
                          const isDisabling = item.status === 'ENABLED';
                          modal.confirm({
                            centered: true,
                            width: 416,
                            maskClosable: false,
                            className: isDisabling
                              ? undefined
                              : 'erp-alert-info',
                            icon: isDisabling ? undefined : (
                              <InfoCircleOutlined />
                            ),
                            autoFocusButton: isDisabling ? 'cancel' : 'ok',
                            title: isDisabling
                              ? t('finance.disableTitle', '停用这项配置？')
                              : t('finance.enableTitle', '启用这项配置？'),
                            content: t(
                              'finance.statusHint',
                              '新增记录只可选择启用配置；历史资料继续保留。',
                            ),
                            okText: isDisabling
                              ? t('finance.confirmDisable', '确认停用')
                              : t('finance.confirmEnable', '确认启用'),
                            cancelText: t('finance.cancel', '取消'),
                            okButtonProps: isDisabling
                              ? { danger: true }
                              : undefined,
                            onOk: () =>
                              toggleMutation.mutate({
                                id: item.id,
                                version: item.version,
                                status: isDisabling ? 'DISABLED' : 'ENABLED',
                              }),
                          });
                        }}
                      >
                        {item.status === 'ENABLED'
                          ? t('finance.disable', '停用')
                          : t('finance.enable', '启用')}
                      </Button>
                    )}
                  </>
                ) : (
                  <span className={styles.muted}>
                    {t('finance.readonly', '系统只读')}
                  </span>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];
  return (
    <WorkspacePage
      title={t('finance.costItemsTitle', '成本项配置')}
      subtitle={t(
        'finance.costItemsSubtitle',
        '统一管理订单人工成本项；采购成本由系统按来源归集。',
      )}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setEditing(null)}
          >
            {t('finance.newCostItem', '新增成本项')}
          </Button>
        )
      }
    >
      <div className={`${styles.groupHint} !mb-0`} role="note">
        {t(
          'finance.costItemsHint',
          '人工成本固定 CNY，仅能选择启用项目。系统「采购成本」禁止人工选择，避免同一来源重复扣减。',
        )}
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
            <span>{t('finance.costItemSearchLabel', '成本项名称 / 说明')}</span>
            <Input
              aria-label={t('finance.findCostItem', '搜索成本项名称')}
              placeholder={t('finance.findCostItem', '搜索成本项名称')}
              allowClear
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('finance.status', '状态')}</span>
            <Select
              aria-label={t('finance.status', '状态')}
              allowClear
              placeholder={t('finance.allStatuses', '全部状态')}
              value={status}
              options={(['ENABLED', 'DISABLED'] as const).map((value) => ({
                value,
                label:
                  value === 'ENABLED'
                    ? t('finance.enabled', '启用')
                    : t('finance.disabled', '停用'),
              }))}
              onChange={setStatus}
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {t('finance.query', '查询')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {t('finance.reset', '重置')}
            </Button>
          </div>
        </form>
        <p
          className={`${styles.muted} border-b border-[var(--ant-color-border-secondary)] px-5 pb-3 text-xs`}
        >
          {t(
            'finance.descriptionSearchGap',
            '当前仅支持按成本项名称检索，暂不支持按说明匹配。',
          )}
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
            t,
            onChange: setPage,
          })}
          locale={{
            emptyText: (
              <FinanceTableEmpty
                error={query.error}
                retry={() => query.refetch()}
                empty={t(
                  'finance.costItemsEmpty',
                  '暂无成本项，新增并启用后可在订单成本中选择。',
                )}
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
  const t = useI18n();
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
      message.success(t('finance.saved', '配置已保存。'));
      onSaved();
    },
    onError: (cause) =>
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      ),
  });
  return (
    <FinanceRecordModalForm<CostItemFormValues>
      width={520}
      title={
        item
          ? t('finance.editCostItem', '编辑成本项')
          : t('finance.newCostItem', '新增成本项')
      }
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
        label={t('finance.costItemName', '成本项名称')}
        rules={[
          {
            required: true,
            whitespace: true,
            message: t('finance.nameRequired', '请填写成本项名称。'),
          },
        ]}
        fieldProps={{ maxLength: 128 }}
      />
      <ProFormTextArea
        name="description"
        label={t('finance.description', '说明')}
        fieldProps={{ maxLength: 512, rows: 3 }}
      />
      {error && <Alert showIcon type="error" title={error} />}
    </FinanceRecordModalForm>
  );
}
