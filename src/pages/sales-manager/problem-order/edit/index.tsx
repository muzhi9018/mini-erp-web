import { useQuery } from '@tanstack/react-query';
import { history, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { getProblemDetail } from '@/services/sales/salesOrderProblem';
import ProblemForm from '../ProblemForm';
import { problemPath } from '../shared';

export default function ProblemEditPage() {
  const scopeKey = useUserScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  const t = useI18n();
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
        title={t('problem.editTitle', '编辑问题单')}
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

  if (!detailQuery.data) {
    return (
      <WorkspacePage
        title={t('problem.editTitle', '编辑问题单')}
        actions={
          <Button onClick={() => history.push(problemPath)}>
            {t('problem.backToList', '返回列表')}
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
