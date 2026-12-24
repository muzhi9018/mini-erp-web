import { useQuery } from '@tanstack/react-query';
import { Link } from '@umijs/max';
import { Alert, Button, DatePicker, Empty, Modal, Spin, Tag } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  businessMonthText,
  cny,
  cny6,
  toCents,
} from '@/pages/finance-manager/shared';
import { previewAgentPayouts } from '@/services/finance/payouts';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import GenerateModal, { type GenerateTarget } from '../payouts/GenerateModal';
import { payoutDetailPath } from '../payouts/path';
import {
  currentTaipeiMonth,
  monthToDayjs,
  PayoutFailureList,
  PayoutPaymentStateTag,
  PayoutPendingPostingAlert,
  PayoutReviewStatusTag,
  payoutBlockKey,
} from '../payouts/shared';

export default function AgentGenerateModal({
  initialMonth,
  inherited,
  canGeneratePermission,
  canOpenOrder,
  onClose,
  onFinished,
}: {
  initialMonth: string;
  inherited: boolean;
  canGeneratePermission: boolean;
  canOpenOrder: boolean;
  onClose: () => void;
  onFinished: () => Promise<unknown> | unknown;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const scopeKey = useFinanceScopeKey();
  useRestoreFocus();
  const [month, setMonth] = useState(initialMonth);
  const [generateTargets, setGenerateTargets] = useState<GenerateTarget[]>();

  const previewQuery = useQuery({
    queryKey: ['agent-payout-preview', scopeKey, month, 'generate-flow'],
    queryFn: () => previewAgentPayouts(month),
    retry: false,
  });
  const preview = previewQuery.data;
  const agents = preview?.agents ?? [];
  const failures = preview?.failures ?? [];
  const futureMonth = month > currentTaipeiMonth();
  const generatable = agents.filter(
    (row) =>
      row.payoutId == null &&
      row.canGenerate &&
      preview?.canGenerate &&
      !preview?.pendingPosting &&
      !futureMonth,
  );
  const toTarget = (row: Finance.AgentPayoutPreviewAgent): GenerateTarget => ({
    id: row.agentId,
    name: row.agentName,
    eligible: Boolean(
      row.payoutId == null &&
        row.canGenerate &&
        preview?.canGenerate &&
        !preview?.pendingPosting &&
        !futureMonth,
    ),
    amount: Number.isFinite(Number(row.amount))
      ? Number(row.amount)
      : undefined,
    detail: `${t('finance.payoutPreviewOrderCount', '佣金笔数')} ${row.orderCount} · ${t('finance.payoutAmount', '应发合计')} ${cny(row.amount)}`,
    disabledReason:
      row.payoutId != null || !row.canGenerate
        ? t(
            'finance.payoutBlockCommissionExisting',
            '本期代理佣金单均已生成，已生成单据不覆盖、不重建。',
          )
        : !preview?.canGenerate
          ? preview?.blockMessage ||
            t(
              'finance.payoutGenerateCommissionNoPermission',
              '当前账号无权生成代理佣金单，仅可查看月度预览。',
            )
          : undefined,
  });
  const blockKey = payoutBlockKey(preview?.blockCode);
  const blockText =
    preview?.blockMessage ||
    (blockKey
      ? t(
          `finance.${blockKey}`,
          (financeZh as Record<string, string>)[blockKey],
          { month: businessMonthText(preview?.payoutMonth) },
        )
      : undefined);

  return (
    <>
      <Modal
        open
        width={880}
        title={t('finance.payoutAgentGenerateTitle', '生成月度佣金结算')}
        onCancel={onClose}
        footer={
          <Button onClick={onClose}>
            {t('finance.payoutGenerateClose', '关闭')}
          </Button>
        }
        styles={{ body: { padding: '16px 22px 22px' } }}
      >
        <div className="grid gap-3.5">
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {t(
              'finance.payoutAgentGenerateSubtitle',
              '选择发放月份后，归集该代理上月全部完结订单佣金（含 A1 与 A2），核对后一次全额发放。',
            )}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-3">
            <div className="grid gap-[5px] text-xs text-[var(--ant-color-text-secondary)]">
              <span>
                {t('finance.payoutAgentGenerateMonth', '计划发放月份')}
              </span>
              <DatePicker
                picker="month"
                format="YYYY-MM"
                aria-label={t(
                  'finance.payoutAgentGenerateMonth',
                  '计划发放月份',
                )}
                value={monthToDayjs(month)}
                onChange={(value) => {
                  if (value) setMonth(value.format('YYYY-MM'));
                }}
              />
            </div>
            {inherited && (
              <span className="text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'finance.payoutAgentGenerateInherit',
                  '已继承当前列表的发放月份筛选：{month}',
                  {
                    month: businessMonthText(initialMonth),
                  },
                )}
              </span>
            )}
            {canGeneratePermission && generatable.length > 0 && (
              <Button
                type="primary"
                onClick={() => setGenerateTargets(generatable.map(toTarget))}
              >
                {t('finance.payoutPreviewGenerateAll', '生成全部可生成佣金单')}
              </Button>
            )}
          </div>
          <p className="m-0 text-xs text-[var(--ant-color-text-secondary)]">
            {t(
              'finance.payoutAgentGenerateDoneHint',
              '生成后请继续核对、复核，并在付款管理按整单全额发放；本流程不自动付款。',
            )}
          </p>

          {previewQuery.isPending ? (
            <div className="flex justify-center py-8">
              <Spin />
            </div>
          ) : previewQuery.error ? (
            <Alert
              showIcon
              type="error"
              title={errorMessage(
                previewQuery.error,
                t('finance.payoutActionFailed', '操作失败，请重试'),
              )}
              action={
                <Button
                  size="small"
                  onClick={() => void previewQuery.refetch()}
                >
                  {t('finance.payoutQuery', '查询')}
                </Button>
              }
            />
          ) : preview ? (
            <div className="grid min-w-0 grid-cols-1 gap-3">
              <PayoutPendingPostingAlert
                pending={preview.pendingPosting}
                message={preview.pendingPostingMessage}
                canOpenOrder={canOpenOrder}
              />
              {canGeneratePermission &&
                preview.blockCode &&
                preview.blockCode !== 'PENDING_POSTING' && (
                  <Alert showIcon type="warning" title={blockText} />
                )}
              {!canGeneratePermission && (
                <Alert
                  showIcon
                  type="info"
                  title={t(
                    'finance.payoutGenerateCommissionNoPermission',
                    '当前账号无权生成代理佣金单，仅可查看月度预览。',
                  )}
                />
              )}
              {canGeneratePermission &&
                preview.canGenerate === false &&
                !preview.pendingPosting &&
                !preview.blockCode &&
                agents.length > 0 &&
                generatable.length === 0 && (
                  <Alert
                    showIcon
                    type="info"
                    title={t(
                      'finance.payoutBlockCommissionExisting',
                      '本期代理佣金单均已生成，已生成单据不覆盖、不重建。',
                    )}
                  />
                )}
              {agents.length ? (
                <div className="grid min-w-0 grid-cols-1 gap-3">
                  {agents.map((agent) => {
                    const hasGeneratedPayout = agent.payoutId != null;
                    const existingAmount = hasGeneratedPayout
                      ? toCents(agent.existingPayoutAmount)
                      : null;
                    const previewAmount = toCents(agent.amount);
                    const existingAmountMissing =
                      hasGeneratedPayout && existingAmount == null;
                    const mismatch =
                      hasGeneratedPayout &&
                      existingAmount != null &&
                      previewAmount != null &&
                      existingAmount !== previewAmount;
                    return (
                      <div
                        key={String(agent.agentId)}
                        className="min-w-0 max-w-full rounded-lg border border-solid border-[var(--ant-color-border-secondary)] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong>{agent.agentName}</strong>
                            <span className={`${styles.muted} text-xs`}>
                              {t('finance.payoutPreviewOrderCount', '佣金笔数')}{' '}
                              {agent.orderCount}
                            </span>
                            <span className="font-medium tabular-nums">
                              <span className={`${styles.muted} mr-1 text-xs`}>
                                {t(
                                  'finance.payoutPreviewCurrentAmount',
                                  '当前预览合计',
                                )}
                              </span>
                              {cny(agent.amount)}
                            </span>
                            {hasGeneratedPayout && (
                              <span className="text-xs tabular-nums">
                                <span className={`${styles.muted} mr-1`}>
                                  {t(
                                    'finance.payoutPreviewExistingAmount',
                                    '已生成单据金额',
                                  )}
                                </span>
                                {existingAmountMissing
                                  ? t(
                                      'finance.payoutPreviewExistingAmountUnavailable',
                                      '暂时无法获取',
                                    )
                                  : cny(agent.existingPayoutAmount)}
                              </span>
                            )}
                            {mismatch && (
                              <Tag color="orange">
                                {t(
                                  'finance.payoutPreviewAmountMismatch',
                                  '金额不一致',
                                )}
                              </Tag>
                            )}
                            {hasGeneratedPayout ? (
                              <>
                                <PayoutReviewStatusTag
                                  status={agent.payoutStatus}
                                />
                                <PayoutPaymentStateTag
                                  state={agent.paymentState}
                                />
                              </>
                            ) : (
                              <Tag>
                                {t(
                                  'finance.payoutPreviewNotGenerated',
                                  '未生成',
                                )}
                              </Tag>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {agent.payoutId != null && (
                              <Link
                                to={payoutDetailPath(
                                  'COMMISSION',
                                  agent.payoutId,
                                )}
                              >
                                {agent.payoutNumber ||
                                  t('finance.payoutOpenPayout', '查看佣金单')}
                              </Link>
                            )}
                            {!hasGeneratedPayout &&
                              agent.canGenerate &&
                              canGeneratePermission &&
                              preview.canGenerate &&
                              !preview.pendingPosting &&
                              !futureMonth && (
                                <Button
                                  size="small"
                                  type="primary"
                                  onClick={() =>
                                    setGenerateTargets([toTarget(agent)])
                                  }
                                >
                                  {t(
                                    'finance.payoutActionGenerateAgent',
                                    '生成佣金单',
                                  )}
                                </Button>
                              )}
                          </div>
                        </div>
                        {mismatch && (
                          <Alert
                            showIcon
                            type="warning"
                            className="mt-2"
                            title={t(
                              'finance.payoutPreviewAmountMismatchNote',
                              '已生成单据金额 {generated}，当前预览金额 {preview}；原单不自动覆盖，差额请按正向补发处理。',
                              {
                                generated: cny(agent.existingPayoutAmount),
                                preview: cny(agent.amount),
                              },
                            )}
                          />
                        )}
                        {existingAmountMissing && (
                          <Alert
                            showIcon
                            type="warning"
                            className="mt-2"
                            title={t(
                              'finance.payoutPreviewExistingAmountMissingNote',
                              '已生成佣金单，但已生成单据金额暂时无法获取，请重新读取预览或查看单据详情核对，切勿重复生成。',
                            )}
                            action={
                              <Button
                                size="small"
                                onClick={() => void previewQuery.refetch()}
                              >
                                {t('finance.payoutQuery', '查询')}
                              </Button>
                            }
                          />
                        )}
                        {agent.items?.length ? (
                          <div className="mt-2 min-w-0 max-w-full">
                            <GridTable
                              minimum={1080}
                              alignRight={[4, 5, 6]}
                              headers={[
                                t('finance.payoutOrderNumber', '来源订单'),
                                t('finance.payoutCustomer', '客户'),
                                t('finance.payoutColPerson', '人员'),
                                t(
                                  'finance.payoutCompletionMonth',
                                  '完结归属月',
                                ),
                                t('finance.payoutAgentA1', '逐单 A1 合计'),
                                t('finance.payoutAgentA2', '逐单 A2 合计'),
                                t('finance.payoutAgentAmount', '佣金合计'),
                              ]}
                            >
                              {(agent.items ?? []).map((item) => (
                                <tr key={String(item.id ?? item.completionId)}>
                                  <td className={styles.listTitle}>
                                    {canOpenOrder && item.orderId ? (
                                      <Link
                                        to={`/sales-manager/sales-order/${encodeURIComponent(String(item.orderId))}`}
                                      >
                                        {item.orderNumber || '—'}
                                      </Link>
                                    ) : (
                                      <strong>{item.orderNumber || '—'}</strong>
                                    )}
                                  </td>
                                  <td>{item.customerName || '—'}</td>
                                  <td>{item.salespersonName || '—'}</td>
                                  <td className="whitespace-nowrap">
                                    {item.completionMonth || '—'}
                                    {item.postedAt && (
                                      <div className={styles.muted}>
                                        {dateText(item.postedAt)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="quote-right whitespace-nowrap">
                                    {cny6(item.agentCommissionShare)}
                                  </td>
                                  <td className="quote-right whitespace-nowrap">
                                    {cny6(item.agentProfitShare)}
                                  </td>
                                  <td className="quote-right whitespace-nowrap">
                                    <strong>{cny(item.amount)}</strong>
                                  </td>
                                </tr>
                              ))}
                            </GridTable>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t(
                    'finance.payoutAgentGenerateNoSource',
                    '该发放月没有已入账的代理佣金来源。',
                  )}
                />
              )}
              <PayoutFailureList
                title={t('finance.payoutPreviewFailures', '失败记录')}
                failures={failures}
              />
            </div>
          ) : null}
        </div>
      </Modal>
      {generateTargets && (
        <GenerateModal
          kind="COMMISSION"
          payoutMonth={month}
          targets={generateTargets}
          hint={t(
            'finance.payoutPreviewGenerateAllHint',
            '将依次为 {count} 位代理逐人生成佣金单，每人独立请求，生成后需复核并整单发放，不自动付款。',
            {
              count: generateTargets.length,
            },
          )}
          onClose={() => setGenerateTargets(undefined)}
          onFinished={async () => {
            await previewQuery.refetch({ throwOnError: true });
            await onFinished();
          }}
        />
      )}
    </>
  );
}
