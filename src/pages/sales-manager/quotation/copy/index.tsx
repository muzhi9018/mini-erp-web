import { useQuery } from '@tanstack/react-query';
import { history, useAccess, useLocation, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import WorkspacePage from '@/components/WorkspacePage';
import { copyQuotation } from '@/services/sales/quotation';
import { fromDetail } from '../../shared/model';
import {
  QueryStatus,
  quoteDetailPath,
  quotePath,
  quotePermission,
  useText,
} from '../../shared/ui';
import QuotationEditor from '../QuotationEditor';

export default function QuotationCopy() {
  const t = useText();
  const { id = '' } = useParams<{ id: string }>();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const clearCustomer = params.get('clearCustomer') === 'true';
  const { hasPermission } = useAccess();
  const authorized =
    hasPermission(quotePermission('query')) &&
    hasPermission(quotePermission('create'));
  const query = useQuery({
    queryKey: ['quotation-copy', id, clearCustomer],
    queryFn: () => copyQuotation(id, clearCustomer),
    enabled: Boolean(id && authorized),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const back =
    params.get('from') === 'detail' ? quoteDetailPath(id) : quotePath;
  if (!authorized || !query.data)
    return (
      <WorkspacePage
        title={t('newQuote')}
        actions={
          <Button onClick={() => history.push(back)}>{t('back')}</Button>
        }
      >
        {authorized ? (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        ) : (
          <Alert type="warning" showIcon title={t('operationFailed')} />
        )}
      </WorkspacePage>
    );
  return (
    <QuotationEditor
      key={id + search}
      initial={fromDetail(query.data, false)}
      mode="copy"
      sourceQuoteNumber={query.data.quoteNumber}
      back={back}
      canQuery
    />
  );
}
