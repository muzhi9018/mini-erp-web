import { cny } from '@/pages/finance-manager/shared';
import { useStyles } from '../shared/style';
import { CompletionBreakdown, CompletionCostsTable } from './completionShared';
import { useOrderText } from './shared';

export function SalesOrderCompletionPreview({
  preview,
  rateSource,
}: {
  preview: Finance.SalesOrderCompletionPreview;
  rateSource: string;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">{t('settlementPreviewTitle')}</h3>
      <CompletionBreakdown data={preview} preview />
      <dl className="grid gap-2 text-[13px] sm:grid-cols-2">
        <div>
          <dt className={styles.muted}>{t('referenceRateLabel')}</dt>
          <dd>
            {preview.referenceRate == null
              ? t('rateNotApplicable')
              : `${preview.referenceRate} · ${rateSource}`}
          </dd>
        </div>
        {preview.referenceDifferenceAmount != null && (
          <div>
            <dt className={styles.muted}>{t('referenceDifference')}</dt>
            <dd>{cny(preview.referenceDifferenceAmount)}</dd>
          </div>
        )}
      </dl>
      {preview.costs?.length ? (
        <div className="grid gap-2">
          <h4 className="font-semibold">{t('settlementCosts')}</h4>
          <CompletionCostsTable costs={preview.costs} />
        </div>
      ) : (
        <p className={styles.muted}>{t('settlementCostsEmpty')}</p>
      )}
    </section>
  );
}
