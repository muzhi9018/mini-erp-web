import { history, Link, useAccess, useModel } from '@umijs/max';
import { Alert, Button } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { cny } from '@/pages/finance-manager/shared';
import {
  CompensationProgressTag,
  DeductionStatusTag,
  FinanceConfirmStatusTag,
  ProblemStatusTag,
  problemCreatePath,
  problemDetailPath,
  problemPath,
  problemTypeKey,
  useProblemText,
} from '@/pages/sales-manager/problem-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { money } from '@/utils/money';

export default function SalesOrderProblemPanel({
  order,
}: {
  order: Sales.Order;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const roleCode = initialState?.currentUser?.roleCode?.toUpperCase();
  const isAgentRole = roleCode === 'AGENT';

  const canQuery = hasPermission('sales-manager:sales-order-problem:query');
  const canCreate =
    !isAgentRole && hasPermission('sales-manager:sales-order-problem:create');
  const posted = order.postingStatus === 'POSTED';
  const problems = order.problems ?? [];

  return (
    <Panel
      title={t('orderPanelTitle')}
      action={
        <div className="flex flex-wrap gap-2">
          {canCreate && (
            <Button
              type="primary"
              size="small"
              onClick={() =>
                history.push(
                  `${problemCreatePath}?orderId=${encodeURIComponent(String(order.id))}`,
                )
              }
            >
              {t('registerProblem')}
            </Button>
          )}
          {canQuery && (
            <Button size="small" onClick={() => history.push(problemPath)}>
              {t('goProblemList')}
            </Button>
          )}
        </div>
      }
    >
      <div className="mt-3 grid gap-3">
        <Alert showIcon type="info" title={t('orderPanelHint')} />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>{t('orderPanelOriginalProfit')}</div>
            <div className="mt-1 text-base font-bold tabular-nums">
              {posted && order.finalProfitAmount != null
                ? cny(order.finalProfitAmount)
                : t('pendingPostingCalc')}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>{t('orderPanelProblemCount')}</div>
            <div className="mt-1 text-base font-bold tabular-nums">
              {order.problemCount ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>
              {t('orderPanelEffectiveNewLoss')}
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
              {cny(order.effectiveProblemNewLossAmount ?? 0)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>{t('orderPanelAdjustedResult')}</div>
            <div className="mt-1 text-base font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {posted && order.adjustedOperatingResult != null
                ? cny(order.adjustedOperatingResult)
                : t('pendingPostingCalc')}
            </div>
          </div>
        </div>

        {problems.length > 0 ? (
          <GridTable
            minimum={960}
            alignRight={[3, 4, 5]}
            headers={[
              t('colProblem'),
              t('colDiscoveredDate'),
              t('colProcessConfirm'),
              t('colOriginalLoss'),
              t('colCnyLoss'),
              t('colCompensation'),
              t('colDeduction'),
            ]}
          >
            {problems.map((item) => (
              <tr key={String(item.id)}>
                <td>
                  <div className="font-mono text-xs font-semibold">
                    {canQuery ? (
                      <Link to={problemDetailPath(item.id)}>
                        {item.problemNumber}
                      </Link>
                    ) : (
                      item.problemNumber
                    )}
                  </div>
                  <div className="text-xs">{item.title}</div>
                  {item.problemType && (
                    <div className={styles.muted}>
                      {t(problemTypeKey(item.problemType))}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap text-xs tabular-nums">
                  {item.discoveredDate || '—'}
                </td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    <ProblemStatusTag status={item.status} />
                    <FinanceConfirmStatusTag
                      status={item.financeConfirmStatus}
                    />
                  </div>
                </td>
                <td className="quote-right tabular-nums">
                  {item.originalLossAmount != null
                    ? money(item.originalLossAmount, order.currency)
                    : `${order.currency} · ${t('notRecorded')}`}
                </td>
                <td className="quote-right tabular-nums">
                  {item.confirmedLossAmount != null ? (
                    <>
                      <strong>{cny(item.confirmedLossAmount)}</strong>
                      <div className={styles.muted}>
                        {t('newLossInline', {
                          amount: cny(item.newLossAmount ?? 0),
                        })}
                      </div>
                    </>
                  ) : (
                    <span className={styles.muted}>
                      {t('unconfirmedLossInline')}
                    </span>
                  )}
                </td>
                <td className="quote-right tabular-nums">
                  <div className="flex flex-col items-end gap-0.5">
                    <CompensationProgressTag
                      progress={item.compensationProgress}
                      financeConfirmStatus={item.financeConfirmStatus}
                    />
                    {(item.confirmedCompensationAmount ?? 0) > 0 && (
                      <span className={styles.muted}>
                        {t('compPaidUnpaidInline', {
                          paid: cny(item.paidCompensationAmount ?? 0),
                          remaining: cny(item.remainingCompensationAmount ?? 0),
                        })}
                      </span>
                    )}
                  </div>
                </td>
                <td>
                  <DeductionStatusTag status={item.deductionStatus} />
                  {item.deductionStatus === 'PENDING' &&
                    item.deductionAmount != null && (
                      <div className={`${styles.muted} tabular-nums`}>
                        {t('deductionAmountInline', {
                          amount: cny(item.deductionAmount),
                        })}
                      </div>
                    )}
                </td>
              </tr>
            ))}
          </GridTable>
        ) : (
          <p className={styles.muted}>{t('orderPanelEmpty')}</p>
        )}
      </div>
    </Panel>
  );
}
