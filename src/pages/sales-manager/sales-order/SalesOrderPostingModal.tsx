import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { isUncertainError } from '@/pages/finance-manager/shared';
import {
  getPostingResult,
  postCompletion,
} from '@/services/finance/salesOrderFinance';
import { useStyles } from '../shared/style';
import { dateText, errorMessage, QueryStatus } from '../shared/ui';
import {
  CompletionBreakdown,
  errorCode,
  PostingStatusTag,
} from './completionShared';
import { orderCny } from './shared';

export default function SalesOrderPostingModal({
  orderId,
  orderNumber,
  customerName,
  readOnly = false,
  onClose,
  onSaved,
}: {
  orderId: Sales.Id;
  orderNumber?: string;
  customerName?: string | null;
  readOnly?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  const refreshFinance = useFinanceRefresh();
  const [override, setOverride] =
    useState<Finance.SalesOrderCompletion | null>();
  const [error, setError] = useState<string>();
  const [replayNotice, setReplayNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const query = useQuery({
    queryKey: ['order-posting-result', orderId],
    queryFn: () => getPostingResult(orderId),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const current = override === undefined ? query.data : override;
  const pending = override === undefined && query.isPending;
  const loadError = override === undefined ? query.error : undefined;

  useUnsavedChanges(submitting, undefined, submitting);

  const invalidateRelated = () => {
    for (const queryKey of [
      ['orders'],
      ['order', orderId],
      ['order-completion', orderId],
      ['order-completion-eligibility', orderId],
      ['order-completion-revisions', orderId],
      ['posting-failures', orderId],
      ['order-changes', orderId],
      ['sales-commissions'],
      ['sales-commission-stat'],
      ['agent-commissions'],
      ['agent-commission-stat'],
    ]) {
      void client.invalidateQueries({ queryKey });
    }
  };

  const refreshAfterPosting = () => {
    refreshFinance(['account', 'ledger', 'purchase']);
    invalidateRelated();
    onSaved();
  };

  const confirm = async () => {
    if (submittingRef.current || !current) return;
    if (current.postingStatus !== 'PENDING_POSTING') {
      setError(
        current.postingStatus === 'POSTED'
          ? t(
              'order.postingAlreadyDone',
              '订单已入账，无需重复操作；已显示原入账结果。',
            )
          : t(
              'order.postingLegacyNotice',
              '历史完结记录仅保留只读查询，不参与自动入账、修订或正式计提。',
            ),
      );
      return;
    }
    const attemptedVersion = current.version;
    submittingRef.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      const result = await postCompletion({
        orderId,
        version: attemptedVersion,
      });
      setOverride(result);
      if (result.alreadyPosted) {
        setReplayNotice(true);
        message.info(
          t(
            'order.postingAlreadyDone',
            '订单已入账，无需重复操作；已显示原入账结果。',
          ),
        );
      } else {
        setReplayNotice(false);
        message.success(
          t('order.postingSuccess', '入账成功，收入流水与正式计提已生效。'),
        );
      }
      refreshAfterPosting();
    } catch (cause) {
      const uncertain = isUncertainError(cause);
      let latest: Finance.SalesOrderCompletion | null | undefined;
      try {
        latest = await getPostingResult(orderId);
        setOverride(latest ?? null);
      } catch {
        // Keep the original failure message and allow an explicit retry.
      }
      if (latest?.postingStatus === 'POSTED') {
        setReplayNotice(true);
        message.info(
          t(
            'order.postingAlreadyDone',
            '订单已入账，无需重复操作；已显示原入账结果。',
          ),
        );
        refreshAfterPosting();
        return;
      }
      const code = errorCode(cause);
      setError(
        uncertain
          ? t(
              'order.postingResultUncertain',
              '入账结果尚未确认，已重新读取订单真实状态；请核对后再操作，不要重复入账。',
            )
          : errorMessage(
              cause,
              t('order.postingFailedRetry', '入账失败，请核对失败原因后重试。'),
            ),
      );
      if (
        code === 'order.posting.version-conflict' ||
        code === 'order.posting.source-changed' ||
        code === 'order.completion.version-conflict'
      ) {
        setError(
          latest && latest.version !== attemptedVersion
            ? t(
                'order.postingVersionChanged',
                '订单完结资料已更新，请核对最新版本与金额后再次确认。',
              )
            : errorMessage(
                cause,
                t(
                  'order.postingFailedRetry',
                  '入账失败，请核对失败原因后重试。',
                ),
              ),
        );
      }
      invalidateRelated();
      refreshFinance(['purchase']);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (pending || loadError || !current) {
    return (
      <Modal
        open
        width={760}
        title={
          readOnly
            ? t('order.postingResultTitle', '入账结果')
            : t('order.manualPostTitle', '手动入账确认')
        }
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('order.close', '关闭')}</Button>}
      >
        <QueryStatus
          pending={pending}
          error={loadError}
          retry={() => void query.refetch()}
          empty={
            !pending && !loadError
              ? t('order.completionNotYet', '尚未完结')
              : undefined
          }
        />
      </Modal>
    );
  }

  const isPending = current.postingStatus === 'PENDING_POSTING';
  const isPosted = current.postingStatus === 'POSTED';
  const isLegacy = current.postingStatus === 'LEGACY';
  const title =
    readOnly || !isPending
      ? t('order.postingResultTitle', '入账结果')
      : current.hasPostingFailure
        ? t('order.retryPosting', '重试手动入账')
        : t('order.manualPostTitle', '手动入账确认');

  return (
    <Modal
      open
      width={760}
      title={title}
      onCancel={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>{t('order.close', '关闭')}</Button>
          {isPending && !readOnly && (
            <Button
              type="primary"
              loading={submitting}
              disabled={submitting}
              onClick={() => void confirm()}
            >
              {t('order.postingConfirm', '确认入账并锁定')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack} inert={submitting}>
        {isPosted && (
          <Alert
            showIcon
            type={replayNotice || current.alreadyPosted ? 'info' : 'success'}
            title={
              replayNotice || current.alreadyPosted
                ? t(
                    'order.postingAlreadyDone',
                    '订单已入账，无需重复操作；已显示原入账结果。',
                  )
                : t(
                    'order.postingPostedAlert',
                    '订单已入账，收入流水、销售提成、代理佣金与公司最终利润已冻结。',
                  )
            }
          />
        )}
        {isPending && current.hasPostingFailure && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.postingFailedAlert',
              '最近一次入账失败，订单仍为待入账；余额、流水及计提未形成部分结果。',
            )}
            description={current.lastPostingFailure?.failureReason}
          />
        )}
        {isPending && !current.hasPostingFailure && (
          <Alert
            showIcon
            type="info"
            title={t(
              'order.postingPendingAlert',
              '订单已完结，当前为待入账状态；尚未增加公司账户余额，也未生成正式计提。',
            )}
          />
        )}
        {isPending && !readOnly && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.postingConfirmNotice',
              '入账成功后将增加公司账户余额、生成唯一收入流水，并冻结销售净提成、代理佣金及公司最终利润；入账后财务数据永久锁定。',
            )}
          />
        )}
        {isLegacy && (
          <Alert
            showIcon
            type="info"
            title={t(
              'order.postingLegacyNotice',
              '历史完结记录仅保留只读查询，不参与自动入账、修订或正式计提。',
            )}
          />
        )}
        <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
          <div>
            <dt className={styles.muted}>
              {t('order.orderNumber', '订单号 / 来源')}
            </dt>
            <dd>{orderNumber || current.orderNumber || '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('order.customer', '客户')}</dt>
            <dd>{customerName || current.customerName || '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('order.postingStatusLabel', '入账状态')}
            </dt>
            <dd>
              <PostingStatusTag
                status={current.postingStatus}
                failure={current.hasPostingFailure}
              />
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('order.postingCurrentVersion', '当前完结版本')}
            </dt>
            <dd>V{current.version}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('order.settlementAmount', '实际人民币结算金额（CNY）')}
            </dt>
            <dd>{orderCny(current.settlementAmount)}</dd>
          </div>
          {(current.accountId != null ||
            current.accountTitle ||
            current.accountNo) && (
            <div>
              <dt className={styles.muted}>
                {t('order.completionCompanyAccount', '公司入账账户')}
              </dt>
              <dd className="break-words">
                {current.accountTitle || current.accountNo
                  ? [
                      current.accountTitle,
                      current.accountName,
                      current.accountNo,
                      [current.bankName, current.branchName]
                        .filter(Boolean)
                        .join(' / '),
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : t(
                      'order.postingAccountUnavailable',
                      '未读取到公司入账账户资料。',
                    )}
              </dd>
            </div>
          )}
          <div>
            <dt className={styles.muted}>
              {t('order.settledAt', '实际结算时间')}
            </dt>
            <dd>{current.settledAt ? dateText(current.settledAt) : '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('order.postingPlanAt', '计划自动入账时间')}
            </dt>
            <dd>
              {current.autoPostAt
                ? dateText(current.autoPostAt)
                : isLegacy
                  ? t('order.postingLegacy', '历史完结')
                  : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('order.postingActualAt', '实际入账时间')}
            </dt>
            <dd>{current.postedAt ? dateText(current.postedAt) : '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('order.postingSourceLabel', '入账方式')}
            </dt>
            <dd>
              {current.postingSource === 'AUTO'
                ? t('order.postingSourceAuto', '自动入账')
                : current.postingSource === 'MANUAL'
                  ? t('order.postingSourceManual', '手动入账')
                  : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>
              {t('order.postingOperator', '入账操作人')}
            </dt>
            <dd>
              {current.postingSource === 'AUTO'
                ? t('order.postingSystemTask', '系统任务')
                : current.postedByName || '—'}
            </dd>
          </div>
          {current.settlementRemark && (
            <div className="sm:col-span-2">
              <dt className={styles.muted}>
                {t('order.settlementRemark', '结算说明')}
              </dt>
              <dd className="whitespace-pre-wrap break-words">
                {current.settlementRemark}
              </dd>
            </div>
          )}
        </dl>
        <CompletionBreakdown
          data={current}
          preview={isPending}
          legacy={isLegacy}
        />
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
