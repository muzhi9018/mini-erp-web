import { history, useAccess, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { templatePath, templatePermission, useText } from '../../shared/ui';
import { scopePath } from '../shared';
import TemplateEditor from '../TemplateEditor';

export default function QuotationTemplateCreate() {
  const t = useText();
  const { scope = 'personal' } = useParams<{ scope: Sales.Scope }>();
  const { hasPermission } = useAccess();
  const authorized =
    (scope === 'personal' || scope === 'public') &&
    hasPermission(templatePermission(scope, 'create'));
  if (!authorized)
    return (
      <WorkspacePage
        title={t('newTemplate')}
        actions={
          <Button onClick={() => history.push(templatePath)}>
            {t('backTemplates')}
          </Button>
        }
      >
        <Alert type="warning" showIcon title={t('noTemplateQuery')} />
      </WorkspacePage>
    );
  return <TemplateEditor key={scope} scope={scope} back={scopePath(scope)} />;
}
