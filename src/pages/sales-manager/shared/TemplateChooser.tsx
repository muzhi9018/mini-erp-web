import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, Button, Modal } from 'antd';
import { useState } from 'react';
import WorkspaceTabs from '@/components/WorkspaceTabs';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import quotationZh from '@/locales/zh-CN/quotation';
import { listTemplates } from '@/services/sales/quotationTemplate';
import { useTemplateLineCounts } from '../quotation-template/shared';
import { useStyles } from './style';
import {
  pageSize,
  QueryStatus,
  Search,
  scopes,
  TemplateStatus,
  templatePermission,
  useSearch,
} from './ui';

export default function TemplateChooser({
  busy,
  onCancel,
  onApply,
}: {
  busy: boolean;
  onCancel: () => void;
  onApply: (scope: Sales.Scope, id: Sales.Id) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  useRestoreFocus();
  const available = scopes.filter((scope) =>
    hasPermission(templatePermission(scope, 'query')),
  );
  const [scope, setScope] = useState<Sales.Scope>(available[0] ?? 'public');
  const search = useSearch();
  const { page, setPage } = search;
  const params = {
    pageNum: page,
    pageSize,
    keyword: search.keyword || undefined,
  };
  const query = useQuery({
    queryKey: ['quotation-templates', scope, params],
    queryFn: () => listTemplates(scope, params),
    enabled: available.includes(scope),
    retry: false,
  });
  const lineCounts = useTemplateLineCounts(scope, query.data?.records ?? []);
  const columns: ProColumns<Sales.TemplateSummary>[] = [
    {
      title: t('quotation.templateNameTitle', '模板名称 / 报价标题'),
      key: 'name',
      render: (_, item, index) => {
        const count = lineCounts[index]?.data;
        return (
          <>
            <strong>{item.name}</strong>
            <div className={styles.muted}>
              {item.title}
              {count === undefined
                ? ''
                : ` · ${t('quotation.lineCount', '{count} 行', { count })}`}
            </div>
          </>
        );
      },
    },
    {
      title: t('quotation.templateStatus', '当前可用性'),
      key: 'status',
      render: (_, item) => <TemplateStatus {...item} />,
    },
    {
      title: t('quotation.actions', '操作'),
      key: 'actions',
      align: 'right',
      render: (_, item) => (
        <Button
          type="link"
          disabled={!item.usable || busy}
          onClick={() => onApply(scope, String(item.id))}
        >
          {t('quotation.templateApplyAction', '套用')}
        </Button>
      ),
    },
  ];
  return (
    <Modal
      open
      title={t('quotation.chooseTemplateTitle', '套用报价模板')}
      width={850}
      footer={
        <Button disabled={busy} onClick={onCancel}>
          {t('quotation.cancel', '取消')}
        </Button>
      }
      onCancel={busy ? undefined : onCancel}
    >
      <WorkspaceTabs
        activeKey={scope}
        items={available.map((key) => ({
          key,
          label: t(
            `quotation.${key}`,
            (quotationZh as Record<string, string>)[key],
          ),
        }))}
        onChange={(key) => {
          setScope(key as Sales.Scope);
          search.reset();
        }}
      />
      <div className={styles.filters}>
        <Search
          label={t('quotation.findTemplate', '搜索模板名称或报价标题')}
          value={search.value}
          onChange={search.setValue}
        />
      </div>
      {query.data?.records.length ? (
        <ProTable<Sales.TemplateSummary>
          rowKey="id"
          className={styles.templateChooserTable}
          columns={columns}
          dataSource={query.data.records}
          search={false}
          options={false}
          dateFormatter="string"
          toolBarRender={false}
          cardProps={false}
          pagination={{
            current: page,
            pageSize,
            total: query.data.total,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      ) : available.length ? (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
          empty={
            search.keyword
              ? t('quotation.noTemplates', '没有符合条件的模板')
              : t('quotation.noScopeTemplates', '该范围暂无模板')
          }
        />
      ) : (
        <Alert
          type="info"
          title={t(
            'quotation.noTemplateQuery',
            '当前账号没有此范围的模板查询权限。',
          )}
        />
      )}
    </Modal>
  );
}
