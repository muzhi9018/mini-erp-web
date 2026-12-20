import { useAccess } from '@umijs/max';
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Select,
  Tag,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import { cny, cny6, parseAmountResult } from '@/pages/finance-manager/shared';
import VoucherUpload, {
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { purchaseDetailPath } from '@/pages/purchase-manager/shared/ui';
import { ORDER_SETTLEMENT_VOUCHER_MODEL } from '@/services/system/attachment';
import { useStyles as useOrderStyles } from '../shared/style';
import {
  dateText,
  errorMessage,
  Field,
  GridTable,
  QueryStatus,
} from '../shared/ui';
import { orderDetailPath, type TextKey, useOrderText } from './shared';

export function isValidSettlementReferenceRate(value: string) {
  const text = value.trim();
  if (!text) return true;
  const number = Number(text);
  return (
    /^\d+(?:\.\d{1,6})?$/.test(text) &&
    Number.isFinite(number) &&
    number > 0 &&
    number < 100000000000000
  );
}

export type SettlementBaseForm = Pick<
  Finance.SalesOrderCompletionForm,
  | 'orderId'
  | 'settlementAmount'
  | 'accountId'
  | 'accountVersion'
  | 'settledAt'
  | 'referenceRate'
  | 'settlementRemark'
  | 'attachmentIds'
>;

export function buildSettlementBase({
  orderId,
  settlementAmount,
  accountId,
  accounts,
  settledAt,
  referenceRate,
  settlementRemark,
  files,
}: {
  orderId: Sales.Id;
  settlementAmount: string;
  accountId: string;
  accounts: Finance.CompanyAccount[];
  settledAt: Dayjs;
  referenceRate: string;
  settlementRemark: string;
  files: UploadFile[];
}):
  | { form: SettlementBaseForm; error?: undefined }
  | { form?: undefined; error: TextKey } {
  const parsed = parseAmountResult(settlementAmount, { allowZero: true });
  if (parsed.value == null) {
    if (!settlementAmount.trim()) return { error: 'settlementRequired' };
    return {
      error:
        parsed.reason === 'precision'
          ? 'amountPrecisionUnsafe'
          : parsed.reason === 'range'
            ? 'amountRangeInvalid'
            : 'settlementInvalid',
    };
  }
  const selectedAccount = accounts.find(
    (account) => String(account.id) === String(accountId),
  );
  if (!accountId || !selectedAccount) {
    return { error: 'postingAccountRequired' };
  }
  if (!settledAt.isValid()) return { error: 'settledAtRequired' };
  if (settledAt.isAfter(dayjs())) return { error: 'settledAtFuture' };
  if (
    selectedAccount.cutoffAt &&
    !settledAt.isAfter(dayjs(selectedAccount.cutoffAt))
  ) {
    return { error: 'settledAtBeforeOpening' };
  }
  if (!isValidSettlementReferenceRate(referenceRate)) {
    return { error: 'rateInvalid' };
  }
  if (files.some((file) => file.status !== 'done' || !file.response?.id)) {
    return { error: 'uploadInProgressOrFailed' };
  }
  const rateText = referenceRate.trim();
  return {
    form: {
      orderId,
      settlementAmount: parsed.value,
      accountId: selectedAccount.id,
      accountVersion: Number(selectedAccount.version),
      settledAt: settledAt.toISOString(),
      referenceRate: rateText ? Number(rateText) : null,
      settlementRemark: settlementRemark.trim() || null,
      attachmentIds: uploadedIds(files),
    },
  };
}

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

export function SettlementAccountStatus({
  pending,
  error,
  hasAccounts,
  retry,
}: {
  pending: boolean;
  error: unknown;
  hasAccounts: boolean;
  retry: () => void;
}) {
  const t = useOrderText();
  return (
    <>
      {!pending && !error && !hasAccounts && (
        <Alert showIcon type="warning" title={t('postingNoAccountOptions')} />
      )}
      {error && (
        <Alert
          showIcon
          type="error"
          title={t('postingNoAccountPermission')}
          description={errorMessage(error, t('actionFailed'))}
          action={
            <Button size="small" onClick={retry}>
              {t('reloadLatest')}
            </Button>
          }
        />
      )}
    </>
  );
}

export type SettlementFieldValues = {
  settlementAmount: string;
  accountId: string;
  settledAt: Dayjs;
  referenceRate: string;
  settlementRemark: string;
  files: UploadFile[];
};

export function SettlementFields({
  orderCurrency,
  values,
  onChange,
  accounts,
  accountsPending,
  disabled,
}: {
  orderCurrency: Sales.Currency;
  values: SettlementFieldValues;
  onChange: (patch: Partial<SettlementFieldValues>) => void;
  accounts: Finance.CompanyAccount[];
  accountsPending: boolean;
  disabled: boolean;
}) {
  const t = useOrderText();
  const { styles } = useOrderStyles();
  const {
    settlementAmount,
    accountId,
    settledAt,
    referenceRate,
    settlementRemark,
    files,
  } = values;
  return (
    <div className={styles.fields}>
      <Field label={t('settlementAmount')} required>
        {(id) => (
          <Input
            id={id}
            inputMode="decimal"
            prefix="¥"
            disabled={disabled}
            value={settlementAmount}
            onChange={(event) =>
              onChange({ settlementAmount: event.target.value })
            }
          />
        )}
      </Field>
      <Field label={t('completionCompanyAccount')} required>
        {(id) => (
          <Select
            id={id}
            value={accountId || undefined}
            loading={accountsPending}
            disabled={disabled}
            placeholder={t('postingAccount')}
            options={accounts.map((account) => ({
              value: account.id,
              label: `${account.title} · ${account.accountNo}`,
            }))}
            onChange={(value) => onChange({ accountId: value })}
          />
        )}
      </Field>
      <Field label={t('settledAt')} required>
        {(id) => (
          <DatePicker
            id={id}
            showTime
            allowClear={false}
            className="w-full"
            disabled={disabled}
            value={settledAt}
            onChange={(value) => value && onChange({ settledAt: value })}
          />
        )}
      </Field>
      <Field label={t('referenceRate', { currency: orderCurrency })}>
        {(id) => (
          <Input
            id={id}
            inputMode="decimal"
            disabled={disabled}
            value={referenceRate}
            placeholder={t('ratePlaceholder')}
            onChange={(event) =>
              onChange({ referenceRate: event.target.value })
            }
          />
        )}
      </Field>
      <div className="col-span-2">
        <Field label={t('settlementRemark')}>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={1024}
              disabled={disabled}
              value={settlementRemark}
              onChange={(event) =>
                onChange({ settlementRemark: event.target.value })
              }
            />
          )}
        </Field>
      </div>
      <div className="col-span-2">
        <Field label={t('settlementVoucher')}>
          {() => (
            <VoucherUpload
              files={files}
              model={ORDER_SETTLEMENT_VOUCHER_MODEL}
              disabled={disabled}
              onChange={(nextFiles) => onChange({ files: nextFiles })}
            />
          )}
        </Field>
        <p className={`${styles.muted} !mt-1`}>{t('settlementVoucherHint')}</p>
      </div>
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
