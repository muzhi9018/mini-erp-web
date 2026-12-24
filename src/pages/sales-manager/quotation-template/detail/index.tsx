import { EditOutlined } from '@ant-design/icons';
import { history, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import { Layers } from 'lucide-react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '../../shared/style';
import {
  DiscountText,
  dateText,
  GridTable,
  Panel,
  ProductLabel,
  QueryStatus,
  quotePermission,
  TemplateLineStatus,
  TemplateStatus,
  templatePermission,
  useText,
} from '../../shared/ui';
import {
  applyPath,
  editPath,
  scopePath,
  useTemplateDelete,
  useTemplateDetail,
} from '../shared';

export default function QuotationTemplateDetail() {
  const t = useText();
  const { scope = 'personal', id = '' } = useParams<{
    scope: Sales.Scope;
    id: string;
  }>();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const authorized =
    (scope === 'personal' || scope === 'public') &&
    (scope === 'public'
      ? Boolean(initialState?.currentUser)
      : hasPermission(templatePermission(scope, 'query')));
  const query = useTemplateDetail(scope, id, authorized);
  if (!authorized || !query.data)
    return (
      <WorkspacePage
        title={t('templateDetail')}
        actions={
          <Button onClick={() => history.push(scopePath(scope))}>
            {t('backTemplates')}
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
          <Alert type="warning" showIcon title={t('noTemplateQuery')} />
        )}
      </WorkspacePage>
    );
  return <TemplateDetail scope={scope} data={query.data} />;
}

function TemplateDetail({
  scope,
  data,
}: {
  scope: Sales.Scope;
  data: Sales.TemplateDetail;
}) {
  const t = useText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const back = () => history.push(scopePath(scope));
  const deleteAction = useTemplateDelete(scope, back);
  const currentCurrencies = new Set(
    data.items
      .filter((item) => !item.issues?.length && item.referenceSaleCurrency)
      .map((item) => item.referenceSaleCurrency),
  );
  return (
    <WorkspacePage
      title={data.name}
      subtitle={`${t(scope)} · ${t('templateUpdatedAt', { date: dateText(data.gmtModified) })}`}
      badge={<TemplateStatus {...data} />}
      actions={
        <>
          <Button onClick={back}>{t('backTemplates')}</Button>
          {hasPermission(templatePermission(scope, 'update')) && (
            <Button
              icon={<EditOutlined aria-hidden="true" />}
              onClick={() => history.push(editPath(scope, String(data.id)))}
            >
              {t(data.usable ? 'editTemplate' : 'repairTemplate')}
            </Button>
          )}
          {deleteAction(data)}
          {hasPermission(quotePermission('create')) && (
            <Button
              type="primary"
              icon={<Layers size={16} aria-hidden="true" />}
              disabled={!data.usable}
              onClick={() =>
                history.push(applyPath(scope, String(data.id), 'detail'))
              }
            >
              {t('apply')}
            </Button>
          )}
        </>
      }
    >
      {!data.usable && (
        <Alert type="warning" showIcon title={t('templateIssue')} />
      )}
      <Panel title={t('templateInfo')}>
        <dl
          className={`${styles.fields} ${styles.templateFields} ${styles.templateFacts}`}
        >
          <div>
            <dt className={styles.muted}>{t('title')}</dt>
            <dd className={styles.prose}>{data.title}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('orderFold')}</dt>
            <dd>
              <DiscountText discount={data} />
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('templateCurrency')}</dt>
            <dd className={styles.money}>
              {currentCurrencies.size === 1 ? [...currentCurrencies][0] : '—'}
            </dd>
          </div>
        </dl>
        {data.remark && (
          <dl className={styles.templateOrderRemark}>
            <div>
              <dt>{t('orderRemark')}</dt>
              <dd>{data.remark}</dd>
            </div>
          </dl>
        )}
      </Panel>
      <section className={styles.panel}>
        <div className={styles.section}>
          <div className="flex items-center gap-3">
            <h2>{t('templateItems')}</h2>
            <span className={styles.muted}>
              {t('lineCount', { count: data.items.length })}
            </span>
          </div>
        </div>
        <GridTable
          minimum={830}
          headers={[
            t('index'),
            t('templateSku'),
            t('templateCurrency'),
            t('lineFold'),
            t('templateStatus'),
          ]}
        >
          {data.items.map((item) => (
            <tr key={item.sortOrder}>
              <td className={styles.index}>
                {String(item.sortOrder + 1).padStart(2, '0')}
              </td>
              <td>
                {item.product ? (
                  <>
                    <ProductLabel
                      name={item.product.productName}
                      code={item.product.code}
                      model={item.product.model}
                      specification={item.product.specificationText}
                    />
                    {item.remark && (
                      <div className={styles.templateLineRemark}>
                        {t('templateLineRemark', { remark: item.remark })}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <strong>{item.skuId}</strong>
                    <div className={styles.muted}>
                      {t('templateLinePosition', { line: item.sortOrder + 1 })}
                    </div>
                    {item.remark && (
                      <div className={styles.templateLineRemark}>
                        {t('templateLineRemark', { remark: item.remark })}
                      </div>
                    )}
                  </>
                )}
              </td>
              <td className={styles.money}>
                {item.referenceSaleCurrency || '—'}
              </td>
              <td>
                <DiscountText discount={item} />
              </td>
              <td>
                <TemplateLineStatus issues={item.issues} />
              </td>
            </tr>
          ))}
        </GridTable>
      </section>
    </WorkspacePage>
  );
}
