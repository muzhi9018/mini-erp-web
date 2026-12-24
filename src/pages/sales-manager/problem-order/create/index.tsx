import { history, useAccess, useModel } from '@umijs/max';
import { Alert, Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import ProblemForm from '../ProblemForm';
import { problemPath } from '../shared';

export default function ProblemCreatePage() {
  const scopeKey = useUserScopeKey();
  const t = useI18n();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const isAgentRole =
    initialState?.currentUser?.roleCode?.toUpperCase() === 'AGENT';
  const canCreate =
    !isAgentRole && hasPermission('sales-manager:sales-order-problem:create');

  if (!canCreate) {
    return (
      <WorkspacePage
        title={t('problem.createTitle', '新建问题单')}
        actions={
          <Button onClick={() => history.push(problemPath)}>
            {t('problem.backToList', '返回列表')}
          </Button>
        }
      >
        <Alert
          showIcon
          type="warning"
          title={t(
            'problem.noCreatePermission',
            '当前账号无权新建或编辑问题订单',
          )}
        />
      </WorkspacePage>
    );
  }

  const initialOrderId =
    new URLSearchParams(window.location.search).get('orderId') ?? undefined;
  return (
    <ProblemForm
      key={`${scopeKey}:${initialOrderId ?? 'new'}`}
      initialOrderId={initialOrderId}
    />
  );
}
