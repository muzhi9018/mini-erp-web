import { useQuery } from '@tanstack/react-query';
import { history, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { getProblemDetail } from '@/services/sales/salesOrderProblem';
import ProblemForm from '../ProblemForm';
import { problemPath, useProblemText } from '../shared';

export default function ProblemEditPage() {
  const scopeKey = useUserScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  const t = useProblemText();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const isAgentRole =
    initialState?.currentUser?.roleCode?.toUpperCase() === 'AGENT';
  const canUpdate =
    !isAgentRole && hasPermission('sales-manager:sales-order-problem:update');

  const detailQuery = useQuery({
    queryKey: ['sales-order-problem', scopeKey, id],
    queryFn: () => getProblemDetail(id),
    enabled: canUpdate && Boolean(id),
    retry: false,
  });

  if (!canUpdate) {
    return (
      <WorkspacePage
        title={t('editTitle')}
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

  if (!detailQuery.data) {
    return (
      <WorkspacePage
        title={t('editTitle')}
        actions={
          <Button onClick={() => history.push(problemPath)}>
            {t('backToList')}
          </Button>
        }
      >
        <QueryStatus
          pending={detailQuery.isPending}
          error={detailQuery.error}
          retry={() => detailQuery.refetch()}
        />
      </WorkspacePage>
    );
  }

  return (
    <ProblemForm
      key={`${scopeKey}:${detailQuery.data.id}:${detailQuery.data.version}`}
      problem={detailQuery.data}
      onReload={() => void detailQuery.refetch()}
    />
  );
}
