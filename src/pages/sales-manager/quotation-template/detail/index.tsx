import { EditOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { history, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import { Layers } from 'lucide-react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import quotationZh from '@/locales/zh-CN/quotation';
import { useStyles } from '../../shared/style';
import {
  DiscountText,
  dateText,
  Panel,
  ProductLabel,
  ProductThumbnail,
  QueryStatus,
  quotePermission,
  TemplateLineStatus,
  TemplateStatus,
  templatePermission,
} from '../../shared/ui';
import {
  applyPath,
  editPath,
  scopePath,
  useTemplateDelete,
  useTemplateDetail,
} from '../shared';

export default function QuotationTemplateDetail() {
  const t = useI18n();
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
        title={t('quotation.templateDetail', '模板详情')}
        actions={
          <Button onClick={() => history.push(scopePath(scope))}>
            {t('quotation.backTemplates', '返回模板列表')}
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
            title={t(
              'quotation.noTemplateQuery',
              '当前账号没有此范围的模板查询权限。',
            )}
          />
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
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const back = () => history.push(scopePath(scope));
  const deleteAction = useTemplateDelete(scope, back);
  const currentCurrencies = new Set(
    data.items
      .filter((item) => !item.issues?.length && item.referenceSaleCurrency)
      .map((item) => item.referenceSaleCurrency),
  );
  const columns: ProColumns<Sales.TemplateLine>[] = [
    {
      title: t('quotation.index', '序号'),
      key: 'index',
      width: 64,
      render: (_, item) => (
        <span className={styles.index}>
          {String(item.sortOrder + 1).padStart(2, '0')}
        </span>
      ),
    },
    {
      title: t('quotation.templateSku', '商品 / SKU'),
      key: 'sku',
      render: (_, item) => (
        <div className={styles.detailProduct}>
          <ProductThumbnail
            images={item.product?.images}
            name={item.product?.productName || item.skuId}
          />
          <div>
            {item.product ? (
              <ProductLabel
                name={item.product.productName}
                code={item.product.code}
                model={item.product.model}
                specification={item.product.specificationText}
              />
            ) : (
              <>
                <strong>{item.skuId}</strong>
                <div className={styles.muted}>
                  {t('quotation.templateLinePosition', '原明细位置 {line}', {
                    line: item.sortOrder + 1,
                  })}
                </div>
              </>
            )}
            {item.remark && (
              <div className={styles.templateLineRemark}>
                {t('quotation.templateLineRemark', '备注：{remark}', {
                  remark: item.remark,
                })}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      title: t('quotation.templateCurrency', '当前售价币种'),
      key: 'currency',
      render: (_, item) => (
        <span className={styles.money}>
          {item.referenceSaleCurrency || '—'}
        </span>
      ),
    },
    {
      title: t('quotation.lineFold', '行折扣'),
      key: 'discount',
      render: (_, item) => <DiscountText discount={item} />,
    },
    {
      title: t('quotation.templateStatus', '当前可用性'),
      key: 'status',
      render: (_, item) => <TemplateLineStatus issues={item.issues} />,
    },
  ];
  return (
    <WorkspacePage
      title={data.name}
      subtitle={`${t(`quotation.${scope}`, (quotationZh as Record<string, string>)[scope])} · ${t('quotation.templateUpdatedAt', '更新于 {date}', { date: dateText(data.gmtModified) })}`}
      badge={<TemplateStatus {...data} />}
      actions={
        <>
          <Button onClick={back}>
            {t('quotation.backTemplates', '返回模板列表')}
          </Button>
          {hasPermission(templatePermission(scope, 'update')) && (
            <Button
              icon={<EditOutlined aria-hidden="true" />}
              onClick={() => history.push(editPath(scope, String(data.id)))}
            >
              {data.usable
                ? t('quotation.editTemplate', '修改模板')
                : t('quotation.repairTemplate', '修复模板')}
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
              {t('quotation.apply', '套用模板')}
            </Button>
          )}
        </>
      }
    >
      {!data.usable && (
        <Alert
          type="warning"
          showIcon
          title={t(
            'quotation.templateIssue',
            '模板暂不可套用。请修复商品行，并保留至少一行同币种的可用 SKU。',
          )}
        />
      )}
      <Panel title={t('quotation.templateInfo', '模板资料')}>
        <dl
          className={`${styles.fields} ${styles.templateFields} ${styles.templateFacts}`}
        >
          <div>
            <dt className={styles.muted}>{t('quotation.title', '报价标题')}</dt>
            <dd className={styles.prose}>{data.title}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('quotation.orderFold', '整单折扣')}
            </dt>
            <dd>
              <DiscountText discount={data} />
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('quotation.templateCurrency', '当前售价币种')}
            </dt>
            <dd className={styles.money}>
              {currentCurrencies.size === 1 ? [...currentCurrencies][0] : '—'}
            </dd>
          </div>
        </dl>
      </Panel>
      <section className={styles.panel}>
        <div className={styles.section}>
          <div className="flex items-center gap-3">
            <h2>{t('quotation.templateItems', '商品组合')}</h2>
            <span className={styles.muted}>
              {t('quotation.lineCount', '{count} 行', {
                count: data.items.length,
              })}
            </span>
          </div>
        </div>
        <ProTable<Sales.TemplateLine>
          rowKey="sortOrder"
          columns={columns}
          dataSource={data.items}
          search={false}
          options={false}
          dateFormatter="string"
          pagination={false}
          toolBarRender={false}
          cardProps={false}
          scroll={{ x: 830 }}
        />
      </section>
      <Panel title={t('quotation.orderRemark', '整单备注')}>
        <div
          className={`mt-[15px] ${data.remark ? styles.prose : styles.muted}`}
        >
          {data.remark || '—'}
        </div>
      </Panel>
    </WorkspacePage>
  );
}
