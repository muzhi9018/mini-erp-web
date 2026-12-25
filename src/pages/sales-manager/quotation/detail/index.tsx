import { EyeOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { history, useAccess, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import quotationZh from '@/locales/zh-CN/quotation';
import { useStyles } from '../../shared/style';
import {
  customerFields,
  DiscountText,
  dateText,
  Panel,
  ProductLabel,
  ProductThumbnail,
  QueryStatus,
  QuotationLineAmount,
  QuotationLinePrice,
  QuoteStatus,
  quotePath,
  quotePermission,
  Totals,
} from '../../shared/ui';
import QuotationPaper from '../QuotationPaper';
import { useQuotationActions, useQuotationDetail } from '../shared';

export default function QuotationDetail() {
  const t = useI18n();
  const { id = '' } = useParams<{ id: string }>();
  const { hasPermission } = useAccess();
  const authorized = hasPermission(quotePermission('query'));
  const query = useQuotationDetail(id, authorized);
  if (!authorized || !query.data)
    return (
      <WorkspacePage
        title={t('quotation.quoteDetail', '报价详情')}
        actions={
          <Button onClick={() => history.push(quotePath)}>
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
  return <QuotationDetails detail={query.data} />;
}

function QuotationDetails({ detail }: { detail: Sales.Detail }) {
  const t = useI18n();
  const { styles } = useStyles();
  const [paper, setPaper] = useState(false);
  const document = detail;
  const { orderGenerated } = detail;
  const { actions, dialog } = useQuotationActions(true);
  const lineColumns: ProColumns<Sales.Detail['items'][number]>[] = [
    {
      title: t('quotation.index', '序号'),
      key: 'index',
      width: 64,
      render: (_, __, index) => (
        <span className={styles.index}>
          {String(index + 1).padStart(2, '0')}
        </span>
      ),
    },
    {
      title: t('quotation.sku', '商品/SKU'),
      key: 'sku',
      width: 320,
      render: (_, line) => (
        <div className={styles.detailProduct}>
          <ProductThumbnail
            images={line.images}
            fallbackUrl={line.productImageUrl}
            name={line.productName}
          />
          <ProductLabel
            name={line.productName}
            code={line.skuCode}
            model={line.model}
            specification={line.specificationText}
          />
        </div>
      ),
    },
    {
      title: t('quotation.price', '单价'),
      key: 'price',
      width: 128,
      align: 'right',
      render: (_, line) => (
        <QuotationLinePrice
          price={line.unitPrice}
          currency={document.currency}
        />
      ),
    },
    {
      title: t('quotation.quantity', '数量'),
      key: 'quantity',
      width: 108,
      render: (_, line) => (
        <span className={styles.money}>
          {line.quantity} {line.unitName}
        </span>
      ),
    },
    {
      title: t('quotation.discount', '优惠'),
      key: 'discount',
      width: 124,
      render: (_, line) => (
        <span className={`${styles.money} whitespace-nowrap`}>
          <DiscountText discount={line} currency={document.currency} />
        </span>
      ),
    },
    {
      title: t('quotation.amount', '金额'),
      key: 'amount',
      width: 176,
      align: 'right',
      render: (_, line) => (
        <QuotationLineAmount
          amount={line.lineAmount}
          original={line.originalAmount}
          currency={document.currency}
        />
      ),
    },
    {
      title: t('quotation.remark', '备注'),
      key: 'remark',
      render: (_, line) => (
        <div
          className={styles.detailLineRemark}
          title={line.remark || undefined}
        >
          {line.remark || '—'}
        </div>
      ),
    },
  ];
  return (
    <>
      <WorkspacePage
        title={document.title}
        subtitle={`${document.quoteNumber} · ${dateText(document.quotedAt)}`}
        badge={<QuoteStatus generated={orderGenerated} />}
        actions={
          <>
            <Button onClick={() => history.push(quotePath)}>
              {t('quotation.back', '返回')}
            </Button>
            {actions({
              id: detail.id,
              version: detail.version,
              orderGenerated,
              title: document.title,
              quoteNumber: document.quoteNumber,
            })}
            <Button
              type="primary"
              icon={<EyeOutlined aria-hidden="true" />}
              onClick={() => setPaper(true)}
            >
              {t('quotation.viewPaper', '查看客户版')}
            </Button>
          </>
        }
      >
        {orderGenerated && (
          <Alert
            showIcon
            type="info"
            title={t(
              'quotation.locked',
              '此报价已生成订单，可查看客户版或生成新报价。',
            )}
          />
        )}
        <div className={styles.quoteColumns}>
          <div className={styles.stack}>
            <Panel title={t('quotation.customer', '客户资料')}>
              <dl
                className={`${styles.fields} ${styles.customers} ${styles.detailFacts}`}
                style={{ marginTop: 14 }}
              >
                {(Object.keys(customerFields) as (keyof Sales.Customer)[]).map(
                  (field) => (
                    <div key={field}>
                      <dt className={styles.muted}>
                        {t(
                          `quotation.${field}`,
                          (quotationZh as Record<string, string>)[field],
                        )}
                      </dt>
                      <dd className={styles.prose}>{document[field] || '—'}</dd>
                    </div>
                  ),
                )}
              </dl>
            </Panel>
            <section className={styles.panel}>
              <div className={styles.section}>
                <div className="flex items-center gap-3">
                  <h2>{t('quotation.lines', '商品明细')}</h2>
                  <span className={styles.muted}>
                    {t('quotation.lineCount', '{count} 行', {
                      count: document.items.length,
                    })}{' '}
                    · {document.currency}
                  </span>
                </div>
              </div>
              <ProTable<Sales.Detail['items'][number]>
                rowKey={(line, index) => `${index ?? 0}-${line.skuCode}`}
                columns={lineColumns}
                dataSource={document.items}
                search={false}
                options={false}
                dateFormatter="string"
                pagination={false}
                toolBarRender={false}
                cardProps={false}
                scroll={{ x: 1128 }}
              />
            </section>
            {document.remark && (
              <Panel title={t('quotation.quoteRemark', '报价备注')}>
                <div className={`mt-[15px] ${styles.prose}`}>
                  {document.remark}
                </div>
              </Panel>
            )}
          </div>
          <aside className={`${styles.detailSummary} ${styles.quoteSummary}`}>
            <Panel title={t('quotation.summary', '报价汇总')}>
              <div className={styles.detailDiscount}>
                <span className={styles.muted}>
                  {t('quotation.orderDiscountMode', '整单优惠方式')}
                </span>
                <strong>
                  <DiscountText
                    discount={document}
                    currency={document.currency}
                  />
                </strong>
              </div>
              <Totals values={document} currency={document.currency} />
            </Panel>
          </aside>
        </div>
      </WorkspacePage>
      {dialog}
      {paper && (
        <QuotationPaper document={document} onBack={() => setPaper(false)} />
      )}
    </>
  );
}
