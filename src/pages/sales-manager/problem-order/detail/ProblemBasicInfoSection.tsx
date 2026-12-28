import { Link } from '@umijs/max';
import { Panel } from '@/components/Panel';
import { useI18n } from '@/hooks/useI18n';
import problemZh from '@/locales/zh-CN/problem';
import { cny } from '@/pages/finance-manager/shared';
import { VoucherPreviewTrigger } from '@/pages/purchase-manager/shared/ui';
import {
  OrderStatusTag,
  orderDetailPath,
} from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { problemTypeKey } from '../shared';

export function ProblemBasicInfoSection({
  problem,
  canViewOrder,
}: {
  problem: Sales.Problem;
  canViewOrder: boolean;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <Panel title={t('problem.detailSectionInfo', '问题详情与原订单溯源')}>
      <div className="mt-3 grid gap-4">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldOrder', '关联原订单')}
            </dt>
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
            <dt className={styles.muted}>
              {t('problem.fieldCustomer', '客户名称')}
            </dt>
            <dd className="m-0 font-medium">{problem.customerName || '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldSalesperson', '归属销售员')}
            </dt>
            <dd className="m-0">
              {problem.salespersonName || '—'}
              {problem.agentName ? ` · ${problem.agentName}` : ''}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldDiscoveredDate', '发现日期')}
            </dt>
            <dd className="m-0 tabular-nums">{problem.discoveredDate}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.fieldProblemType', '问题类型')}
            </dt>
            <dd className="m-0">
              {problem.problemType
                ? t(
                    `problem.${problemTypeKey(problem.problemType)}`,
                    (problemZh as Record<string, string>)[
                      problemTypeKey(problem.problemType)
                    ],
                  )
                : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('problem.detailOriginalProfit', '原完结公司利润（CNY）')}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {problem.orderPosted && problem.orderOriginalFinalProfit != null
                ? cny(problem.orderOriginalFinalProfit)
                : t('problem.pendingPostingCalc', '待入账后计算')}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t(
                'problem.fieldOrderCumulativeNewLoss',
                '累计有效新增人民币损失（CNY）',
              )}
            </dt>
            <dd className="m-0 tabular-nums">
              {cny(problem.orderTotalEffectiveNewLoss)}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t(
                'problem.fieldOrderAdjustedResult',
                '问题处理后经营结果（CNY）',
              )}
            </dt>
            <dd className="m-0 font-semibold tabular-nums">
              {problem.orderPosted &&
              problem.orderAdjustedOperatingResult != null
                ? cny(problem.orderAdjustedOperatingResult)
                : t('problem.pendingPostingCalc', '待入账后计算')}
            </dd>
          </div>
        </dl>

        <div className="grid gap-3 border-t border-[var(--ant-color-border-secondary)] pt-3">
          <div>
            <div className={styles.muted}>
              {t('problem.detailDescription', '问题描述')}
            </div>
            <div className="mt-1 whitespace-pre-wrap text-sm">
              {problem.description}
            </div>
          </div>
          <div>
            <div className={styles.muted}>
              {t('problem.fieldCause', '产生原因')}
            </div>
            <div className="mt-1 whitespace-pre-wrap text-sm">
              {problem.cause}
            </div>
          </div>
          <div>
            <div className={styles.muted}>
              {t('problem.fieldResolution', '处理说明')}
            </div>
            <div className="mt-1 whitespace-pre-wrap text-sm">
              {problem.resolution ||
                t('problem.detailNoResolution', '尚未补充处理说明')}
            </div>
          </div>
          <div>
            <div className={styles.muted}>
              {t('problem.detailAttachments', '附件资料')}
            </div>
            <div className="mt-1">
              <VoucherPreviewTrigger
                attachments={problem.attachments}
                label={t('problem.detailAttachmentCount', '{count} 份附件', {
                  count: problem.attachments?.length ?? 0,
                })}
                emptyLabel={t('problem.detailNoAttachments', '暂无附件')}
                previewTitle={t('problem.detailViewAttachments', '查看附件')}
              />
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}
