import { history, Link, useAccess, useModel } from '@umijs/max';
import { Alert, Button } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { useI18n } from '@/hooks/useI18n';
import problemZh from '@/locales/zh-CN/problem';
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
} from '@/pages/sales-manager/problem-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { money } from '@/utils/money';

export default function SalesOrderProblemPanel({
  order,
}: {
  order: Sales.Order;
}) {
  const t = useI18n();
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
      title={t(
        'problem.orderPanelTitle',
        '关联问题订单与处理后经营结果（只读）',
      )}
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
              {t('problem.registerProblem', '登记问题单')}
            </Button>
          )}
          {canQuery && (
            <Button size="small" onClick={() => history.push(problemPath)}>
              {t('problem.goProblemList', '前往问题订单')}
            </Button>
          )}
        </div>
      }
    >
      <div className="mt-3 grid gap-3">
        <Alert
          showIcon
          type="info"
          title={t(
            'problem.orderPanelHint',
            '问题单新增人民币损失单独扣减处理后经营结果，不改写原订单利润快照、销售提成、代理佣金及已发金额。',
          )}
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>
              {t('problem.orderPanelOriginalProfit', '原订单公司最终利润')}
            </div>
            <div className="mt-1 text-base font-bold tabular-nums">
              {posted && order.finalProfitAmount != null
                ? cny(order.finalProfitAmount)
                : t('problem.pendingPostingCalc', '待入账后计算')}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>
              {t('problem.orderPanelProblemCount', '关联问题单数')}
            </div>
            <div className="mt-1 text-base font-bold tabular-nums">
              {order.problemCount ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>
              {t(
                'problem.orderPanelEffectiveNewLoss',
                '累计有效新增人民币损失',
              )}
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
              {cny(order.effectiveProblemNewLossAmount ?? 0)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className={styles.muted}>
              {t('problem.orderPanelAdjustedResult', '问题处理后经营结果')}
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {posted && order.adjustedOperatingResult != null
                ? cny(order.adjustedOperatingResult)
                : t('problem.pendingPostingCalc', '待入账后计算')}
            </div>
          </div>
        </div>

        {problems.length > 0 ? (
          <GridTable
            minimum={960}
            alignRight={[3, 4, 5]}
            headers={[
              t('problem.colProblem', '问题单 / 标题'),
              t('problem.colDiscoveredDate', '发现日期'),
              t('problem.colProcessConfirm', '处理 / 确认'),
              t('problem.colOriginalLoss', '销售币种损失'),
              t('problem.colCnyLoss', '人民币损失（CNY）'),
              t('problem.colCompensation', '赔付总额 / 进度'),
              t('problem.colDeduction', '例外扣提成'),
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
                      {t(
                        `problem.${problemTypeKey(item.problemType)}`,
                        (problemZh as Record<string, string>)[
                          problemTypeKey(item.problemType)
                        ],
                      )}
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
                    : `${order.currency} · ${t('problem.notRecorded', '未记录')}`}
                </td>
                <td className="quote-right tabular-nums">
                  {item.confirmedLossAmount != null ? (
                    <>
                      <strong>{cny(item.confirmedLossAmount)}</strong>
                      <div className={styles.muted}>
                        {t('problem.newLossInline', '新增计损 {amount}', {
                          amount: cny(item.newLossAmount ?? 0),
                        })}
                      </div>
                    </>
                  ) : (
                    <span className={styles.muted}>
                      {t('problem.unconfirmedLossInline', '待财务确认')}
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
                        {t(
                          'problem.compPaidUnpaidInline',
                          '已付 {paid} · 待付 {remaining}',
                          {
                            paid: cny(item.paidCompensationAmount ?? 0),
                            remaining: cny(
                              item.remainingCompensationAmount ?? 0,
                            ),
                          },
                        )}
                      </span>
                    )}
                  </div>
                </td>
                <td>
                  <DeductionStatusTag status={item.deductionStatus} />
                  {item.deductionStatus === 'PENDING' &&
                    item.deductionAmount != null && (
                      <div className={`${styles.muted} tabular-nums`}>
                        {t('problem.deductionAmountInline', '拟扣 {amount}', {
                          amount: cny(item.deductionAmount),
                        })}
                      </div>
                    )}
                </td>
              </tr>
            ))}
          </GridTable>
        ) : (
          <p className={styles.muted}>
            {t('problem.orderPanelEmpty', '当前订单暂无关联问题单')}
          </p>
        )}
      </div>
    </Panel>
  );
}
