import { useQuery } from '@tanstack/react-query';
import { Link } from '@umijs/max';
import { Alert, Button, DatePicker, Empty, Modal, Spin, Tag } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  businessMonthText,
  cny,
  cny6,
  toCents,
  useFinanceText,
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
  const f = useFinanceText();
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
    detail: `${f('payoutPreviewOrderCount')} ${row.orderCount} · ${f('payoutAmount')} ${cny(row.amount)}`,
    disabledReason:
      row.payoutId != null || !row.canGenerate
        ? f('payoutBlockCommissionExisting')
        : !preview?.canGenerate
          ? preview?.blockMessage || f('payoutGenerateCommissionNoPermission')
          : undefined,
  });
  const blockKey = payoutBlockKey(preview?.blockCode);
  const blockText =
    preview?.blockMessage ||
    (blockKey
      ? f(blockKey, { month: businessMonthText(preview?.payoutMonth) })
      : undefined);

  return (
    <>
      <Modal
        open
        width={880}
        title={f('payoutAgentGenerateTitle')}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{f('payoutGenerateClose')}</Button>}
        styles={{ body: { padding: '16px 22px 22px' } }}
      >
        <div className="grid gap-3.5">
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {f('payoutAgentGenerateSubtitle')}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-3">
            <div className="grid gap-[5px] text-xs text-[var(--ant-color-text-secondary)]">
              <span>{f('payoutAgentGenerateMonth')}</span>
              <DatePicker
                picker="month"
                format="YYYY-MM"
                aria-label={f('payoutAgentGenerateMonth')}
                value={monthToDayjs(month)}
                onChange={(value) => {
                  if (value) setMonth(value.format('YYYY-MM'));
                }}
              />
            </div>
            {inherited && (
              <span className="text-xs text-[var(--ant-color-text-secondary)]">
                {f('payoutAgentGenerateInherit', {
                  month: businessMonthText(initialMonth),
                })}
              </span>
            )}
            {canGeneratePermission && generatable.length > 0 && (
              <Button
                type="primary"
                onClick={() => setGenerateTargets(generatable.map(toTarget))}
              >
                {f('payoutPreviewGenerateAll')}
              </Button>
            )}
          </div>
          <p className="m-0 text-xs text-[var(--ant-color-text-secondary)]">
            {f('payoutAgentGenerateDoneHint')}
          </p>

          {previewQuery.isPending ? (
            <div className="flex justify-center py-8">
              <Spin />
            </div>
          ) : previewQuery.error ? (
            <Alert
              showIcon
              type="error"
              title={errorMessage(previewQuery.error, f('payoutActionFailed'))}
              action={
                <Button
                  size="small"
                  onClick={() => void previewQuery.refetch()}
                >
                  {f('payoutQuery')}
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
                  title={f('payoutGenerateCommissionNoPermission')}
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
                    title={f('payoutBlockCommissionExisting')}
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
                              {f('payoutPreviewOrderCount')} {agent.orderCount}
                            </span>
                            <span className="font-medium tabular-nums">
                              <span className={`${styles.muted} mr-1 text-xs`}>
                                {f('payoutPreviewCurrentAmount')}
                              </span>
                              {cny(agent.amount)}
                            </span>
                            {hasGeneratedPayout && (
                              <span className="text-xs tabular-nums">
                                <span className={`${styles.muted} mr-1`}>
                                  {f('payoutPreviewExistingAmount')}
                                </span>
                                {existingAmountMissing
                                  ? f('payoutPreviewExistingAmountUnavailable')
                                  : cny(agent.existingPayoutAmount)}
                              </span>
                            )}
                            {mismatch && (
                              <Tag color="orange">
                                {f('payoutPreviewAmountMismatch')}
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
                              <Tag>{f('payoutPreviewNotGenerated')}</Tag>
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
                                {agent.payoutNumber || f('payoutOpenPayout')}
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
                                  {f('payoutActionGenerateAgent')}
                                </Button>
                              )}
                          </div>
                        </div>
                        {mismatch && (
                          <Alert
                            showIcon
                            type="warning"
                            className="mt-2"
                            title={f('payoutPreviewAmountMismatchNote', {
                              generated: cny(agent.existingPayoutAmount),
                              preview: cny(agent.amount),
                            })}
                          />
                        )}
                        {existingAmountMissing && (
                          <Alert
                            showIcon
                            type="warning"
                            className="mt-2"
                            title={f('payoutPreviewExistingAmountMissingNote')}
                            action={
                              <Button
                                size="small"
                                onClick={() => void previewQuery.refetch()}
                              >
                                {f('payoutQuery')}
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
                                f('payoutOrderNumber'),
                                f('payoutCustomer'),
                                f('payoutColPerson'),
                                f('payoutCompletionMonth'),
                                f('payoutAgentA1'),
                                f('payoutAgentA2'),
                                f('payoutAgentAmount'),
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
                  description={f('payoutAgentGenerateNoSource')}
                />
              )}
              <PayoutFailureList
                title={f('payoutPreviewFailures')}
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
          hint={f('payoutPreviewGenerateAllHint', {
            count: generateTargets.length,
          })}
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
