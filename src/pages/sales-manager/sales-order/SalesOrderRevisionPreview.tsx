import { useI18n } from '@/hooks/useI18n';
import type { DiffRow } from './completionShared';
import { CompletionCostsTable, CompletionDiff } from './completionShared';

export function SalesOrderRevisionPreview({
  diffRows,
  baseCosts,
  previewCosts,
}: {
  diffRows: DiffRow[];
  baseCosts: Finance.SalesOrderCost[];
  previewCosts: Finance.SalesOrderCost[];
}) {
  const t = useI18n();
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">
        {t('order.revisionPreviewTitle', '修订预览（尚未保存）')}
      </h3>
      <CompletionDiff rows={diffRows} />
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="min-w-0">
          <h4 className="mb-2 font-semibold">
            {t('order.revisionCostsBefore', '修订前成本')}
          </h4>
          <CompletionCostsTable costs={baseCosts} />
        </div>
        <div className="min-w-0">
          <h4 className="mb-2 font-semibold">
            {t('order.revisionCostsAfter', '修订后成本')}
          </h4>
          <CompletionCostsTable costs={previewCosts} />
        </div>
      </div>
    </section>
  );
}
