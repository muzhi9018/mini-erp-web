import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { cny, isUncertainError } from '@/pages/finance-manager/shared';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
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
import { useOrderText } from './shared';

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
  const t = useOrderText();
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
        t(
          current.postingStatus === 'POSTED'
            ? 'postingAlreadyDone'
            : 'postingLegacyNotice',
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
        message.info(t('postingAlreadyDone'));
      } else {
        setReplayNotice(false);
        message.success(t('postingSuccess'));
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
        message.info(t('postingAlreadyDone'));
        refreshAfterPosting();
        return;
      }
      const code = errorCode(cause);
      setError(
        uncertain
          ? t('postingResultUncertain')
          : errorMessage(cause, t('postingFailedRetry')),
      );
      if (
        code === 'order.posting.version-conflict' ||
        code === 'order.posting.source-changed' ||
        code === 'order.completion.version-conflict'
      ) {
        setError(
          latest && latest.version !== attemptedVersion
            ? t('postingVersionChanged')
            : errorMessage(cause, t('postingFailedRetry')),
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
        title={readOnly ? t('postingResultTitle') : t('manualPostTitle')}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('close')}</Button>}
      >
        <QueryStatus
          pending={pending}
          error={loadError}
          retry={() => void query.refetch()}
          empty={!pending && !loadError ? t('completionNotYet') : undefined}
        />
      </Modal>
    );
  }

  const isPending = current.postingStatus === 'PENDING_POSTING';
  const isPosted = current.postingStatus === 'POSTED';
  const isLegacy = current.postingStatus === 'LEGACY';
  const title =
    readOnly || !isPending
      ? t('postingResultTitle')
      : current.hasPostingFailure
        ? t('retryPosting')
        : t('manualPostTitle');

  return (
    <Modal
      open
      width={760}
      title={title}
      onCancel={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>{t('close')}</Button>
          {isPending && !readOnly && (
            <Button
              type="primary"
              loading={submitting}
              disabled={submitting}
              onClick={() => void confirm()}
            >
              {t('postingConfirm')}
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
            title={t(
              replayNotice || current.alreadyPosted
                ? 'postingAlreadyDone'
                : 'postingPostedAlert',
            )}
          />
        )}
        {isPending && current.hasPostingFailure && (
          <Alert
            showIcon
            type="warning"
            title={t('postingFailedAlert')}
            description={current.lastPostingFailure?.failureReason}
          />
        )}
        {isPending && !current.hasPostingFailure && (
          <Alert showIcon type="info" title={t('postingPendingAlert')} />
        )}
        {isPending && !readOnly && (
          <Alert showIcon type="warning" title={t('postingConfirmNotice')} />
        )}
        {isLegacy && (
          <Alert showIcon type="info" title={t('postingLegacyNotice')} />
        )}
        <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
          <div>
            <dt className={styles.muted}>{t('orderNumber')}</dt>
            <dd>{orderNumber || current.orderNumber || '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('customer')}</dt>
            <dd>{customerName || current.customerName || '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('postingStatusLabel')}</dt>
            <dd>
              <PostingStatusTag
                status={current.postingStatus}
                failure={current.hasPostingFailure}
              />
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('postingCurrentVersion')}</dt>
            <dd>V{current.version}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('settlementAmount')}</dt>
            <dd>{cny(current.settlementAmount)}</dd>
          </div>
          {(current.accountId != null ||
            current.accountTitle ||
            current.accountNo) && (
            <div>
              <dt className={styles.muted}>{t('completionCompanyAccount')}</dt>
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
                  : t('postingAccountUnavailable')}
              </dd>
            </div>
          )}
          <div>
            <dt className={styles.muted}>{t('settledAt')}</dt>
            <dd>{current.settledAt ? dateText(current.settledAt) : '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('postingPlanAt')}</dt>
            <dd>
              {current.autoPostAt
                ? dateText(current.autoPostAt)
                : isLegacy
                  ? t('postingLegacy')
                  : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('postingActualAt')}</dt>
            <dd>{current.postedAt ? dateText(current.postedAt) : '—'}</dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('postingSourceLabel')}</dt>
            <dd>
              {current.postingSource === 'AUTO'
                ? t('postingSourceAuto')
                : current.postingSource === 'MANUAL'
                  ? t('postingSourceManual')
                  : '—'}
            </dd>
          </div>
          <div>
            <dt className={styles.muted}>{t('postingOperator')}</dt>
            <dd>
              {current.postingSource === 'AUTO'
                ? t('postingSystemTask')
                : current.postedByName || '—'}
            </dd>
          </div>
          {current.settlementRemark && (
            <div className="sm:col-span-2">
              <dt className={styles.muted}>{t('settlementRemark')}</dt>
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
