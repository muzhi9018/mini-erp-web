import type { DiffRow } from './completionShared';
import { CompletionCostsTable, CompletionDiff } from './completionShared';
import { useOrderText } from './shared';

export function SalesOrderRevisionPreview({
  diffRows,
  baseCosts,
  previewCosts,
}: {
  diffRows: DiffRow[];
  baseCosts: Finance.SalesOrderCost[];
  previewCosts: Finance.SalesOrderCost[];
}) {
  const t = useOrderText();
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">{t('revisionPreviewTitle')}</h3>
      <CompletionDiff rows={diffRows} />
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="min-w-0">
          <h4 className="mb-2 font-semibold">{t('revisionCostsBefore')}</h4>
          <CompletionCostsTable costs={baseCosts} />
        </div>
        <div className="min-w-0">
          <h4 className="mb-2 font-semibold">{t('revisionCostsAfter')}</h4>
          <CompletionCostsTable costs={previewCosts} />
        </div>
      </div>
    </section>
  );
}
