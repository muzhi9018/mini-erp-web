import { DeleteOutlined } from '@ant-design/icons';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { App, Button } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import {
  deleteTemplate,
  getTemplate,
} from '@/services/sales/quotationTemplate';
import {
  quotePath,
  templateDetailPath,
  templatePath,
  templatePermission,
} from '../shared/ui';

export const scopePath = (scope: Sales.Scope) => `${templatePath}/${scope}`;
export const applyPath = (
  scope: Sales.Scope,
  id: Sales.Id,
  from?: 'list' | 'detail',
) =>
  `${quotePath}/create?scope=${scope}&template=${encodeURIComponent(id)}${
    from ? `&from=${from}` : ''
  }`;
export const editPath = (scope: Sales.Scope, id: Sales.Id) =>
  `${templateDetailPath(scope, id)}/edit`;

export type TemplateListSnapshot = {
  value: string;
  keyword: string;
  page: number;
  pageSize: number;
  scrollY: number;
};

const templateListSnapshots = new Map<Sales.Scope, TemplateListSnapshot>();

export const getTemplateListSnapshot = (scope: Sales.Scope) =>
  templateListSnapshots.get(scope);

export const saveTemplateListSnapshot = (
  scope: Sales.Scope,
  snapshot: TemplateListSnapshot,
) => {
  templateListSnapshots.set(scope, snapshot);
};

export const resetTemplateListSnapshots = () => {
  templateListSnapshots.clear();
};

let focusTabAfterScopeSwitch = false;

export const requestTemplateTabFocus = () => {
  focusTabAfterScopeSwitch = true;
};

export const consumeTemplateTabFocus = () => {
  const focus = focusTabAfterScopeSwitch;
  focusTabAfterScopeSwitch = false;
  return focus;
};

export function useTemplateLineCounts(
  scope: Sales.Scope,
  records: Sales.TemplateSummary[],
) {
  return useQueries({
    queries: records.map((row) => ({
      queryKey: ['quotation-template-line-count', scope, row.id, row.version],
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const detail = await getTemplate(scope, String(row.id), {
          signal,
          skipErrorHandler: true,
        });
        return detail.items.length;
      },
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
    })),
  });
}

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
  const t = useI18n();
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
            centered: true,
            width: 416,
            maskClosable: false,
            className: 'erp-alert-danger',
            autoFocusButton: 'cancel',
            title: t('quotation.deleteTemplate', '删除模板？'),
            content: t('quotation.deleteHint', '将删除「{name}」。', {
              name: row.name,
            }),
            okText: t('quotation.confirmDelete', '确认删除'),
            cancelText: t('quotation.cancel', '取消'),
            okButtonProps: { danger: true },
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
                message.success(t('quotation.templateDeleted', '模板已删除'));
              } catch {
                /* Global request handler reports errors; keep the list unchanged for retry. */
              }
            },
          })
        }
      >
        {t('quotation.delete', '删除')}
      </Button>
    );
}
