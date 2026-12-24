import { useQuery } from '@tanstack/react-query';
import { history, useAccess, useLocation } from '@umijs/max';
import { Alert, Button } from 'antd';
import dayjs from 'dayjs';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { applyTemplate } from '@/services/sales/quotationTemplate';
import {
  type Draft,
  noDiscount,
  replaceWithTemplate,
} from '../../shared/model';
import {
  QueryStatus,
  quotePath,
  quotePermission,
  taipei,
  templateDetailPath,
  templatePath,
  templatePermission,
} from '../../shared/ui';
import QuotationEditor from '../QuotationEditor';

export default function QuotationCreate() {
  const t = useI18n();
  const { hasPermission } = useAccess();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const templateId = params.get('template');
  const rawScope = params.get('scope');
  const scopeValid = rawScope === 'personal' || rawScope === 'public';
  const scope: Sales.Scope = rawScope === 'public' ? 'public' : 'personal';
  const fromList = params.get('from') === 'list';
  const canCreate = hasPermission(quotePermission('create'));
  const templateAllowed =
    !templateId ||
    (scopeValid &&
      (scope === 'public' ||
        hasPermission(templatePermission('personal', 'query'))));
  const template = useQuery({
    queryKey: ['quotation-apply', scope, templateId],
    queryFn: () => applyTemplate(scope, String(templateId)),
    enabled: Boolean(canCreate && templateId && templateAllowed),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const back = templateId
    ? fromList
      ? `${templatePath}/${scope}`
      : templateDetailPath(scope, templateId)
    : quotePath;
  if (canCreate && templateId && (!templateAllowed || !template.data))
    return (
      <WorkspacePage
        title={t('quotation.newQuote', '新建报价单')}
        actions={
          <Button onClick={() => history.push(back)}>
            {t('quotation.back', '返回')}
          </Button>
        }
      >
        {templateAllowed ? (
          <QueryStatus
            pending={template.isPending}
            error={template.error}
            retry={() => template.refetch()}
          />
        ) : (
          <Alert
            type="warning"
            showIcon
            title={
              scopeValid
                ? t(
                    'quotation.noTemplateQuery',
                    '当前账号没有此范围的模板查询权限。',
                  )
                : t(
                    'quotation.templateApplyUnavailable',
                    '模板暂不可用，请返回模板列表重新选择。',
                  )
            }
          />
        )}
      </WorkspacePage>
    );
  if (!canCreate)
    return (
      <WorkspacePage
        title={t('quotation.newQuote', '新建报价单')}
        actions={
          <Button onClick={() => history.push(back)}>
            {t('quotation.back', '返回')}
          </Button>
        }
      >
        <Alert
          type="warning"
          showIcon
          title={t('quotation.operationFailed', '操作失败')}
        />
      </WorkspacePage>
    );
  let initial: Draft = {
    title: t('quotation.defaultTitle', '报价单'),
    quotedAt: dayjs().tz(taipei).format(),
    customer: {},
    remark: '',
    discount: noDiscount,
    lines: [],
  };
  if (template.data) initial = replaceWithTemplate(initial, template.data);
  return (
    <QuotationEditor
      key={search}
      initial={initial}
      mode="new"
      back={back}
      canQuery={hasPermission(quotePermission('query'))}
    />
  );
}
