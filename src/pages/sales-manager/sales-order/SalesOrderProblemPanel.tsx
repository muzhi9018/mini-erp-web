import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { Button } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import problemZh from '@/locales/zh-CN/problem';
import { rememberOrderDetailReturn } from '@/models/orderFilters';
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
import { DetailEmpty, DetailPanel } from './detail/DetailPanel';
import { orderCny, orderMoney } from './shared';
import { useOrderStyles } from './style';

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
  const cancelled = order.status === 'CANCELLED';
  const posted = order.postingStatus === 'POSTED';
  const { styles: ui } = useOrderStyles();
  const remember = () =>
    rememberOrderDetailReturn({ orderId: String(order.id), tab: 'closing' });
  if (!canQuery && !canCreate) return null;
  const problems = order.problems ?? [];
  const columns: ProColumns<(typeof problems)[number]>[] = [
    {
      title: t('problem.colProblem', '问题单 / 标题'),
      key: 'problem',
      render: (_, item) => (
        <>
          <div className="font-mono text-xs font-semibold">
            {canQuery ? (
              <Link onClick={remember} to={problemDetailPath(item.id)}>
                {item.problemNumber}
              </Link>
            ) : (
              item.problemNumber
            )}
          </div>
          <small>
            {item.title} · {item.discoveredDate?.slice(0, 10)}
          </small>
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
        </>
      ),
    },
    {
      title: t('problem.colProcessConfirm', '处理 / 确认'),
      key: 'processConfirm',
      render: (_, item) => (
        <div className="grid gap-0.5 justify-items-start">
          <ProblemStatusTag status={item.status} />
          <FinanceConfirmStatusTag status={item.financeConfirmStatus} />
        </div>
      ),
    },
    {
      title: t('problem.colOriginalLoss', '销售币种损失'),
      key: 'originalLoss',
      align: 'right',
      render: (_, item) => (
        <span className="tabular-nums">
          {item.originalLossAmount != null
            ? orderMoney(item.originalLossAmount, order.currency)
            : `${order.currency} · ${t('problem.notRecorded', '未记录')}`}
        </span>
      ),
    },
    {
      title: t('order.problemLoss', '人民币损失（CNY）'),
      key: 'cnyLoss',
      align: 'right',
      render: (_, item) => (
        <div className="tabular-nums">
          {item.confirmedLossAmount != null &&
          item.financeConfirmStatus !== 'UNCONFIRMED' ? (
            <>
              <strong>{orderCny(item.confirmedLossAmount)}</strong>
              <div className={styles.muted}>
                {item.status !== 'VOIDED' &&
                  t('problem.newLossInline', '新增计损 {amount}', {
                    amount: orderCny(item.newLossAmount),
                  })}
              </div>
            </>
          ) : (
            <span className={styles.muted}>
              {t('problem.unconfirmedLossInline', '待财务确认')}
            </span>
          )}
        </div>
      ),
    },
    {
      title: t('order.problemPaid', '赔付进度（CNY）'),
      key: 'compensation',
      align: 'right',
      render: (_, item) => (
        <div className="flex flex-col items-end gap-0.5 tabular-nums">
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
                  paid: orderCny(item.paidCompensationAmount),
                  remaining: orderCny(item.remainingCompensationAmount),
                },
              )}
            </span>
          )}
        </div>
      ),
    },
    {
      title: t('order.problemDeduct', '例外扣成（CNY）'),
      key: 'deduction',
      render: (_, item) => (
        <>
          <DeductionStatusTag status={item.deductionStatus} />
          {item.deductionStatus === 'PENDING' &&
            item.deductionAmount != null && (
              <div className={`${styles.muted} tabular-nums`}>
                {t('problem.deductionAmountInline', '拟扣 {amount}', {
                  amount: orderCny(item.deductionAmount),
                })}
              </div>
            )}
        </>
      ),
    },
  ];

  const confirmed = problems.filter(
    (item) =>
      // 变更待审仍有生效中的上一版确认记录。
      item.status !== 'VOIDED' &&
      (item.financeConfirmStatus === 'CONFIRMED' ||
        item.financeConfirmStatus === 'CHANGE_PENDING'),
  ).length;
  const pending = cancelled
    ? t('order.notApplicable', '不适用')
    : t('order.awaitPosting', '待入账后确认');
  return (
    <DetailPanel
      padded
      description={t(
        'order.problemNote',
        '默认公司承担，不因问题损失重算原销售提成、代理佣金或工资。',
      )}
      title={t(
        'problem.orderPanelTitle',
        '关联问题订单与处理后经营结果（只读）',
      )}
      action={
        canQuery || canCreate ? (
          <Button
            onClick={() => {
              remember();
              history.push(
                canQuery
                  ? problemPath
                  : `${problemCreatePath}?orderId=${encodeURIComponent(String(order.id))}`,
              );
            }}
          >
            {t('problem.goProblemList', '前往问题订单')}
          </Button>
        ) : undefined
      }
    >
      {canQuery && (
        <div className="grid min-w-0 gap-[18px] [&>*]:min-w-0">
          <div className={ui.problemMetrics}>
            <div>
              <span>{t('order.originalProfit', '原完结公司利润（CNY）')}</span>
              <strong>
                {posted ? orderCny(order.finalProfitAmount) : pending}
              </strong>
              <small>{t('order.keepProfit', '原入账快照保留不变')}</small>
            </div>
            <div>
              <span>{t('order.problemTotal', '关联问题单')}</span>
              <strong>
                {t('order.problemSheets', '{count} 张', {
                  count: order.problemCount ?? order.problems?.length ?? '—',
                })}
              </strong>
              <small>
                {t('order.confirmedSheets', '有效已确认 {count} 张', {
                  count: order.problems ? confirmed : '—',
                })}
              </small>
            </div>
            <div data-loss={Number(order.effectiveProblemNewLossAmount) > 0}>
              <span>
                {t(
                  'problem.orderPanelEffectiveNewLoss',
                  '累计有效新增人民币损失（CNY）',
                )}
              </span>
              <strong>{orderCny(order.effectiveProblemNewLossAmount)}</strong>
              <small>{t('order.lossOnce', '仅计入一次，不含原币折算')}</small>
            </div>
            <div>
              <span>
                {t(
                  'problem.orderPanelAdjustedResult',
                  '问题处理后经营结果（CNY）',
                )}
              </span>
              <strong>
                {posted ? orderCny(order.adjustedOperatingResult) : pending}
              </strong>
              <small>
                {t('order.resultFormula', '原入账利润 − 累计有效新增损失')}
              </small>
            </div>
          </div>
          {problems.length > 0 ? (
            <div className={ui.recordTable}>
              <ProTable<(typeof problems)[number]>
                rowKey={(item) => String(item.id)}
                columns={columns}
                dataSource={problems}
                search={false}
                options={false}
                dateFormatter="string"
                pagination={false}
                toolBarRender={false}
                cardProps={false}
                scroll={{ x: 960 }}
              />
            </div>
          ) : order.problemCount === 0 ||
            (order.problems && order.problemCount == null) ? (
            <DetailEmpty
              title={t('order.noProblems', '暂无关联问题单')}
              description={t(
                'order.noProblemsHint',
                '订单如发生客诉、损失或赔付，请在“销售管理 › 问题订单”中独立建单处理；本页仅只读汇总结果。',
              )}
            />
          ) : (
            <DetailEmpty
              title={t('order.problemUnavailable', '关联问题单明细暂不可用')}
            />
          )}
        </div>
      )}
    </DetailPanel>
  );
}
