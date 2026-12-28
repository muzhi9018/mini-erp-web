import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Button, Progress } from 'antd';
import { useEffect, useState } from 'react';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { payoutDetailPath } from '@/pages/finance-manager/payouts/path';
import {
  EmployeePayoutTable,
  PayoutChangeTimeline,
  PayoutTransactionsTable,
} from '@/pages/finance-manager/payouts/shared';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cny, toCents } from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import {
  ChangeTimeline,
  PaymentExecutionStatusTag,
  payableDetailPath,
  paymentPath,
  purchaseDetailPath,
  reimbursementDetailPath,
  stageLabelKey,
} from '@/pages/purchase-manager/shared/ui';
import {
  ProblemChangeTimeline,
  problemDetailPath,
} from '@/pages/sales-manager/problem-order/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import {
  getPaymentOrder,
  listPaymentOrderChanges,
} from '@/services/finance/paymentOrder';
import { getProblemPayments } from '@/services/sales/salesOrderProblem';
import { PaymentBanner } from '../components/PaymentBanner';
import ExecutePaymentModal from '../ExecutePaymentModal';
import { paymentBusinessTypeKey } from '../paymentOrderFilters';
import UnknownResolveModal from '../UnknownResolveModal';

export default function PaymentDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return (
    <PaymentDetailContent
      key={`${scopeKey}-${id}`}
      id={id}
      scopeKey={scopeKey}
    />
  );
}

function mapSnapshot(
  value?: Record<string, unknown> | null,
): Finance.PersonnelPayoutSnapshot | null {
  if (!value) return null;
  const numeric = (key: string) => {
    const raw = value[key];
    if (typeof raw === 'number') return raw;
    if (raw != null && Number.isFinite(Number(raw))) return Number(raw);
    return undefined;
  };
  return {
    amount: numeric('totalAmount'),
    paymentState: typeof value.status === 'string' ? value.status : undefined,
    reason: typeof value.reason === 'string' ? value.reason : undefined,
  };
}

function mapPersonnelChange(
  entry: Purchase.PurchaseChange,
): Finance.PersonnelPayoutChange {
  return {
    id: entry.id,
    gmtCreate: entry.gmtCreate,
    action: entry.action as Finance.PersonnelPayoutAction,
    operatorRoleCode: entry.operatorRoleCode,
    operatorName: entry.operatorName,
    beforeData: mapSnapshot(entry.beforeData),
    afterData: mapSnapshot(entry.afterData),
  };
}

