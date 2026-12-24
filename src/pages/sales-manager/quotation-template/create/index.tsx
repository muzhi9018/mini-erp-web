import { history, useAccess, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { templatePath, templatePermission } from '../../shared/ui';
import { scopePath } from '../shared';
import TemplateEditor from '../TemplateEditor';

export default function QuotationTemplateCreate() {
  const t = useI18n();
  const { scope = 'personal' } = useParams<{ scope: Sales.Scope }>();
  const { hasPermission } = useAccess();
  const authorized =
    (scope === 'personal' || scope === 'public') &&
    hasPermission(templatePermission(scope, 'create'));
  if (!authorized)
    return (
      <WorkspacePage
        title={t('quotation.newTemplate', '新建模板')}
        actions={
          <Button onClick={() => history.push(templatePath)}>
            {t('quotation.backTemplates', '返回模板列表')}
          </Button>
        }
      >
        <Alert
          type="warning"
          showIcon
          title={t(
            'quotation.noTemplateQuery',
            '当前账号没有此范围的模板查询权限。',
          )}
        />
      </WorkspacePage>
    );
  return <TemplateEditor key={scope} scope={scope} back={scopePath(scope)} />;
}
