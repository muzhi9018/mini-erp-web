import { history, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import {
  QueryStatus,
  templateDetailPath,
  templatePermission,
} from '../../shared/ui';
import { useTemplateDetail } from '../shared';
import TemplateEditor from '../TemplateEditor';

export default function QuotationTemplateEdit() {
  const t = useI18n();
  const { scope = 'personal', id = '' } = useParams<{
    scope: Sales.Scope;
    id: string;
  }>();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const canRead =
    scope === 'public'
      ? Boolean(initialState?.currentUser)
      : hasPermission(templatePermission(scope, 'query'));
  const authorized =
    (scope === 'personal' || scope === 'public') &&
    canRead &&
    hasPermission(templatePermission(scope, 'update'));
  const query = useTemplateDetail(scope, id, authorized);
  const back = templateDetailPath(scope, id);
  if (!authorized || !query.data)
    return (
      <WorkspacePage
        title={t('quotation.editTemplate', '修改模板')}
        actions={
          <Button onClick={() => history.push(back)}>
            {t('quotation.backTemplates', '返回模板列表')}
          </Button>
        }
      >
        {authorized ? (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        ) : (
          <Alert
            type="warning"
            showIcon
            title={t(
              'quotation.noTemplateQuery',
              '当前账号没有此范围的模板查询权限。',
            )}
          />
        )}
      </WorkspacePage>
    );
  return (
    <TemplateEditor
      key={scope + id}
      scope={scope}
      initial={query.data}
      back={back}
    />
  );
}
