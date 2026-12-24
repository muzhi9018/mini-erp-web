import {
  history,
  Navigate,
  useAccess,
  useLocation,
  useParams,
} from '@umijs/max';
import { Alert, Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { fromDetail } from '../../shared/model';
import {
  QueryStatus,
  quoteDetailPath,
  quotePath,
  quotePermission,
} from '../../shared/ui';
import QuotationEditor from '../QuotationEditor';
import { useQuotationDetail } from '../shared';

export default function QuotationEdit() {
  const t = useI18n();
  const { id = '' } = useParams<{ id: string }>();
  const { search } = useLocation();
  const { hasPermission } = useAccess();
  const authorized =
    hasPermission(quotePermission('query')) &&
    hasPermission(quotePermission('update'));
  const query = useQuotationDetail(id, authorized);
  const back =
    new URLSearchParams(search).get('from') === 'detail'
      ? quoteDetailPath(id)
      : quotePath;
  if (!authorized || !query.data)
    return (
      <WorkspacePage
        title={t('quotation.editQuote', '修改报价单')}
        actions={
          <Button onClick={() => history.push(back)}>
            {t('quotation.back', '返回')}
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
            title={t('quotation.operationFailed', '操作失败')}
          />
        )}
      </WorkspacePage>
    );
  if (query.data.orderGenerated)
    return <Navigate replace to={quoteDetailPath(id)} />;
  return (
    <QuotationEditor
      key={id}
      initial={fromDetail(query.data, true)}
      mode="edit"
      quoteNumber={query.data.quoteNumber}
      back={back}
      canQuery
    />
  );
}
