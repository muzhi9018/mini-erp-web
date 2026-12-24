import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import { useStyles } from '../shared/style';
import { CompletionBreakdown, CompletionCostsTable } from './completionShared';

export function SalesOrderCompletionPreview({
  preview,
  rateSource,
}: {
  preview: Finance.SalesOrderCompletionPreview;
  rateSource: string;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">
        {t('order.settlementPreviewTitle', '完结结果预览（尚未生效）')}
      </h3>
      <CompletionBreakdown data={preview} preview />
      <dl className="grid gap-2 text-[13px] sm:grid-cols-2">
        <div>
          <dt className={styles.muted}>
            {t('order.referenceRateLabel', '结算参考汇率')}
          </dt>
          <dd>
            {preview.referenceRate == null
              ? t('order.rateNotApplicable', '不适用')
              : `${preview.referenceRate} · ${rateSource}`}
          </dd>
        </div>
        {preview.referenceDifferenceAmount != null && (
          <div>
            <dt className={styles.muted}>
              {t('order.referenceDifference', '手填参考差异')}
            </dt>
            <dd>{cny(preview.referenceDifferenceAmount)}</dd>
          </div>
        )}
      </dl>
      {preview.costs?.length ? (
        <div className="grid gap-2">
          <h4 className="font-semibold">
            {t('order.settlementCosts', '来源成本核对')}
          </h4>
          <CompletionCostsTable costs={preview.costs} />
        </div>
      ) : (
        <p className={styles.muted}>
          {t('order.settlementCostsEmpty', '暂无订单成本。')}
        </p>
      )}
    </section>
  );
}
