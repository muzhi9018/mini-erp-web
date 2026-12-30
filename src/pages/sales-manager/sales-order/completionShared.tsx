import { type ProColumns, ProTable } from '@ant-design/pro-components';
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
import { useI18n } from '@/hooks/useI18n';
import {
  centsText,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { purchaseDetailPath } from '@/pages/purchase-manager/shared/ui';
import { ORDER_SETTLEMENT_VOUCHER_MODEL } from '@/services/system/attachment';
import { currencySymbol } from '@/utils/money';
import { useStyles as useOrderStyles } from '../shared/style';
import { dateText, errorMessage, Field, QueryStatus } from '../shared/ui';
import { orderCny, orderCny6, orderDetailPath, type TextKey } from './shared';

/** 展示提成 6 位中间值时去除多余尾随零，至少保留 2 位小数。 */
export function cnyTrimmed(value?: string | number | null) {
  const formatted = orderCny6(value);
  if (formatted === '—') return formatted;
  return formatted.replace(/(\.\d{2}\d*?)0+$/, '$1');
}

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
  const t = useI18n();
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
      ? t('order.postingPosted', '已入账')
      : status === 'LEGACY'
        ? t('order.postingLegacy', '历史完结')
        : failure
          ? t('order.postingFailed', '入账失败待重试')
          : t('order.postingPending', '已完结待入账');
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Tag color={color}>{label}</Tag>
      {status === 'PENDING_POSTING' && failure && (
        <Tag color="orange">
          {t(
            'order.postingFailedStillPending',
            '入账失败仍属于待入账，不显示为已入账。',
          )}
        </Tag>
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
  const t = useI18n();
  const { styles } = useOrderStyles();
  if (!data) return null;
  return (
    <div className="grid gap-2">
      <span className={styles.muted}>
        {legacy
          ? t(
              'order.postingLegacyNotice',
              '历史完结记录仅保留只读查询，不参与自动入账、修订或正式计提。',
            )
          : preview
            ? t(
                'order.postingPreviewNotice',
                '待入账预览金额，尚未增加余额或生成正式计提。',
              )
            : t(
                'order.postingFrozenNotice',
                '已入账冻结结果，财务数据不可再修订。',
              )}
      </span>
      <dl className={`${styles.total} !mt-0`}>
        <div>
          <dt>{t('order.settlementAmount', '实际人民币结算金额（CNY）')}</dt>
          <dd>{orderCny(data.settlementAmount)}</dd>
        </div>
        <div>
          <dt>{t('order.purchaseCost', '采购成本（CNY）')}</dt>
          <dd>{orderCny(data.purchaseCostAmount)}</dd>
        </div>
        <div>
          <dt>{t('order.otherCost', '其他成本（CNY）')}</dt>
          <dd>{orderCny(data.otherCostAmount)}</dd>
        </div>
        <div>
          <dt>{t('order.totalCost', '总成本（CNY）')}</dt>
          <dd>{orderCny(data.totalCostAmount)}</dd>
        </div>
        <div>
          <dt>{t('order.preCommissionProfit', '提成前利润（CNY）')}</dt>
          <dd>{orderCny(data.profitAmount)}</dd>
        </div>
        <div>
          <dt>{t('order.commissionBase', '提成基数 B（CNY）')}</dt>
          <dd>{orderCny(data.commissionBase)}</dd>
        </div>
        <div>
          <dt>{t('order.grossCommission', '原始销售提成 S（CNY）')}</dt>
          <dd>{cnyTrimmed(data.grossCommission)}</dd>
        </div>
        <div>
          <dt>{t('order.agentCommissionShare', '代理销售分配 A1（CNY）')}</dt>
          <dd>{cnyTrimmed(data.agentCommissionShare)}</dd>
        </div>
        <div>
          <dt>{t('order.agentProfitShare', '代理公司分配 A2（CNY）')}</dt>
          <dd>{cnyTrimmed(data.agentProfitShare)}</dd>
        </div>
        <div>
          <dt>{t('order.salesNetCommission', '销售净提成（CNY）')}</dt>
          <dd>{orderCny(data.salespersonAmount)}</dd>
        </div>
        <div>
          <dt>{t('order.agentCommission', '代理佣金（CNY）')}</dt>
          <dd>{orderCny(data.agentAmount)}</dd>
        </div>
        <div>
          <dt>{t('order.finalProfit', '公司最终利润（CNY）')}</dt>
          <dd>{orderCny(data.finalProfitAmount)}</dd>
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
  const t = useI18n();
  return (
    <>
      {!pending && !error && !hasAccounts && (
        <Alert
          showIcon
          type="warning"
          title={t(
            'order.postingNoAccountOptions',
            '暂无启用且已启账的收款公司账户，请由财务先配置并确认期初。',
          )}
        />
      )}
      {error && (
        <Alert
          showIcon
          type="error"
          title={t(
            'order.postingNoAccountPermission',
            '当前账号缺少公司账户选项查询权限，无法加载可入账账户。',
          )}
          description={errorMessage(
            error,
            t('order.actionFailed', '操作失败，请重试。'),
          )}
          action={
            <Button size="small" onClick={retry}>
              {t('order.reloadLatest', '读取最新资料')}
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
  showHints,
  orderCurrency,
  orderTotalAmount,
  values,
  onChange,
  accounts,
  accountsPending,
  disabled,
}: {
  showHints?: boolean;
  orderCurrency: Sales.Currency;
  orderTotalAmount?: number | null;
  values: SettlementFieldValues;
  onChange: (patch: Partial<SettlementFieldValues>) => void;
  accounts: Finance.CompanyAccount[];
  accountsPending: boolean;
  disabled: boolean;
}) {
  const t = useI18n();
  const { styles } = useOrderStyles();
  const zeroTotalSale =
    orderTotalAmount != null && Number(orderTotalAmount) === 0;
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
      <Field
        label={t('order.settlementAmount', '实际人民币结算金额（CNY）')}
        required
      >
        {(id) => (
          <>
            {
              <Input
                id={id}
                inputMode="decimal"
                prefix={currencySymbol('CNY')}
                disabled={disabled}
                value={settlementAmount}
                onChange={(event) =>
                  onChange({ settlementAmount: event.target.value })
                }
              />
            }
            {showHints && (
              <small className={styles.muted}>
                {t(
                  'order.settlementAmountHint',
                  '固定 CNY，允许 0，最多两位小数；同一金额用于内部收入与后续入账。',
                )}
              </small>
            )}
          </>
        )}
      </Field>
      <Field
        label={t('order.completionCompanyAccount', '公司入账账户')}
        required
      >
        {(id) => (
          <Select
            id={id}
            value={accountId || undefined}
            loading={accountsPending}
            disabled={disabled}
            placeholder={t('order.postingAccount', '公司入账账户')}
            options={accounts.map((account) => ({
              value: account.id,
              label: `${account.title} · ${account.accountNo}`,
            }))}
            onChange={(value) => onChange({ accountId: value })}
          />
        )}
      </Field>
      <Field label={t('order.settledAt', '实际结算时间')} required>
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
      <Field
        label={t(
          'order.referenceRate',
          '结算参考汇率（1 {currency} = 多少 CNY）',
          { currency: orderCurrency },
        )}
      >
        {(id) => (
          <>
            {zeroTotalSale ? (
              <Input
                id={id}
                readOnly
                disabled
                value={t('order.rateNotApplicable', '不适用')}
              />
            ) : (
              <Input
                id={id}
                inputMode="decimal"
                disabled={disabled}
                value={referenceRate}
                placeholder={t(
                  'order.ratePlaceholder',
                  '留空按结算额 ÷ 总售价推导',
                )}
                onChange={(event) =>
                  onChange({ referenceRate: event.target.value })
                }
              />
            )}
            {showHints && (
              <small className={styles.muted}>
                {zeroTotalSale
                  ? t(
                      'order.zeroSaleReferenceRateHint',
                      '总售价为 0 时参考汇率不适用，不改写结算金额。',
                    )
                  : t(
                      'order.referenceRateHint',
                      '仅用于核对溯源，不自动改写结算金额。',
                    )}
              </small>
            )}
          </>
        )}
      </Field>
      <div className="col-span-2">
        <Field label={t('order.settlementRemark', '结算说明')}>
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
        <Field label={t('order.settlementVoucher', '结算凭证')}>
          {() => (
            <VoucherUpload
              files={files}
              model={ORDER_SETTLEMENT_VOUCHER_MODEL}
              disabled={disabled}
              onChange={(nextFiles) => onChange({ files: nextFiles })}
            />
          )}
        </Field>
        <p className={`${styles.muted} !mt-1`}>
          {t(
            'order.settlementVoucherHint',
            '上传成功后才作为有效凭证；支持图片或 PDF。',
          )}
        </p>
      </div>
    </div>
  );
}

export function orderCostTotals(costs: Finance.SalesOrderCost[]) {
  let purchase = 0n;
  let other = 0n;
  let purchaseCount = 0;
  for (const cost of costs) {
    const amount = toCents(cost.amount);
    if (amount == null) return undefined;
    if (cost.source === 'PURCHASE') {
      purchase += amount;
      purchaseCount++;
    } else {
      other += amount;
    }
  }
  return {
    purchase: centsText(purchase),
    other: centsText(other),
    total: centsText(purchase + other),
    purchaseCount,
    otherCount: costs.length - purchaseCount,
  };
}

export function canCompleteOrder(
  order: Sales.Order,
  eligibility?: Finance.OrderCompletionEligibility,
) {
  const due = toCents(
    order.receivableAmount ?? order.totalAmount + order.taxAmount,
  );
  const received = toCents(order.effectivePaymentAmount);
  return (
    order.status === 'PENDING_COMPLETION' &&
    eligibility?.orderStatus === 'PENDING_COMPLETION' &&
    eligibility.completable === true &&
    eligibility.blockers?.length === 0 &&
    eligibility.pendingPaymentCount === 0 &&
    toCents(eligibility.pendingPaymentAmount) === 0n &&
    due != null &&
    received != null &&
    received >= due
  );
}

export type GroupedPurchaseBlockerTag = {
  code: string;
  text: string;
  tone: 'neutral' | 'warn' | 'err';
};

export type GroupedPurchaseBlocker = {
  purchaseOrderId: string;
  purchaseNumber: string;
  supplierName?: string;
  priority: number;
  hasException: boolean;
  hasPendingApproval: boolean;
  tags: GroupedPurchaseBlockerTag[];
};

/**
 * 将后端返回的全部采购维度阻断条件按采购单聚合为每单一行，
 * 完整保留来源成本未确认、成本不一致及未来新增阻断项，按异常 > 待审批 > 正常履约排序。
 */
export function groupPurchaseBlockers(
  blockers: Finance.OrderCompletionBlocker[],
  summaryPurchases: Purchase.OrderPurchaseItemSummary[] = [],
  t: (id: string, defaultMessage: string) => string,
): GroupedPurchaseBlocker[] {
  const summaryById = new Map(
    summaryPurchases.map((item) => [String(item.purchaseOrderId), item]),
  );
  const map = new Map<
    string,
    {
      purchaseOrderId: string;
      purchaseNumber: string;
      supplierName?: string;
      codes: Set<string>;
      tags: GroupedPurchaseBlockerTag[];
      hasException: boolean;
      hasPendingApproval: boolean;
    }
  >();

  for (const blocker of blockers) {
    if (blocker.type !== 'PURCHASE') continue;
    const poId = String(
      blocker.purchaseOrderId ?? blocker.purchaseNumber ?? '',
    );
    if (!poId) continue;
    const item = summaryById.get(poId);
    let entry = map.get(poId);
    if (!entry) {
      entry = {
        purchaseOrderId: poId,
        purchaseNumber:
          blocker.purchaseNumber ||
          item?.purchaseNumber ||
          t('purchase.unnumberedDraft', '未编号草稿'),
        supplierName: item?.supplierName || undefined,
        codes: new Set(),
        tags: [],
        hasException: false,
        hasPendingApproval: false,
      };
      map.set(poId, entry);
    }

    const code = blocker.code;
    if (entry.codes.has(code)) continue;
    entry.codes.add(code);

    let tag: GroupedPurchaseBlockerTag;
    if (code === 'UNAPPROVED_PURCHASE') {
      if (item?.revisionStatus === 'DRAFT') {
        tag = {
          code,
          text: t('order.blockerDraftNotSubmitted', '草稿未提交'),
          tone: 'neutral',
        };
      } else if (item?.revisionStatus === 'REJECTED') {
        tag = {
          code,
          text: t('purchase.revRejected', '已驳回'),
          tone: 'err',
        };
        entry.hasException = true;
      } else {
        tag = {
          code,
          text: t('purchase.revPending', '待审批'),
          tone: 'warn',
        };
        entry.hasPendingApproval = true;
      }
    } else if (code === 'PENDING_CHANGE') {
      tag = {
        code,
        text: t('purchase.revPendingChange', '变更待审批'),
        tone: 'warn',
      };
      entry.hasPendingApproval = true;
    } else if (code === 'UNKNOWN_PAYMENT') {
      tag = {
        code,
        text: t('purchase.payUnknown', '结果待核对'),
        tone: 'err',
      };
      entry.hasException = true;
    } else if (code === 'UNSETTLED_PAYABLE') {
      tag = {
        code,
        text:
          item?.writeoffStatus === 'PARTIAL'
            ? t('purchase.writeoffPartial', '部分付款')
            : t('purchase.writeoffUnpaid', '未付款'),
        tone: 'neutral',
      };
    } else if (code === 'RECEIPT_NOT_ACCEPTED') {
      if (item?.receiptStatus === 'EXCEPTION') {
        tag = {
          code,
          text: t('purchase.receiptException', '验收异常'),
          tone: 'err',
        };
        entry.hasException = true;
      } else {
        tag = {
          code,
          text: t('purchase.receiptPending', '待收货'),
          tone: 'neutral',
        };
      }
    } else if (code === 'INVOICE_NOT_MATCHED') {
      if (item?.invoiceStatus === 'MISMATCH') {
        tag = {
          code,
          text: t('purchase.invoiceMismatch', '差异待处理'),
          tone: 'err',
        };
        entry.hasException = true;
      } else if (item?.invoiceStatus === 'PENDING') {
        tag = {
          code,
          text: t('purchase.invoicePending', '已登记待核票'),
          tone: 'warn',
        };
      } else if (item?.invoiceStatus === 'WAIT_RECEIPT') {
        tag = {
          code,
          text: t('purchase.invoiceWaitReceipt', '已到票待匹配'),
          tone: 'neutral',
        };
      } else {
        tag = {
          code,
          text: t('purchase.invoiceMissing', '待补票'),
          tone: 'neutral',
        };
      }
    } else if (code === 'COST_MISSING') {
      tag = {
        code,
        text: t('order.blockerCostMissing', '成本未确认'),
        tone: 'neutral',
      };
    } else if (code === 'COST_AMOUNT_MISMATCH') {
      tag = {
        code,
        text: t('order.blockerCostMismatch', '成本金额不一致'),
        tone: 'err',
      };
      entry.hasException = true;
    } else {
      tag = {
        code,
        text: blocker.message || code,
        tone: 'warn',
      };
    }
    entry.tags.push(tag);
  }

  return [...map.values()]
    .map((entry) => ({
      purchaseOrderId: entry.purchaseOrderId,
      purchaseNumber: entry.purchaseNumber,
      supplierName: entry.supplierName,
      hasException: entry.hasException,
      hasPendingApproval: entry.hasPendingApproval,
      priority: entry.hasException ? 0 : entry.hasPendingApproval ? 1 : 2,
      tags: entry.tags,
    }))
    .sort((a, b) => a.priority - b.priority);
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
  const t = useI18n();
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
      <Alert
        showIcon
        type="success"
        title={t('order.eligibilityCompletable', '已满足完结条件')}
      />
    );
  }
  const blockers = eligibility.blockers ?? [];
  const nonPurchaseBlockers = blockers.filter((b) => b.type !== 'PURCHASE');
  const groupedPurchases = groupPurchaseBlockers(blockers, [], t);
  const shownPurchases = groupedPurchases.slice(0, 4);
  const hiddenPurchases = Math.max(
    0,
    groupedPurchases.length - shownPurchases.length,
  );
  return (
    <Alert
      showIcon
      type="warning"
      title={t('order.eligibilityBlocked', '暂不可完结')}
      description={
        nonPurchaseBlockers.length || groupedPurchases.length ? (
          <ul className="m-0 grid gap-1.5 pl-4">
            {nonPurchaseBlockers.map((blocker) => (
              <li key={`${blocker.type}-${blocker.code}-${blocker.message}`}>
                <strong>
                  {blocker.type === 'PAYMENT'
                    ? t('order.completionBlockerPayment', '收款')
                    : t('order.completionBlockerOrder', '订单')}
                </strong>
                : {blocker.message}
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
                        {t('order.viewPayments', '查看收款记录')}
                      </Button>
                    </>
                  ) : (
                    <>
                      {' '}
                      <a
                        className="underline"
                        href={`${orderDetailPath(orderId)}?tab=payments`}
                      >
                        {t('order.viewPayments', '查看收款记录')}
                      </a>
                    </>
                  ))}
              </li>
            ))}
            {groupedPurchases.length > 0 && (
              <li>
                <strong>{t('order.completionBlockerPurchase', '采购')}</strong>
                ：
                <div className="mt-1 grid gap-1">
                  {shownPurchases.map((po) => (
                    <div
                      key={po.purchaseOrderId}
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      {canOpenPurchase ? (
                        <a
                          className="font-mono text-xs underline"
                          href={purchaseDetailPath(po.purchaseOrderId)}
                        >
                          {po.purchaseNumber}
                        </a>
                      ) : (
                        <span className="font-mono text-xs">
                          {po.purchaseNumber}
                        </span>
                      )}
                      {po.tags.map((tag) => (
                        <Tag
                          key={tag.code}
                          className="!m-0"
                          color={
                            tag.tone === 'err'
                              ? 'red'
                              : tag.tone === 'warn'
                                ? 'orange'
                                : 'default'
                          }
                        >
                          {tag.text}
                        </Tag>
                      ))}
                    </div>
                  ))}
                  {hiddenPurchases > 0 && (
                    <div className="text-xs text-[var(--ant-color-text-secondary)]">
                      {t(
                        'order.completionModalMoreUnclosed',
                        '其余 {count} 单请前往「完结与入账」或「关联采购」逐单核对。',
                        { count: hiddenPurchases },
                      )}
                    </div>
                  )}
                </div>
              </li>
            )}
          </ul>
        ) : (
          t('order.eligibilityEmpty', '当前无完结阻断项。')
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
  const t = useI18n();
  type CostRow = (Finance.SalesOrderCost | Finance.CompletionCostSnapshot) & {
    _rowKey: string;
  };
  const rows: CostRow[] = costs.map((cost, idx) => ({
    ...cost,
    _rowKey: String(
      cost.id ?? `${cost.costItemId ?? cost.costItemName ?? 'cost'}-${idx}`,
    ),
  }));
  const columns: ProColumns<CostRow>[] = [
    {
      title: t('order.costItem', '成本项'),
      key: 'costItemName',
      render: (_, cost) => cost.costItemName || '—',
    },
    {
      title: t('order.costAmountCny', '金额（CNY）'),
      key: 'amount',
      align: 'right',
      render: (_, cost) => (
        <span className="whitespace-nowrap">{orderCny(cost.amount)}</span>
      ),
    },
    {
      title: t('order.costSource', '来源'),
      key: 'source',
      render: (_, cost) => (
        <span className="whitespace-nowrap">
          {cost.source === 'PURCHASE'
            ? t('order.costSourcePurchase', '采购归集')
            : t('order.costSourceManual', '人工录入')}
        </span>
      ),
    },
    {
      title: t('order.occurredAt', '发生时间'),
      key: 'occurredAt',
      render: (_, cost) => (
        <span className="whitespace-nowrap">
          {cost.occurredAt ? revisionTime(cost.occurredAt) : '—'}
        </span>
      ),
    },
    {
      title: t('order.costRemark', '成本备注'),
      key: 'remark',
      render: (_, cost) => (
        <span className="whitespace-pre-wrap break-words">
          {cost.remark || '—'}
        </span>
      ),
    },
  ];
  return (
    <ProTable<CostRow>
      rowKey="_rowKey"
      columns={columns}
      dataSource={rows}
      search={false}
      options={false}
      dateFormatter="string"
      pagination={false}
      toolBarRender={false}
      cardProps={false}
      scroll={{ x: 620 }}
    />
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
  const t = useI18n();
  const columns: ProColumns<DiffRow>[] = [
    {
      title: t('order.revisionField', '项目'),
      dataIndex: 'label',
      key: 'label',
    },
    {
      title: beforeLabel ?? t('order.revisionBefore', '原值'),
      key: 'before',
      render: (_, row) => (
        <span className="whitespace-pre-wrap break-words">{row.before}</span>
      ),
    },
    {
      title: afterLabel ?? t('order.revisionAfter', '新值'),
      key: 'after',
      render: (_, row) => (
        <span className="whitespace-pre-wrap break-words">{row.after}</span>
      ),
    },
    {
      title: t('order.revisionChangeStatus', '变更状态'),
      key: 'changed',
      render: (_, row) => (
        <Tag color={row.changed ? 'blue' : 'default'}>
          {row.changed
            ? t('order.revisionChanged', '已变化')
            : t('order.revisionUnchanged', '未变化')}
        </Tag>
      ),
    },
  ];
  return (
    <ProTable<DiffRow>
      rowKey="key"
      columns={columns}
      dataSource={rows}
      search={false}
      options={false}
      dateFormatter="string"
      pagination={false}
      toolBarRender={false}
      cardProps={false}
      scroll={{ x: 620 }}
    />
  );
}

export function revisionTime(value?: string | null) {
  return value ? dateText(value) : '—';
}
