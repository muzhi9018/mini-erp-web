import { Link } from '@umijs/max';
import { Panel } from '@/components/Panel';
import { cny } from '@/pages/finance-manager/shared';
import { VoucherPreviewTrigger } from '@/pages/purchase-manager/shared/ui';
import {
  OrderStatusTag,
  orderDetailPath,
} from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { problemTypeKey, useProblemText } from '../shared';

export function ProblemBasicInfoSection({
  problem,
  canViewOrder,
}: {
  problem: Sales.Problem;
  canViewOrder: boolean;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  return (
    <Panel title={t('detailSectionInfo')}>
      <div className="mt-3 grid gap-4">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className={styles.muted}>{t('fieldOrder')}</dt>
            <dd className="m-0 flex flex-wrap items-center gap-1.5 font-mono font-semibold">
              {canViewOrder ? (
                <Link to={orderDetailPath(problem.orderId)}>
                  {problem.orderNumber || problem.orderId}
                </Link>
              ) : (
                problem.orderNumber || problem.orderId
              )}
              {problem.orderStatus && (
                <OrderStatusTag status={problem.orderStatus} />
              )}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldCustomer')}</dt>
            <dd className="m-0 font-medium">{problem.customerName || '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldSalesperson')}</dt>
            <dd className="m-0">
              {problem.salespersonName || '—'}
              {problem.agentName ? ` · ${problem.agentName}` : ''}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldDiscoveredDate')}</dt>
            <dd className="m-0 tabular-nums">{problem.discoveredDate}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldProblemType')}</dt>
            <dd className="m-0">
              {problem.problemType
                ? t(problemTypeKey(problem.problemType))
                : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldOrderOriginalProfit')}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {problem.orderPosted && problem.orderOriginalFinalProfit != null
                ? cny(problem.orderOriginalFinalProfit)
                : t('pendingPostingCalc')}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldOrderCumulativeNewLoss')}</dt>
            <dd className="m-0 tabular-nums">
              {cny(problem.orderTotalEffectiveNewLoss ?? 0)}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('fieldOrderAdjustedResult')}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {problem.orderPosted &&
              problem.orderAdjustedOperatingResult != null
                ? cny(problem.orderAdjustedOperatingResult)
                : t('pendingPostingCalc')}
            </dd>
          </div>
        </dl>

        <div className="grid gap-3 border-t border-[var(--ant-color-border-secondary)] pt-3">
          <div>
            <div className={styles.muted}>{t('fieldDescription')}</div>
            <div className="mt-1 whitespace-pre-wrap text-sm">
              {problem.description}
            </div>
          </div>
          <div>
            <div className={styles.muted}>{t('fieldCause')}</div>
            <div className="mt-1 whitespace-pre-wrap text-sm">
              {problem.cause}
            </div>
          </div>
          <div>
            <div className={styles.muted}>{t('fieldResolution')}</div>
            <div className="mt-1 whitespace-pre-wrap text-sm">
              {problem.resolution || '—'}
            </div>
          </div>
          <div>
            <div className={styles.muted}>{t('fieldAttachments')}</div>
            <div className="mt-1">
              <VoucherPreviewTrigger attachments={problem.attachments} />
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}
