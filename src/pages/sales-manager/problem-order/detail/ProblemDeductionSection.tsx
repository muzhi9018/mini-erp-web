import { Alert } from 'antd';
import { Panel } from '@/components/Panel';
import { cny } from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { DeductionStatusTag, useProblemText } from '../shared';

export function ProblemDeductionSection({
  problem,
}: {
  problem: Sales.Problem;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  return (
    <Panel title={t('detailSectionDeduction')}>
      <div className="mt-3 grid gap-3">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className={styles.muted}>{t('fieldDeductionPendingStatus')}</dt>
            <dd className="m-0">
              <DeductionStatusTag status={problem.deductionStatus} />
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldPlannedCompanyBear')}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {problem.plannedCompanyBearAmount != null
                ? cny(problem.plannedCompanyBearAmount)
                : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldDeductionAmount')}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {cny(problem.confirmedDeductionAmount ?? 0)}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldDeductionAvailable')}</dt>
            <dd className="m-0 tabular-nums">
              {problem.salesCommissionDeductible
                ? cny(problem.salesCommissionAvailable)
                : t('fieldDeductionUnavailable')}
            </dd>
          </div>
        </dl>
        {problem.deductionStatus === 'PENDING' && (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className={styles.muted}>
                  {t('fieldDeductionSalesperson')}
                </dt>
                <dd className="m-0">
                  {problem.confirmedRevision?.deductionSalespersonName ||
                    problem.salespersonName ||
                    '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('fieldDeductionReason')}</dt>
                <dd className="m-0">
                  {problem.confirmedRevision?.deductionReason || '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>{t('fieldDeductionBasis')}</dt>
                <dd className="m-0">
                  {problem.confirmedRevision?.deductionBasis || '—'}
                </dd>
              </div>
            </dl>
            <Alert showIcon type="warning" title={t('deductionNotice')} />
          </>
        )}
      </div>
    </Panel>
  );
}