function PaymentDetailContent({
  id,
  scopeKey,
}: {
  id: string;
  scopeKey: string;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const refreshFinance = useFinanceRefresh();
  const client = useQueryClient();
  const fromTab = new URLSearchParams(window.location.search).get('from');

  const [paying, setPaying] = useState(false);
  const [resolving, setResolving] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['payment-order', scopeKey, id],
    queryFn: () => getPaymentOrder(id),
    enabled: Boolean(id),
    retry: false,
  });

  const changesQuery = useQuery({
    queryKey: ['payment-order-changes', scopeKey, id],
    queryFn: () => listPaymentOrderChanges(id, 1, 50),
    enabled: Boolean(id),
    retry: false,
  });

  const canAccountOptions =
    financeWriter &&
    (hasPermission('finance-manager:company-account:query') ||
      hasPermission('finance-manager:company-account:balance-query') ||
      hasPermission('finance-manager:fund-transaction:query'));
  const canBalance =
    financeWriter &&
    hasPermission('finance-manager:company-account:balance-query');

  const accountsQuery = useCompanyAccountOptions('PAYMENT', {
    scopeKey,
    enabled: canAccountOptions,
  });
  const accountTitleById = new Map(
    (canAccountOptions ? (accountsQuery.data ?? []) : []).map((a) => [
      String(a.id),
      a.title,
    ]),
  );

  const backUrl = fromTab ? `${paymentPath}?tab=${fromTab}` : paymentPath;
  const payment = detailQuery.data;

  const onActionDone = () => {
    setPaying(false);
    setResolving(false);
    refreshFinance(['account', 'ledger', 'purchase', 'problem']);
  };

  const canProblemQuery = hasPermission(
    'sales-manager:sales-order-problem:query',
  );
  const canOrderQuery =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const isCompensation = payment?.sourceType === 'COMPENSATION';
  const problemPaymentsQuery = useQuery({
    queryKey: ['sales-order-problem-payments', scopeKey, payment?.sourceId],
    queryFn: () => getProblemPayments(payment?.sourceId as Sales.Id),
    enabled: isCompensation && canProblemQuery && Boolean(payment?.sourceId),
    retry: false,
  });
  useEffect(() => {
    if (canProblemQuery || !isCompensation || !payment?.sourceId) return;
    const queryKey = [
      'sales-order-problem-payments',
      scopeKey,
      payment.sourceId,
    ];
    void client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
  }, [canProblemQuery, client, isCompensation, payment?.sourceId, scopeKey]);

  if (!payment) {
    return (
      <WorkspacePage
        title={t('purchase.paymentDetailTitle', '付款单详情')}
        actions={
          <Button onClick={() => history.push(backUrl)}>
            {t('purchase.back', '返回列表')}
          </Button>
        }
      >
        <QueryStatus
          pending={detailQuery.isPending}
          error={detailQuery.error}
          retry={() => detailQuery.refetch()}
        />
      </WorkspacePage>
    );
  }

  const canExecutePay =
    financeWriter && hasPermission('finance-manager:payment-order:execute');
  const canPurchaseQuery = hasPermission(
    'purchase-manager:purchase-order:query',
  );
  const canReimbQuery = hasPermission(
    'finance-manager:reimbursement-order:query',
  );
  const canPayableQuery = hasPermission('finance-manager:payment-order:query');
  const personnel =
    payment.sourceType === 'PAYROLL' || payment.sourceType === 'COMMISSION';
  const compensation = payment.sourceType === 'COMPENSATION';
  const canReadPayrollSource =
    financeWriter && hasPermission('finance-manager:sales-payroll:query');
  const canReadCommissionSource =
    financeWriter && hasPermission('finance-manager:agent-payout:query');
  const canReadSource =
    payment.sourceType === 'PAYROLL'
      ? canReadPayrollSource
      : payment.sourceType === 'COMMISSION'
        ? canReadCommissionSource
        : false;

  const stage = payment.paymentStage;
  const reimbursementId =
    payment.sourceType === 'REIMBURSEMENT' ? payment.sourceId : null;
  const reimbursementNumber =
    payment.sourceType === 'REIMBURSEMENT'
      ? (payment.reimbursementNumber ?? payment.sourceNumber ?? null)
      : null;
  const purchaseOrderId = payment.purchaseOrderId ?? null;
  const payableNumber =
    payment.payableNumber ??
    payment.purchaseNumber ??
    (payment.sourceType === 'PURCHASE' ? payment.sourceNumber : null);
  const purchaseNumber = payment.purchaseNumber;

  const lockedCents = toCents(payment.amount) ?? 0n;
  const paidCents = toCents(payment.netPaidAmount) ?? 0n;
  const percent =
    lockedCents > 0n
      ? Math.min(100, Number((paidCents * 100n) / lockedCents))
      : 0;
  const transactions = payment.transactions ?? [];
  const sourceDocText =
    payment.sourceType === 'PURCHASE'
      ? payableNumber || purchaseNumber || '—'
      : payment.sourceType === 'REIMBURSEMENT'
        ? reimbursementNumber || '—'
        : payment.problemNumber || payment.sourceNumber || '—';
  const subtitle = compensation
    ? t(
        'purchase.payDetailSubtitleCompensation',
        '问题订单赔付 · 源问题单 {source} · 原订单 {order} · {payee}',
        {
          source: payment.problemNumber || payment.sourceNumber || '—',
          order: payment.orderNumber || '—',
          payee: payment.payeeName || '—',
        },
      )
    : payment.sourceType === 'REIMBURSEMENT'
      ? t(
          'purchase.payDetailSubtitleEmployee',
          '员工报销付款 · 源报销单 {source} · {payee}',
          {
            source: sourceDocText,
            payee: payment.payeeName || '—',
          },
        )
      : payment.sourceType === 'PURCHASE'
        ? t(
            'purchase.payDetailSubtitleSupplier',
            '供应商付款（{stage}）· 采购单 {purchase} · {payee}',
            {
              stage: stage
                ? t(
                    `purchase.${stageLabelKey(stage)}`,
                    (purchaseZh as Record<string, string>)[
                      stageLabelKey(stage)
                    ],
                  )
                : t('purchase.stageFull', '供应商全款'),
              purchase: purchaseNumber || '—',
              payee: payment.payeeName || '—',
            },
          )
        : t(
            'purchase.payDetailSubtitlePersonnel',
            '人员付款 · 来源发放单 {source} · {payee}',
            {
              source: payment.sourceNumber || '—',
              payee: payment.payeeName || '—',
            },
          );

  return (
    <WorkspacePage
      title={payment.paymentNumber}
      subtitle={subtitle}
      badge={<PaymentExecutionStatusTag status={payment.executionStatus} />}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(backUrl)}>
            {t('purchase.back', '返回列表')}
          </Button>
          {canPurchaseQuery && purchaseOrderId && (
            <Button
              onClick={() => history.push(purchaseDetailPath(purchaseOrderId))}
            >
              {t('purchase.payBackToPurchase', '回查采购')}
            </Button>
          )}
          {canReimbQuery && reimbursementId && (
            <Button
              onClick={() =>
                history.push(reimbursementDetailPath(reimbursementId))
              }
            >
              {t('purchase.payViewSourceReimb', '查看来源报销')}
            </Button>
          )}
          {canReadSource &&
            payment.sourceId != null &&
            (payment.sourceType === 'PAYROLL' ||
              payment.sourceType === 'COMMISSION') && (
              <Button
                onClick={() =>
                  history.push(
                    payoutDetailPath(
                      payment.sourceType === 'PAYROLL'
                        ? 'PAYROLL'
                        : 'COMMISSION',
                      payment.sourceId as Finance.Id,
                    ),
                  )
                }
              >
                {t('purchase.payRollbackBackToSource', '查看来源发放单')}
              </Button>
            )}
          {compensation && canProblemQuery && payment.sourceId != null && (
            <Button
              onClick={() =>
                history.push(problemDetailPath(payment.sourceId as Sales.Id))
              }
            >
              {t('purchase.compBackToProblem', '回查问题单')}
            </Button>
          )}
          {compensation && canOrderQuery && payment.orderId != null && (
            <Button
              onClick={() =>
                history.push(orderDetailPath(payment.orderId as Sales.Id))
              }
            >
              {t('purchase.compViewOrder', '查看原订单')}
            </Button>
          )}
          {canExecutePay && payment.hasUnknownTransaction && (
            <Button type="primary" onClick={() => setResolving(true)}>
              {t('purchase.reimbActionResolveUnknown', '核对原结果')}
            </Button>
          )}
          {canExecutePay &&
            !payment.hasUnknownTransaction &&
            payment.executionStatus !== 'VOIDED' &&
            payment.executionStatus !== 'PAID' &&
            (toCents(payment.remainingAmount) ?? 0n) > 0n && (
              <Button
                type="primary"
                disabled={!payment.executable}
                onClick={() => setPaying(true)}
              >
                {t('purchase.reimbActionPay', '执行支付')}
              </Button>
            )}
        </div>
      }
    >
      <div className={styles.stack}>
        {/* 顶部 3 指标卡 */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>
              {t('purchase.payCardLockedTitle', '锁定付款金额（CNY）')}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums">
              {cny(payment.amount)}
            </div>
            <div className="mt-2">
              <Progress percent={percent} size="small" />
            </div>
            <div className={`${styles.muted} mt-2`}>
              {t('purchase.payCardLockedHint', '已执行 {percent}%', {
                percent,
              })}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>
              {t('purchase.payCardPaidTitle', '已执行净额（CNY）')}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--ant-color-success)]">
              {cny(payment.netPaidAmount)}
            </div>
            <div className={`${styles.muted} mt-2`}>
              {transactions.length > 0
                ? t('purchase.payCardPaidCount', '共 {count} 笔实际流水', {
                    count: transactions.length,
                  })
                : (toCents(payment.netPaidAmount) ?? 0n) > 0n
                  ? t('purchase.payCardPaidWait', '待实际支付')
                  : t(
                      'purchase.payCardPaidNotDeducted',
                      '待执行不扣减公司余额',
                    )}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>
              {t('purchase.payCardRemainingTitle', '当前未执行金额（CNY）')}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
              {cny(payment.remainingAmount)}
            </div>
            <div className={`${styles.muted} mt-2`}>
              {(toCents(payment.remainingAmount) ?? 0n) <= 0n
                ? t('purchase.payCardRemainingDone', '本付款单已全额支付')
                : t('purchase.payCardRemainingHint', '剩余可执行额度')}
            </div>
          </div>
        </div>

        {/* 语义横幅 */}
        {payment.hasUnknownTransaction && (
          <PaymentBanner
            tone="warn"
            label={t('purchase.payUnknown', '结果待核对')}
          >
            {compensation
              ? t(
                  'purchase.payBannerCompUnknownDesc',
                  '原赔付交易结果尚未核实，暂未登记公司出账或回写问题单；核实前禁止重复支付。',
                )
              : t(
                  'purchase.payBannerUnknownDesc',
                  '原交易结果尚未核实，暂未登记出账或核销；核实前禁止重复支付。',
                )}
          </PaymentBanner>
        )}
        {payment.hasPendingChange && (
          <PaymentBanner
            tone="warn"
            label={
              compensation
                ? t('purchase.payChangeConfirmLabel', '变更待确认')
                : t('purchase.payChangePausedLabel', '变更暂停')
            }
          >
            {compensation
              ? t(
                  'purchase.payBannerCompPausedDesc',
                  '源问题单 {problem} 存在待财务重新确认的金额变更，当前暂停付款执行。',
                  {
                    purchase: purchaseNumber || '',
                    problem:
                      payment.problemNumber || payment.sourceNumber || '',
                  },
                )
              : t(
                  'purchase.payBannerPausedDesc',
                  '来源采购单 {purchase} 存在待审批变更，当前暂停付款执行。',
                  {
                    purchase: purchaseNumber || '',
                    problem:
                      payment.problemNumber || payment.sourceNumber || '',
                  },
                )}
          </PaymentBanner>
        )}
        {payment.executionStatus === 'VOIDED' && (
          <PaymentBanner tone="err" label={t('purchase.payVoided', '已作废')}>
            {compensation
              ? t(
                  'purchase.payBannerCompVoidedDesc',
                  '因源问题单变更或作废，本未执行赔付付款单已作废并保留留痕。',
                )
              : t(
                  'purchase.payBannerVoidedDesc',
                  '因上游变更，本未执行付款单已作废并保留留痕。',
                )}
          </PaymentBanner>
        )}
        {!payment.hasUnknownTransaction &&
          !payment.hasPendingChange &&
          payment.executionStatus !== 'VOIDED' &&
          payment.executionStatus !== 'PAID' &&
          !payment.executable &&
          payment.blockReason && (
            <PaymentBanner
              tone="warn"
              label={t('purchase.payBannerBlocked', '暂不可付款')}
            >
              {payment.blockReason}
            </PaymentBanner>
          )}
        {payment.executionStatus === 'PAID' && (
          <PaymentBanner tone="ok" label={t('purchase.payPaid', '已支付')}>
            {compensation
              ? t(
                  'purchase.payBannerCompPaidDesc',
                  '款项已全额实付，已同步回写源问题单实付进度、公司账户余额与资金流水，不重复计损或二次扣减利润。',
                )
              : t(
                  'purchase.payBannerPaidDesc',
                  '款项已全额实付，对应供应商应付核销及来源单据已同步回写。',
                )}
          </PaymentBanner>
        )}

        {/* 锁定付款信息 + 固定收款资料卡 */}
        <Panel title={t('purchase.paymentLockedInfoCard', '锁定付款信息')}>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.status', '状态')}
              </dt>
              <dd className="m-0">
                <PaymentExecutionStatusTag status={payment.executionStatus} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.payLockedTypeStage', '付款类型 / 阶段')}
              </dt>
              <dd className="m-0 inline-flex items-center gap-1.5 font-medium">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    payment.sourceType === 'REIMBURSEMENT'
                      ? 'bg-emerald-500'
                      : payment.sourceType === 'COMPENSATION'
                        ? 'bg-amber-500'
                        : payment.sourceType === 'PURCHASE'
                          ? 'bg-blue-500'
                          : 'bg-violet-500'
                  }`}
                />
                {t(
                  `purchase.${paymentBusinessTypeKey(payment.sourceType)}`,
                  (purchaseZh as Record<string, string>)[
                    paymentBusinessTypeKey(payment.sourceType)
                  ],
                )}
                {stage
                  ? ` · ${t(`purchase.${stageLabelKey(stage)}`, (purchaseZh as Record<string, string>)[stageLabelKey(stage)])}`
                  : ''}
              </dd>
            </div>
            {reimbursementId ? (
              <>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payLockedSourceReimb', '源报销单')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canReimbQuery ? (
                      <Link to={reimbursementDetailPath(reimbursementId)}>
                        {reimbursementNumber || reimbursementId}
                      </Link>
                    ) : (
                      reimbursementNumber || reimbursementId
                    )}
                  </dd>
                </div>
                {purchaseNumber && (
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {t('purchase.payLockedSourcePurchaseReimb', '源采购单')}
                    </dt>
                    <dd className="m-0 font-semibold">
                      {purchaseOrderId && canPurchaseQuery ? (
                        <Link to={purchaseDetailPath(purchaseOrderId)}>
                          {purchaseNumber}
                        </Link>
                      ) : (
                        purchaseNumber
                      )}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payLockedEmployee', '收款员工')}
                  </dt>
                  <dd className="m-0 font-medium">{payment.payeeName}</dd>
                </div>
              </>
            ) : payment.sourceType === 'PURCHASE' ? (
              <>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payLockedSourcePurchase', '来源采购单')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {purchaseOrderId && canPurchaseQuery ? (
                      <Link to={purchaseDetailPath(purchaseOrderId)}>
                        {purchaseNumber || purchaseOrderId}
                      </Link>
                    ) : (
                      purchaseNumber || '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payLockedRelatedOrder', '关联订单')}
                  </dt>
                  <dd className="m-0 font-medium tabular-nums">
                    {payment.orderNumber ? (
                      payment.orderId && canOrderQuery ? (
                        <Link to={orderDetailPath(payment.orderId)}>
                          {payment.orderNumber}
                        </Link>
                      ) : (
                        payment.orderNumber
                      )
                    ) : (
                      t('purchase.payNoLinkedOrder', '无关联订单')
                    )}
                  </dd>
                </div>
              </>
            ) : compensation ? (
              <>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.compColProblem', '来源问题单')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canProblemQuery && payment.sourceId != null ? (
                      <Link to={problemDetailPath(payment.sourceId)}>
                        {payment.problemNumber ||
                          payment.sourceNumber ||
                          String(payment.sourceId)}
                      </Link>
                    ) : (
                      payment.problemNumber || payment.sourceNumber || '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payLockedRelatedSourceOrder', '关联原订单')}
                  </dt>
                  <dd className="m-0 font-medium tabular-nums">
                    {payment.orderNumber ? (
                      canOrderQuery && payment.orderId != null ? (
                        <Link to={orderDetailPath(payment.orderId)}>
                          {payment.orderNumber}
                        </Link>
                      ) : (
                        payment.orderNumber
                      )
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payLockedRecipient', '收款对象')}
                  </dt>
                  <dd className="m-0 font-medium">{payment.payeeName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payLockedBusinessScope', '业务口径')}
                  </dt>
                  <dd className="m-0 text-[13px]">
                    {t(
                      'purchase.payScopeComp',
                      '独立赔付 · 不核销采购应付，不计入报销／工资',
                    )}
                  </dd>
                </div>
              </>
            ) : (
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.paySourcePayout', '来源发放单')}
                </dt>
                <dd className="m-0 font-semibold">
                  {canReadSource && payment.sourceId != null ? (
                    <Link
                      to={payoutDetailPath(
                        payment.sourceType === 'PAYROLL'
                          ? 'PAYROLL'
                          : 'COMMISSION',
                        payment.sourceId,
                      )}
                    >
                      {payment.sourceNumber || String(payment.sourceId)}
                    </Link>
                  ) : (
                    payment.sourceNumber || '—'
                  )}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-4 grid gap-3 rounded-[10px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13px] font-semibold">
                {t('purchase.fixedPayeeCard', '固定收款资料')}
              </span>
              <small className={`${styles.muted} text-xs`}>
                {compensation
                  ? t(
                      'purchase.payRecipientLockNoteComp',
                      '问题单手填快照 · 保留前导零，执行时不可改写历史',
                    )
                  : t(
                      'purchase.payRecipientLockNote',
                      '上游审批锁定 · 不可在付款单修改',
                    )}
              </small>
            </div>
            <dl className="m-0 grid gap-3 sm:grid-cols-3">
              <div>
                <dt className={`${styles.muted} text-xs`}>
                  {t('purchase.accountName', '收款户名')}
                </dt>
                <dd className="m-0 mt-1 font-medium">
                  {payment.accountName || payment.payeeName || '—'}
                </dd>
              </div>
              <div>
                <dt className={`${styles.muted} text-xs`}>
                  {t('purchase.payRecipientBankLabel', '开户银行')}
                </dt>
                <dd className="m-0 mt-1 font-medium">
                  {payment.bankName || '—'}
                </dd>
              </div>
              <div>
                <dt className={`${styles.muted} text-xs`}>
                  {t('purchase.accountNo', '收款账号')}
                </dt>
                <dd className="m-0 mt-1 font-mono font-semibold tracking-wide">
                  {payment.accountNo || '—'}
                </dd>
              </div>
            </dl>
          </div>
        </Panel>

        {/* 实际执行记录 */}
        <Panel title={t('purchase.actualExecutionCard', '实际执行记录')}>
          <div className="mt-3">
            {transactions.length ? (
              financeWriter ? (
                <PayoutTransactionsTable
                  transactions={transactions}
                  canBalance={canBalance}
                  accountTitleById={accountTitleById}
                  minimum={760}
                  accountFallback=""
                />
              ) : (
                <EmployeePayoutTable transactions={transactions} />
              )
            ) : (
              <div className="grid justify-items-center gap-2 py-6 text-center">
                <strong className="text-sm font-medium">
                  {t('purchase.payNotPaidYet', '尚未实付')}
                </strong>
                <span className={`${styles.muted} text-xs`}>
                  {compensation
                    ? t(
                        'purchase.payExecEmptyComp',
                        '待执行赔付付款单不扣减公司余额；实际出账后同步回写源问题单、公司账户余额与资金流水，不重复计损。',
                      )
                    : personnel
                      ? t(
                          'purchase.payDisbursementRecordHint',
                          '实际支付后可在付款记录中查看凭证与回单。',
                        )
                      : t(
                          'purchase.payExecEmptyPending',
                          '待执行付款单不减少公司余额或供应商应付。',
                        )}
                </span>
              </div>
            )}
          </div>
        </Panel>

        {/* 底部双栏：核销/回写说明 + 付款留痕 */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel
            title={
              compensation
                ? t('purchase.compSourceCardTitle', '源问题单与赔付回写说明')
                : personnel
                  ? t('purchase.payoutSourceCard', '来源发放单与回执说明')
                  : t('purchase.writeoffDetailCard', '付款核销明细')
            }
          >
            <dl className="mt-3 grid gap-3 rounded-[10px] border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] p-4 sm:grid-cols-2">
              {payment.sourceType === 'REIMBURSEMENT' && reimbursementId ? (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.reimbColDoc', '报销单 / 采购')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canReimbQuery ? (
                      <Link to={reimbursementDetailPath(reimbursementId)}>
                        {reimbursementNumber || reimbursementId}
                      </Link>
                    ) : (
                      reimbursementNumber || reimbursementId
                    )}
                  </dd>
                </div>
              ) : payment.sourceType === 'PURCHASE' && purchaseOrderId ? (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payableColDoc', '供应商应付')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canPayableQuery ? (
                      <Link to={payableDetailPath(purchaseOrderId)}>
                        {payableNumber || purchaseOrderId}
                      </Link>
                    ) : (
                      payableNumber || purchaseOrderId
                    )}
                  </dd>
                </div>
              ) : personnel ? (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.paySourcePayout', '来源发放单')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {canReadSource && payment.sourceId != null ? (
                      <Link
                        to={payoutDetailPath(
                          payment.sourceType === 'PAYROLL'
                            ? 'PAYROLL'
                            : 'COMMISSION',
                          payment.sourceId,
                        )}
                      >
                        {payment.sourceNumber || String(payment.sourceId)}
                      </Link>
                    ) : (
                      payment.sourceNumber || '—'
                    )}
                  </dd>
                </div>
              ) : compensation ? (
                <>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {t('purchase.compColProblem', '来源问题单')}
                    </dt>
                    <dd className="m-0 font-mono font-semibold">
                      {canProblemQuery && payment.sourceId != null ? (
                        <Link to={problemDetailPath(payment.sourceId)}>
                          {payment.problemNumber ||
                            payment.sourceNumber ||
                            String(payment.sourceId)}
                        </Link>
                      ) : (
                        payment.problemNumber || payment.sourceNumber || '—'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {t('purchase.compColOrder', '关联原订单')}
                    </dt>
                    <dd className="m-0 font-mono font-semibold">
                      {canOrderQuery && payment.orderId != null ? (
                        <Link to={orderDetailPath(payment.orderId)}>
                          {payment.orderNumber || String(payment.orderId)}
                        </Link>
                      ) : (
                        payment.orderNumber || '—'
                      )}
                    </dd>
                  </div>
                </>
              ) : (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.payColSource', '业务来源')}
                  </dt>
                  <dd className="m-0 font-semibold">
                    {payment.sourceNumber || '—'}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.status', '状态')}
                </dt>
                <dd className="m-0">
                  <PaymentExecutionStatusTag status={payment.executionStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {personnel || compensation
                    ? t('purchase.payColLocked', '锁定金额（CNY）')
                    : t('purchase.plannedWriteoff', '计划核销（CNY）')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {cny(payment.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {personnel || compensation
                    ? t('purchase.payColPaid', '已执行（CNY）')
                    : t('purchase.actualWriteoff', '实际核销（CNY）')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-success)]">
                  {cny(payment.netPaidAmount)}
                </dd>
              </div>
              {compensation && canProblemQuery && problemPaymentsQuery.data && (
                <>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {t(
                        'purchase.compProblemConfirmedTotal',
                        '问题单确认赔付总额（CNY）',
                      )}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(
                        problemPaymentsQuery.data.confirmedCompensationAmount,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                      {t(
                        'purchase.compProblemPaidTotal',
                        '问题单累计已付（CNY）',
                      )}{' '}
                      /{' '}
                      {t(
                        'purchase.compProblemRemainingTotal',
                        '问题单剩余待付（CNY）',
                      )}
                    </dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {cny(problemPaymentsQuery.data.paidCompensationAmount)} /{' '}
                      {cny(
                        problemPaymentsQuery.data.remainingCompensationAmount,
                      )}
                    </dd>
                  </div>
                </>
              )}
            </dl>
            {!compensation && !personnel && (
              <p className={`${styles.muted} mt-2 text-xs`}>
                {t(
                  'purchase.payWriteoffOffsetHint',
                  '财务实际执行后按实付净额生效；一张付款单只核销对应采购的唯一供应商应付。',
                )}
              </p>
            )}
            {personnel && (
              <p className="mt-3 text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'purchase.payoutSourceCardHint',
                  '人员发放为整单支付，不核销采购应付，不重复扣减订单利润。',
                )}
              </p>
            )}
            {compensation && (
              <p className="mt-3 text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'purchase.compSourceCardHint',
                  '实际赔付扣减公司人民币账户余额并同步回写源问题单已付及剩余待付金额，不核销采购应付、不计入报销或薪资、不重复扣减经营结果。',
                )}
              </p>
            )}
          </Panel>

          <Panel title={t('purchase.paymentAuditCard', '付款留痕')}>
            <div className="mt-3">
              {personnel ? (
                <PayoutChangeTimeline
                  changes={(changesQuery.data?.records ?? []).map((entry) =>
                    mapPersonnelChange(entry),
                  )}
                />
              ) : compensation ? (
                <ProblemChangeTimeline
                  changes={(changesQuery.data?.records ?? []).map((entry) => {
                    const mapCompSnap = (
                      raw?: Record<string, unknown> | null,
                    ): Sales.ProblemChangeSnapshot | null => {
                      if (!raw) return null;
                      const num = (k: string) =>
                        typeof raw[k] === 'number'
                          ? (raw[k] as number)
                          : raw[k] != null && Number.isFinite(Number(raw[k]))
                            ? Number(raw[k])
                            : null;
                      const str = (k: string) =>
                        typeof raw[k] === 'string' ? (raw[k] as string) : null;
                      return {
                        ...(raw as Sales.ProblemChangeSnapshot),
                        paymentNumber:
                          str('paymentNumber') ?? str('documentNumber'),
                        paymentAmount:
                          num('paymentAmount') ?? num('totalAmount'),
                        paymentNetPaid:
                          num('paymentNetPaid') ?? num('paidAmount'),
                        problemNetPaid:
                          num('problemNetPaid') ?? num('paidAmount'),
                        actionAmount: num('actionAmount'),
                        reason: str('reason'),
                        remark: str('remark'),
                      };
                    };
                    const beforeSnap = mapCompSnap(entry.beforeData);
                    const afterSnap = mapCompSnap(entry.afterData);
                    if (
                      entry.action === 'RECONFIRM' &&
                      beforeSnap?.paymentAmount != null &&
                      afterSnap?.paymentAmount != null &&
                      beforeSnap.paymentAmount !== afterSnap.paymentAmount &&
                      !afterSnap.adjustedPayments?.length
                    ) {
                      afterSnap.adjustedPayments = [
                        {
                          paymentOrderId: payment.id,
                          paymentNumber:
                            afterSnap.paymentNumber ?? payment.paymentNumber,
                          beforeAmount: beforeSnap.paymentAmount,
                          afterAmount: afterSnap.paymentAmount,
                          paymentNetPaid: afterSnap.paymentNetPaid,
                        },
                      ];
                    }
                    return {
                      id: entry.id,
                      problemId: String(payment.sourceId ?? entry.targetId),
                      problemVersion: entry.targetVersion,
                      action: entry.action as Sales.ProblemChangeAction,
                      operatorRoleCode: entry.operatorRoleCode,
                      operatorName: entry.operatorName,
                      beforeData: beforeSnap,
                      afterData: afterSnap,
                      gmtCreate: entry.gmtCreate,
                    };
                  })}
                  canViewPayment={canPayableQuery}
                />
              ) : (
                <ChangeTimeline changes={changesQuery.data?.records} />
              )}
            </div>
          </Panel>
        </div>
      </div>

      {paying && (
        <ExecutePaymentModal
          paymentId={payment.id}
          onCancel={() => setPaying(false)}
          onSaved={onActionDone}
        />
      )}
      {resolving && (
        <UnknownResolveModal
          paymentId={payment.id}
          onCancel={() => setResolving(false)}
          onSaved={onActionDone}
        />
      )}
    </WorkspacePage>
  );
}
