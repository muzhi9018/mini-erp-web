import { history, useAccess, useModel } from '@umijs/max';
import { Alert, Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import ProblemForm from '../ProblemForm';
import { problemPath, useProblemText } from '../shared';

export default function ProblemCreatePage() {
  const scopeKey = useUserScopeKey();
  const t = useProblemText();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const isAgentRole =
    initialState?.currentUser?.roleCode?.toUpperCase() === 'AGENT';
  const canCreate =
    !isAgentRole && hasPermission('sales-manager:sales-order-problem:create');

  if (!canCreate) {
    return (
      <WorkspacePage
        title={t('createTitle')}
        actions={
          <Button onClick={() => history.push(problemPath)}>
            {t('backToList')}
          </Button>
        }
      >
        <Alert showIcon type="warning" title={t('noCreatePermission')} />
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
