import { useQuery } from '@tanstack/react-query';
import { history, useParams } from '@umijs/max';
import { Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import { QueryStatus } from '@/pages/sales-manager/shared/ui';
import { getProblemDetail } from '@/services/sales/salesOrderProblem';
import ProblemForm from '../ProblemForm';
import { problemPath, useProblemText } from '../shared';

export default function ProblemEditPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  const t = useProblemText();

  const detailQuery = useQuery({
    queryKey: ['sales-order-problem', scopeKey, id],
    queryFn: () => getProblemDetail(id),
    enabled: Boolean(id),
    retry: false,
  });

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
