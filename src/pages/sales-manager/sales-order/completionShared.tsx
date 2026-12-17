import { useAccess } from '@umijs/max';
import { Alert, Button, Tag } from 'antd';
import type { ReactNode } from 'react';
import { cny, cny6 } from '@/pages/finance-manager/shared';
import { purchaseDetailPath } from '@/pages/purchase-manager/shared/ui';
import { useStyles as useOrderStyles } from '../shared/style';
import { dateText, GridTable, QueryStatus } from '../shared/ui';
import { orderDetailPath, useOrderText } from './shared';

export function errorCode(error: unknown): string {
  const detail = error as
    | {
        info?: { code?: string | number };
        response?: { data?: { code?: string | number } };
      }
    | undefined;
  const code = detail?.info?.code ?? detail?.response?.data?.code;
  return code == null ? '' : String(code);
}

export function PostingStatusTag({
  status,
  failure,
}: {
  status?: Finance.PostingStatus | null;
  failure?: boolean | null;
}) {
  const t = useOrderText();
  if (!status) return null;
  const color =
    status === 'POSTED'
      ? 'green'
      : status === 'LEGACY'
        ? 'default'
        : failure
          ? 'red'
          : 'gold';
  const label =
    status === 'POSTED'
      ? t('postingPosted')
      : status === 'LEGACY'
        ? t('postingLegacy')
        : failure
          ? t('postingFailed')
          : t('postingPending');
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Tag color={color}>{label}</Tag>
      {status === 'PENDING_POSTING' && failure && (
        <Tag color="orange">{t('postingFailedStillPending')}</Tag>
      )}
    </span>
  );
}

