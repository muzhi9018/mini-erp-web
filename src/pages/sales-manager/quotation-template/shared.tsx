import { DeleteOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button } from 'antd';
import {
  deleteTemplate,
  getTemplate,
} from '@/services/sales/quotationTemplate';
import {
  quotePath,
  templateDetailPath,
  templatePath,
  templatePermission,
  useText,
} from '../shared/ui';

export const scopePath = (scope: Sales.Scope) => `${templatePath}/${scope}`;
export const applyPath = (scope: Sales.Scope, id: Sales.Id) =>
  `${quotePath}/create?scope=${scope}&template=${encodeURIComponent(id)}`;
export const editPath = (scope: Sales.Scope, id: Sales.Id) =>
  `${templateDetailPath(scope, id)}/edit`;

export function useTemplateDetail(
  scope: Sales.Scope,
  id: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['quotation-template', scope, id],
    queryFn: () => getTemplate(scope, id),
    enabled: Boolean(id && enabled),
    retry: false,
    gcTime: 0,
  });
}

export function useTemplateDelete(
  scope: Sales.Scope,
  afterDelete: () => unknown,
) {
  const t = useText();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  return (row: Sales.TemplateSummary, compact = false) =>
    row.ownedByCurrentUser &&
    hasPermission(templatePermission(scope, 'delete')) && (
      <Button
        type={compact ? 'link' : 'default'}
        size={compact ? 'small' : 'middle'}
        danger
        icon={!compact && <DeleteOutlined aria-hidden="true" />}
        onClick={() =>
          modal.confirm({
            title: t('deleteTemplate'),
            content: t('deleteHint', { name: row.name }),
            okText: t('delete'),
            okButtonProps: { danger: true },
            width: 520,
            onOk: async () => {
              try {
                await deleteTemplate(scope, {
                  id: String(row.id),
                  version: row.version,
                });
                // 删除末页唯一记录后跳过旧页的立即重取，由新页码查询刷新列表。
                if (afterDelete() === true) {
                  await client.invalidateQueries({
                    queryKey: ['quotation-templates', scope],
                    refetchType: 'none',
                  });
                } else {
                  await client.invalidateQueries({
                    queryKey: ['quotation-templates', scope],
                  });
                }
                message.success(t('templateDeleted'));
              } catch {
                /* Global request handler reports errors; keep the list unchanged for retry. */
              }
            },
          })
        }
      >
        {t('delete')}
      </Button>
    );
}
