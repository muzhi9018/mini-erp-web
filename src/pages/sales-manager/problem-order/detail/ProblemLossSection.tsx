import { Link } from '@umijs/max';
import { Tag } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { money } from '@/utils/money';
import type { ProtectedLossItem } from '../lossSources';
import {
  lossSourceTypeKey,
  problemDetailPath,
  useProblemText,
} from '../shared';

export function ProblemLossSection({
  problem,
  protectedOwnItems,
}: {
  problem: Sales.Problem;
  protectedOwnItems: Map<string, ProtectedLossItem>;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const currency = problem.orderCurrency ?? 'CNY';
  const activeRevision = problem.confirmedRevision ?? problem.draftRevision;

  return (
    <Panel title={t('detailSectionLoss')}>
      <div className="mt-3 grid gap-4">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-sm">
                {t('detailOriginalCardTitle')}
              </strong>
              <Tag>{currency}</Tag>
            </div>
            <div className="mt-2 text-lg font-bold tabular-nums">
              {problem.originalLossAmount != null
                ? money(problem.originalLossAmount, currency)
                : t('notRecorded')}
            </div>
            <div className={`mt-1 ${styles.muted}`}>
              {t('fieldOriginalLossHint')}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-sm">{t('detailCnyCardTitle')}</strong>
              <Tag color="blue">CNY</Tag>
            </div>
            <dl className="mt-2 grid gap-2 sm:grid-cols-3">
              <div>
                <dt className={styles.muted}>{t('fieldLossAmount')}</dt>
                <dd className="m-0 font-bold tabular-nums">
                  {problem.confirmedLossAmount != null
                    ? cny(problem.confirmedLossAmount)
                    : activeRevision?.lossAmount != null
                      ? `${cny(activeRevision.lossAmount)} (${t('revDraft')})`
                      : '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('statNewLoss')}</dt>
                <dd className="m-0 font-bold tabular-nums text-[var(--ant-color-primary-text)]">
                  {problem.confirmedNewLossAmount != null
                    ? cny(problem.confirmedNewLossAmount)
                    : activeRevision?.newLossAmount != null
                      ? cny(activeRevision.newLossAmount)
                      : '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('fieldPlannedCompanyBear')}</dt>
                <dd className="m-0 font-bold tabular-nums">
                  {problem.plannedCompanyBearAmount != null
                    ? cny(problem.plannedCompanyBearAmount)
                    : '—'}
                </dd>
              </div>
            </dl>
            {activeRevision?.lossRemark && (
              <div className={`mt-2 ${styles.muted}`}>
                {activeRevision.lossRemark}
              </div>
            )}
          </div>
        </div>

        {activeRevision?.lossItems && activeRevision.lossItems.length > 0 && (
          <GridTable
            minimum={680}
            alignRight={[2]}
            headers={[
              t('lossItemDesc'),
              t('lossItemSourceType'),
              t('lossItemAmount'),
              t('lossItemSourceId'),
              t('lossItemRefUsageCol'),
            ]}
          >
            {activeRevision.lossItems.map((li, idx) => {
              const prot =
                !li.sourceType && li.id != null
                  ? protectedOwnItems.get(String(li.id))
                  : undefined;
              return (
                <tr key={String(li.id ?? idx)}>
                  <td>{li.description}</td>
                  <td>
                    <Tag color={li.sourceType ? 'default' : 'blue'}>
                      {t(lossSourceTypeKey(li.sourceType))}
                    </Tag>
                  </td>
                  <td className="quote-right font-medium tabular-nums">
                    {cny(li.amount)}
                  </td>
                  <td className="font-mono text-xs">
                    {li.sourceLabel || li.sourceId || '—'}
                  </td>
                  <td className="text-xs">
                    {prot ? (
                      <div className="flex flex-wrap items-center gap-1">
                        <Tag color="orange">
                          {t('lossItemReferencedAmountTag', {
                            amount: cny(centsText(prot.referencedAmountCents)),
                          })}
                        </Tag>
                        {prot.referencingProblems.map((ref, refIdx) => (
                          <span key={String(ref.id)}>
                            {refIdx > 0 ? '、' : ''}
                            <Link to={problemDetailPath(ref.id)}>
                              {ref.problemNumber}
                            </Link>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className={styles.muted}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </GridTable>
        )}
      </div>
    </Panel>
  );
}