export function VoucherLinks({
  attachments,
  empty,
}: {
  attachments?: Finance.Attachment[] | null;
  empty?: ReactNode;
}) {
  if (!attachments?.length) return <>{empty ?? '—'}</>;
  return (
    <ul className="m-0 grid gap-1 pl-4">
      {attachments.map((file) => (
        <li key={String(file.id)} className="break-words">
          {file.previewUrl ? (
            <a
              href={file.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {file.originalName || `#${file.id}`}
            </a>
          ) : (
            <span>{file.originalName || `#${file.id}`}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function CompletionBreakdown({
  data,
  preview,
  legacy,
}: {
  data?: Partial<Finance.SalesOrderCompletion> | null;
  preview?: boolean;
  legacy?: boolean;
}) {
  const t = useOrderText();
  const { styles } = useOrderStyles();
  if (!data) return null;
  return (
    <div className="grid gap-2">
      <span className={styles.muted}>
        {legacy
          ? t('postingLegacyNotice')
          : preview
            ? t('postingPreviewNotice')
            : t('postingFrozenNotice')}
      </span>
      <dl className={`${styles.total} !mt-0`}>
        <div>
          <dt>{t('settlementAmount')}</dt>
          <dd>{cny(data.settlementAmount)}</dd>
        </div>
        <div>
          <dt>{t('purchaseCost')}</dt>
          <dd>{cny(data.purchaseCostAmount)}</dd>
        </div>
        <div>
          <dt>{t('otherCost')}</dt>
          <dd>{cny(data.otherCostAmount)}</dd>
        </div>
        <div>
          <dt>{t('totalCost')}</dt>
          <dd>{cny(data.totalCostAmount)}</dd>
        </div>
        <div>
          <dt>{t('profit')}</dt>
          <dd>{cny(data.profitAmount)}</dd>
        </div>
        <div>
          <dt>{t('commissionBase')}</dt>
          <dd>{cny(data.commissionBase)}</dd>
        </div>
        <div>
          <dt>{t('grossCommission')}</dt>
          <dd>{cny6(data.grossCommission)}</dd>
        </div>
        <div>
          <dt>{t('agentCommissionShare')}</dt>
          <dd>{cny6(data.agentCommissionShare)}</dd>
        </div>
        <div>
          <dt>{t('agentProfitShare')}</dt>
          <dd>{cny6(data.agentProfitShare)}</dd>
        </div>
        <div>
          <dt>{t('salesNetCommission')}</dt>
          <dd>{cny(data.salespersonAmount)}</dd>
        </div>
        <div>
          <dt>{t('agentCommission')}</dt>
          <dd>{cny(data.agentAmount)}</dd>
        </div>
        <div>
          <dt>{t('finalProfit')}</dt>
          <dd>{cny(data.finalProfitAmount)}</dd>
        </div>
      </dl>
    </div>
  );
}

export function CompletionBlockers({
  orderId,
  eligibility,
  pending,
  error,
  retry,
  onShowPayments,
}: {
  orderId: Sales.Id;
  eligibility?: Finance.OrderCompletionEligibility;
  pending?: boolean;
  error?: unknown;
  retry?: () => void;
  onShowPayments?: () => void;
}) {
  const t = useOrderText();
  const { hasPermission } = useAccess();
  if (pending || error) {
    return <QueryStatus pending={pending} error={error} retry={retry} />;
  }
  if (!eligibility) return null;
  const canOpenPurchase = hasPermission(
    'purchase-manager:purchase-order:query',
  );
  if (eligibility.completable) {
    return (
      <Alert showIcon type="success" title={t('eligibilityCompletable')} />
    );
  }
  return (
    <Alert
      showIcon
      type="warning"
      title={t('eligibilityBlocked')}
      description={
        eligibility.blockers.length ? (
          <ul className="m-0 grid gap-1 pl-4">
            {eligibility.blockers.map((blocker) => (
              <li
                key={`${blocker.type}-${blocker.code}-${blocker.purchaseOrderId ?? ''}-${blocker.message}`}
              >
                <strong>
                  {blocker.type === 'PURCHASE'
                    ? t('completionBlockerPurchase')
                    : blocker.type === 'PAYMENT'
                      ? t('completionBlockerPayment')
                      : t('completionBlockerOrder')}
                </strong>
                : {blocker.message}
                {blocker.type === 'PURCHASE' &&
                  blocker.purchaseOrderId &&
                  canOpenPurchase && (
                    <>
                      {' '}
                      <a
                        className="underline"
                        href={purchaseDetailPath(blocker.purchaseOrderId)}
                      >
                        {blocker.purchaseNumber || t('viewPurchase')}
                      </a>
                    </>
                  )}
                {blocker.type === 'PAYMENT' &&
                  (onShowPayments ? (
                    <>
                      {' '}
                      <Button
                        type="link"
                        size="small"
                        className="!h-auto !p-0"
                        onClick={onShowPayments}
                      >
                        {t('viewPayments')}
                      </Button>
                    </>
                  ) : (
                    <>
                      {' '}
                      <a
                        className="underline"
                        href={`${orderDetailPath(orderId)}?tab=payments`}
                      >
                        {t('viewPayments')}
                      </a>
                    </>
                  ))}
              </li>
            ))}
          </ul>
        ) : (
          t('eligibilityEmpty')
        )
      }
    />
  );
}

export function CompletionCostsTable({
  costs,
}: {
  costs: (Finance.SalesOrderCost | Finance.CompletionCostSnapshot)[];
}) {
  const t = useOrderText();
  return (
    <GridTable
      minimum={620}
      alignRight={[1]}
      headers={[
        t('costItem'),
        t('costAmountCny'),
        t('costSource'),
        t('occurredAt'),
        t('costRemark'),
      ]}
    >
      {costs.map((cost, index) => (
        <tr
          key={String(
            cost.id ?? `${cost.costItemId ?? cost.costItemName}-${index}`,
          )}
        >
          <td>{cost.costItemName || '—'}</td>
          <td className="quote-right">{cny(cost.amount)}</td>
          <td>
            {t(
              cost.source === 'PURCHASE'
                ? 'costSourcePurchase'
                : 'costSourceManual',
            )}
          </td>
          <td className="whitespace-nowrap">
            {cost.occurredAt ? revisionTime(cost.occurredAt) : '—'}
          </td>
          <td className="whitespace-pre-wrap break-words">
            {cost.remark || '—'}
          </td>
        </tr>
      ))}
    </GridTable>
  );
}

export type DiffRow = {
  key: string;
  label: string;
  before: ReactNode;
  after: ReactNode;
  changed: boolean;
};

export function CompletionDiff({
  rows,
  beforeLabel,
  afterLabel,
}: {
  rows: DiffRow[];
  beforeLabel?: string;
  afterLabel?: string;
}) {
  const t = useOrderText();
  return (
    <GridTable
      minimum={620}
      headers={[
        t('revisionField'),
        beforeLabel ?? t('revisionBefore'),
        afterLabel ?? t('revisionAfter'),
        t('state'),
      ]}
    >
      {rows.map((row) => (
        <tr key={row.key}>
          <td>{row.label}</td>
          <td className="whitespace-pre-wrap break-words">{row.before}</td>
          <td className="whitespace-pre-wrap break-words">{row.after}</td>
          <td>
            <Tag color={row.changed ? 'blue' : 'default'}>
              {row.changed ? t('revisionChanged') : t('revisionUnchanged')}
            </Tag>
          </td>
        </tr>
      ))}
    </GridTable>
  );
}

export function revisionTime(value?: string | null) {
  return value ? dateText(value) : '—';
}
