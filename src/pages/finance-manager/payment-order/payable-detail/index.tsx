import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Button, Progress, Tooltip } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cny, toCents } from '@/pages/finance-manager/shared';
import {
  InvoiceStatusTag,
  PaymentExecutionStatusTag,
  paymentDetailPath,
  paymentPath,
  purchaseDetailPath,
  stageLabelKey,
  termLabelKey,
  WriteoffStatusTag,
} from '@/pages/purchase-manager/shared/ui';
import { getPurchasePayable } from '@/services/finance/paymentOrder';
import { PaymentBanner } from '../components/PaymentBanner';
import ExecutePaymentModal from '../ExecutePaymentModal';
import { paymentBusinessTypeKey } from '../paymentOrderFilters';
import SelectSupplierPaymentModal from '../SelectSupplierPaymentModal';
import UnknownResolveModal from '../UnknownResolveModal';

export default function PayableDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return <PayableDetailContent key={`${scopeKey}-${id}`} id={id} />;
}

function PayableDetailContent({ id }: { id: string }) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const refreshFinance = useFinanceRefresh();

  const [execPaymentId, setExecPaymentId] = useState<Purchase.Id>();
  const [resolvePaymentId, setResolvePaymentId] = useState<Purchase.Id>();
  const [pickingPayments, setPickingPayments] =
    useState<Finance.PaymentOrder[]>();

  const detailQuery = useQuery({
    queryKey: ['purchase-payable', id],
    queryFn: () => getPurchasePayable(id),
    enabled: Boolean(id),
    retry: false,
  });

  const payable = detailQuery.data;
  const backUrl = `${paymentPath}?tab=SUPPLIER`;

  const onActionDone = () => {
    setExecPaymentId(undefined);
    setResolvePaymentId(undefined);
    setPickingPayments(undefined);
    refreshFinance(['account', 'ledger', 'purchase']);
  };

  if (!payable) {
    return (
      <WorkspacePage
        title={t('purchase.payableDetailTitle', '供应商应付详情')}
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

  const executableSupplier = (payable.executableSupplierPayments ?? []).filter(
    (item) => item.sourceType === 'PURCHASE' && item.executable,
  );
  const unknownSupplier = (payable.payments ?? []).find(
    (item) => item.sourceType === 'PURCHASE' && item.hasUnknownTransaction,
  );

  const totalCents = toCents(payable.totalAmount) ?? 0n;
  const paidCents = toCents(payable.paidAmount) ?? 0n;
  const percent =
    totalCents > 0n
      ? Math.min(100, Number((paidCents * 100n) / totalCents))
      : 0;
  const advCents = toCents(payable.advanceAmount) ?? 0n;
  const empRemainingCents =
    advCents - (toCents(payable.companyReimbursedAmount) ?? 0n);
  const directRemainingCents =
    (toCents(payable.directAmount) ?? 0n) -
    (toCents(payable.companyDirectPaidAmount) ?? 0n);
  const advPercent =
    totalCents > 0n ? Math.min(100, Number((advCents * 100n) / totalCents)) : 0;
  const dirPercent = totalCents > 0n ? Math.max(0, 100 - advPercent) : 0;

  return (
    <WorkspacePage
      title={payable.payableNumber}
      subtitle={t(
        'purchase.payableDetailSubtitle',
        '{supplier} · 采购单 {purchase} · 一张采购对应一条全额供应商应付',
        {
          supplier: payable.supplierName || '—',
          purchase: payable.purchaseNumber || '—',
        },
      )}
      badge={
        <WriteoffStatusTag status={payable.writeoffStatus} mode="payable" />
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(backUrl)}>
            {t('purchase.back', '返回列表')}
          </Button>
          {canPurchaseQuery && (
            <Button
              onClick={() =>
                history.push(purchaseDetailPath(payable.purchaseOrderId))
              }
            >
              {t('purchase.filterPurchaseNumber', '采购单号')}：
              {payable.purchaseNumber}
            </Button>
          )}
          {canExecutePay && unknownSupplier && (
            <Button
              type="primary"
              onClick={() => setResolvePaymentId(unknownSupplier.id)}
            >
              {t('purchase.reimbActionResolveUnknown', '核对原结果')}
            </Button>
          )}
          {canExecutePay && !unknownSupplier && (
            <Tooltip
              title={
                executableSupplier.length === 0
                  ? payable.hasPendingChange
                    ? t('purchase.payPaused', '采购变更暂停')
                    : t(
                        'purchase.noExecutableSupplierPayment',
                        '当前无满足付款条件的供应商阶段付款单',
                      )
                  : undefined
              }
            >
              <Button
                type="primary"
                disabled={executableSupplier.length === 0}
                onClick={() => {
                  if (executableSupplier.length === 1) {
                    setExecPaymentId(executableSupplier[0].id);
                  } else if (executableSupplier.length >= 2) {
                    setPickingPayments(executableSupplier);
                  }
                }}
              >
                {t('purchase.reimbActionPay', '执行支付')}
              </Button>
            </Tooltip>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>
              {t('purchase.payableColTotal', '账面全额')}
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(payable.totalAmount)}
            </div>
            <div className="mt-2">
              <Progress percent={percent} size="small" />
            </div>
            <div className={`${styles.muted} mt-2`}>
              {t(
                'purchase.payableCardTotalHint',
                '已核销 {percent}% · 仅建供应商应付',
                { percent },
              )}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>
              {t('purchase.payableColPaid', '已核销')}
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {cny(payable.paidAmount)}
            </div>
            <div className={`${styles.muted} mt-2`}>
              {t('purchase.payableCardPaidHint', '实际支付生效')}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>
              {t('purchase.payableColUnpaid', '未核销')}
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {cny(payable.unpaidAmount)}
            </div>
            <div className={`${styles.muted} mt-2`}>
              {payable.writeoffStatus === 'SETTLED'
                ? t('purchase.payableCardUnpaidSettled', '本应付已全部核销结清')
                : t('purchase.payableCardUnpaidHint', '未执行付款不提前核销')}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>
              {t('purchase.payableColPlanned', '已安排核销')}
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(payable.plannedWriteoffAmount)}
            </div>
            <div className={`${styles.muted} mt-2`}>
              {t('purchase.payableCardPlannedHint', '包括尚待执行的付款单')}
            </div>
          </div>
        </div>

        {payable.hasPendingChange && (
          <PaymentBanner
            tone="warn"
            label={t('purchase.payPaused', '采购变更暂停')}
          >
            {t(
              'purchase.payBannerPausedDesc',
              '来源采购单 {purchase} 存在待审批变更，当前暂停付款执行。',
              {
                purchase: payable.purchaseNumber || '',
              },
            )}
          </PaymentBanner>
        )}
        {payable.hasUnknownPayment && (
          <PaymentBanner
            tone="warn"
            label={t('purchase.payUnknown', '结果待核对')}
          >
            {t(
              'purchase.payBannerUnknownDesc',
              '原交易结果尚未核实，暂未登记出账或核销；核实前禁止重复支付。',
            )}
          </PaymentBanner>
        )}
        {payable.writeoffStatus === 'SETTLED' && (
          <PaymentBanner
            tone="ok"
            label={t('purchase.writeoffPayableSettled', '已结清')}
          >
            {t(
              'purchase.payableSettledDesc',
              '本供应商应付已全部核销结清；发票仍可后续补充核对。',
            )}
          </PaymentBanner>
        )}
        {executableSupplier.length > 0 && (
          <PaymentBanner
            tone="info"
            label={t('purchase.payableExecutableLabel', '可执行支付')}
          >
            {t(
              'purchase.payableExecutableDesc',
              '当前可执行供应商付款（{count} 笔）：{list}。点击“执行支付”直接关联对应供应商付款单，不包含员工垫付部分。',
              {
                count: executableSupplier.length,
                list: executableSupplier
                  .map(
                    (item) =>
                      `${item.paymentNumber}（${t(`purchase.${stageLabelKey(item.paymentStage)}`, (purchaseZh as Record<string, string>)[stageLabelKey(item.paymentStage)])}，剩余 ${cny(item.remainingAmount)}）`,
                  )
                  .join('；'),
              },
            )}
          </PaymentBanner>
        )}
        {executableSupplier.length === 0 &&
          !payable.hasPendingChange &&
          !payable.hasUnknownPayment &&
          payable.writeoffStatus !== 'SETTLED' && (
            <PaymentBanner
              tone="warn"
              label={t('purchase.payBannerBlocked', '暂不可付款')}
            >
              {payable.status === 'VOIDED' ||
              payable.writeoffStatus === 'VOIDED'
                ? t('purchase.writeoffVoided', '已作废')
                : t(
                    'purchase.noExecutableSupplierPayment',
                    '当前无满足付款条件的供应商阶段付款单',
                  )}
            </PaymentBanner>
          )}

        <Panel
          title={t('purchase.payableCompositionCard', '应付构成与采购快照')}
        >
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.filterPurchaseNumber', '采购单号')}
              </dt>
              <dd className="m-0">
                {canPurchaseQuery ? (
                  <Link to={purchaseDetailPath(payable.purchaseOrderId)}>
                    {payable.purchaseNumber || payable.purchaseOrderId}
                  </Link>
                ) : (
                  payable.purchaseNumber || '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.payableColSupplier', '往来供应商')}
              </dt>
              <dd className="m-0 font-medium">{payable.supplierName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.supplierPaymentTerm', '供应商付款约定')}
              </dt>
              <dd className="m-0">
                {payable.directAmount > 0
                  ? t(
                      `purchase.${termLabelKey(payable.paymentTerm)}`,
                      (purchaseZh as Record<string, string>)[
                        termLabelKey(payable.paymentTerm)
                      ],
                    )
                  : t('purchase.advanceFull', '全额垫付')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.progressInvoice', '发票核对')}
              </dt>
              <dd className="m-0">
                <InvoiceStatusTag status={payable.invoiceStatus} />
              </dd>
            </div>
          </dl>

          <div
            className="mt-4 grid gap-3 rounded-[10px] border border-[color-mix(in_srgb,var(--ant-color-primary)_18%,var(--ant-color-border-secondary))] p-4"
            style={{
              background:
                'color-mix(in srgb, var(--ant-color-primary) 2.5%, var(--ant-color-fill-alter))',
            }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13px] font-semibold">
                {t('purchase.payableSplitHeadTitle', '应付核销构成')}
              </span>
              <small className={`${styles.muted} m-0 text-xs`}>
                {t(
                  'purchase.payableSplitHeadHint',
                  '同一供应商应付由员工报销付款与公司直付供应商共同核销，互不重复支付',
                )}
              </small>
            </div>
            <div className="mb-1 flex h-2.5 overflow-hidden rounded-full bg-black/5">
              {advPercent > 0 && (
                <div
                  className="bg-emerald-500"
                  style={{ width: `${advPercent}%` }}
                />
              )}
              {dirPercent > 0 && (
                <div
                  className="bg-blue-500"
                  style={{ width: `${dirPercent}%` }}
                />
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid content-start gap-1">
                <span
                  className={`${styles.muted} inline-flex items-center gap-1.5 text-xs`}
                >
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                  {t('purchase.payableSplitEmpTitle', '员工垫付报销核销')}
                </span>
                <strong className="text-lg font-semibold tabular-nums">
                  {cny(payable.advanceAmount)}
                </strong>
                <small className={`${styles.muted} text-xs`}>
                  {advCents > 0n
                    ? t(
                        'purchase.payableSplitEmpHint',
                        '已核销 {paid} · 剩余 {remaining}（由报销单／付款管理“员工报销”执行）',
                        {
                          paid: cny(payable.companyReimbursedAmount),
                          remaining: cny(
                            Number(
                              empRemainingCents > 0n ? empRemainingCents : 0n,
                            ) / 100,
                          ),
                        },
                      )
                    : t('purchase.payableNoEmployeeAdvance', '无员工垫付')}
                </small>
              </div>
              <div className="grid content-start gap-1">
                <span
                  className={`${styles.muted} inline-flex items-center gap-1.5 text-xs`}
                >
                  <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
                  {t('purchase.payableSplitDirectTitle', '公司直付供应商')}
                </span>
                <strong className="text-lg font-semibold tabular-nums">
                  {cny(payable.directAmount)}
                </strong>
                <small className={`${styles.muted} text-xs`}>
                  {payable.directAmount > 0
                    ? t(
                        'purchase.payableSplitDirectHint',
                        '已核销 {paid} · 剩余 {remaining}（{terms}）',
                        {
                          paid: cny(payable.companyDirectPaidAmount),
                          remaining: cny(
                            Number(
                              directRemainingCents > 0n
                                ? directRemainingCents
                                : 0n,
                            ) / 100,
                          ),
                          terms: t(
                            `purchase.${termLabelKey(payable.paymentTerm)}`,
                            (purchaseZh as Record<string, string>)[
                              termLabelKey(payable.paymentTerm)
                            ],
                          ),
                        },
                      )
                    : t('purchase.payableNoDirectPay', '无需公司直付')}
                </small>
              </div>
              <div className="grid content-start gap-1">
                <span className={`${styles.muted} text-xs`}>
                  {t('purchase.payableInvoiceTerms', '发票与见票条件')}
                </span>
                <strong className="text-lg font-semibold">
                  {payable.invoiceStatus ? (
                    <InvoiceStatusTag status={payable.invoiceStatus} />
                  ) : (
                    t('purchase.payableInvoicePending', '待补票')
                  )}
                </strong>
                <small className={`${styles.muted} text-xs`}>
                  {payable.directAmount <= 0
                    ? t('purchase.payableInvoiceNoNeed', '不适用见票付款')
                    : payable.invoiceRequired
                      ? payable.paymentTerm === 'SPLIT'
                        ? t('purchase.payableInvoiceDeposit', '尾款须票后付款')
                        : t('purchase.payableInvoiceAgree', '约定见票付款')
                      : t('purchase.payableInvoiceNone', '未约定见票付款')}
                </small>
              </div>
            </div>
          </div>
        </Panel>

        <Panel
          title={t('purchase.payableLinkedPaymentsCard', '关联付款与核销')}
        >
          <div className="mt-3">
            {payable.payments?.length ? (
              <GridTable
                minimum={880}
                alignRight={[3, 4, 5]}
                headers={[
                  t('purchase.payColDocNo', '付款单号'),
                  t('purchase.payLockedTypeStage', '付款类型 / 阶段'),
                  t('purchase.payColPayee', '收款对象'),
                  t('purchase.plannedWriteoff', '计划核销'),
                  t('purchase.actualWriteoff', '实际核销'),
                  t('purchase.payColRemaining', '未执行'),
                  t('purchase.status', '状态'),
                  t('purchase.actions', '操作'),
                ]}
              >
                {payable.payments.map((pay) => (
                  <tr key={String(pay.id)}>
                    <td className={styles.listTitle}>
                      <Link to={`${paymentDetailPath(pay.id)}?from=SUPPLIER`}>
                        {pay.paymentNumber}
                      </Link>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            pay.sourceType === 'REIMBURSEMENT'
                              ? 'bg-emerald-500'
                              : 'bg-blue-500'
                          }`}
                        />
                        {t(
                          `purchase.${paymentBusinessTypeKey(pay.sourceType)}`,
                          (purchaseZh as Record<string, string>)[
                            paymentBusinessTypeKey(pay.sourceType)
                          ],
                        )}
                        {pay.paymentStage
                          ? ` · ${t(`purchase.${stageLabelKey(pay.paymentStage)}`, (purchaseZh as Record<string, string>)[stageLabelKey(pay.paymentStage)])}`
                          : ''}
                      </span>
                    </td>
                    <td>
                      <div>{pay.payeeName}</div>
                      <div className={`${styles.muted} text-xs`}>
                        {pay.sourceType === 'REIMBURSEMENT'
                          ? t('purchase.payableEmpSub', '员工报销实付')
                          : t('purchase.payableDirectSub', '供应商实付')}
                      </div>
                    </td>
                    <td className="quote-right">{cny(pay.amount)}</td>
                    <td className="quote-right">{cny(pay.netPaidAmount)}</td>
                    <td className="quote-right">{cny(pay.remainingAmount)}</td>
                    <td>
                      <PaymentExecutionStatusTag status={pay.executionStatus} />
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <Button
                          type="link"
                          size="small"
                          onClick={() =>
                            history.push(
                              `${paymentDetailPath(pay.id)}?from=SUPPLIER`,
                            )
                          }
                        >
                          {t('purchase.detail', '详情')}
                        </Button>
                        {canExecutePay &&
                          pay.sourceType === 'PURCHASE' &&
                          pay.hasUnknownTransaction && (
                            <Button
                              type="link"
                              size="small"
                              onClick={() => setResolvePaymentId(pay.id)}
                            >
                              {t(
                                'purchase.reimbActionResolveUnknown',
                                '核对原结果',
                              )}
                            </Button>
                          )}
                        {canExecutePay &&
                          pay.sourceType === 'PURCHASE' &&
                          pay.executable && (
                            <Button
                              type="link"
                              size="small"
                              onClick={() => setExecPaymentId(pay.id)}
                            >
                              {t('purchase.reimbActionPay', '执行支付')}
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </GridTable>
            ) : (
              <div className="grid justify-items-center gap-2 py-8 text-center">
                <p className={`${styles.muted} m-0`}>
                  {t('purchase.payableLinkedEmptyTitle', '尚未生成关联付款单')}
                </p>
                <span className={`${styles.muted} text-xs`}>
                  {t(
                    'purchase.payableLinkedEmptyHint',
                    '待上游报销核对通过或满足供应商付款约定后，自动生成待执行付款单。',
                  )}
                </span>
              </div>
            )}
          </div>
        </Panel>
      </div>

      {pickingPayments && (
        <SelectSupplierPaymentModal
          payments={pickingPayments}
          onCancel={() => setPickingPayments(undefined)}
          onConfirm={(pid) => {
            setPickingPayments(undefined);
            setExecPaymentId(pid);
          }}
        />
      )}
      {execPaymentId && (
        <ExecutePaymentModal
          paymentId={execPaymentId}
          onCancel={() => setExecPaymentId(undefined)}
          onSaved={onActionDone}
        />
      )}
      {resolvePaymentId && (
        <UnknownResolveModal
          paymentId={resolvePaymentId}
          onCancel={() => setResolvePaymentId(undefined)}
          onSaved={onActionDone}
        />
      )}
    </WorkspacePage>
  );
}
