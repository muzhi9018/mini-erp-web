import { Alert } from 'antd';
import { Panel } from '@/components/Panel';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { DeductionStatusTag } from '../shared';

export function ProblemDeductionSection({
  problem,
}: {
  problem: Sales.Problem;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <Panel
      title={t(
        'problem.detailSectionDeduction',
        '例外扣除销售提成（责任记录）',
      )}
    >
      <div className="mt-3 grid gap-3">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className={styles.muted}>
              {t('problem.detailDeductionState', '执行状态')}
            </dt>
            <dd className="m-0">
              <DeductionStatusTag status={problem.deductionStatus} />
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.detailCompanyShare', '计划公司承担（CNY）')}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {problem.plannedCompanyBearAmount != null
                ? cny(problem.plannedCompanyBearAmount)
                : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.detailDeductionAmount', '需扣金额（CNY）')}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {cny(problem.confirmedDeductionAmount)}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t(
                'problem.fieldDeductionAvailable',
                '原订单剩余可扣销售提成额度（CNY）',
              )}
            </dt>
            <dd className="m-0 tabular-nums">
              {problem.salesCommissionDeductible
                ? cny(problem.salesCommissionAvailable)
                : t(
                    'problem.fieldDeductionUnavailable',
                    '原订单未入账或无剩余正数销售提成，当前无有效可扣依据',
                  )}
            </dd>
          </div>
        </dl>
        {problem.deductionStatus === 'PENDING' && (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className={styles.muted}>
                  {t('problem.fieldDeductionSalesperson', '关联销售员')}
                </dt>
                <dd className="m-0">
                  {problem.confirmedRevision?.deductionSalespersonName ||
                    problem.salespersonName ||
                    '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.fieldDeductionReason', '扣成原因')}
                </dt>
                <dd className="m-0">
                  {problem.confirmedRevision?.deductionReason || '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.fieldDeductionBasis', '扣成依据')}
                </dt>
                <dd className="m-0">
                  {problem.confirmedRevision?.deductionBasis || '—'}
                </dd>
              </div>
            </dl>
            <Alert
              showIcon
              type="warning"
              title={t(
                'problem.deductionNotice',
                '系统不按损失比例自动计算扣成。本期仅登记待处理的责任决定，尚未执行工资扣回或责任款回收；不修改原订单提成、不自动冲减工资，且存在待处理扣成时无法关闭问题单。',
              )}
            />
          </>
        )}
      </div>
    </Panel>
  );
}
