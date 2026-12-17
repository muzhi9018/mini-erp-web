import { EditOutlined } from '@ant-design/icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Progress, Tag, Tooltip } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import UnknownResolveModal from '@/pages/finance-manager/payment-order/UnknownResolveModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import {
  centsText,
  cny,
  isVersionConflict,
  toCents,
} from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  errorMessage,
  Field,
  GridTable,
  Panel,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  getPurchaseOrder,
  listPurchaseChanges,
  updateExternalNumber,
} from '@/services/purchase/purchaseOrder';
import {
  canMaintainPurchase,
  computeCancelBlockers,
  detectAdvanceMode,
} from '../../shared/model';
import {
  ChangeTimeline,
  InvoiceStatusTag,
  PaymentExecutionStatusTag,
  PurchaseBusinessTag,
  payableDetailPath,
  paymentDetailPath,
  paymentKindLabelKey,
  paymentPath,
  purchasePath,
  ReceiptStatusTag,
  ReimbursementStatusTag,
  reimbursementDetailPath,
  reimbursementPath,
  stageLabelKey,
  termLabelKey,
  usePurchaseText,
  VoucherPreviewTrigger,
  WriteoffStatusTag,
} from '../../shared/ui';
import CancelPurchaseOrderModal, {
  cancelBlockerTextKey,
} from '../CancelPurchaseOrderModal';
import CostReconcileModal from '../CostReconcileModal';
import PurchaseOrderFormModal from '../PurchaseOrderFormModal';
import {
  PurchaseOrderInvoiceCheckModal,
  PurchaseOrderInvoiceModal,
} from '../PurchaseOrderInvoiceModal';
import PurchaseOrderReceiptModal from '../PurchaseOrderReceiptModal';
import PurchaseOrderReviewModal from '../PurchaseOrderReviewModal';
import UnlinkOrderModal from '../UnlinkOrderModal';

export default function PurchaseDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return <PurchaseDetailContent key={`${scopeKey}-${id}`} id={id} />;
}

function PurchaseDetailContent({ id }: { id: string }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();

  const [modalMode, setModalMode] = useState<
    | 'edit'
    | 'change'
    | 'review'
    | 'receipt'
    | 'invoice'
    | 'invoice-check'
    | 'cancel'
    | 'unlink'
    | 'reconcile-cost'
    | 'ext-number'
  >();
  const [extValue, setExtValue] = useState('');
  const [execPaymentId, setExecPaymentId] = useState<Finance.Id>();
  const [resolvePaymentId, setResolvePaymentId] = useState<Finance.Id>();

  const detailQuery = useQuery({
    queryKey: ['purchase-order', id],
    queryFn: () => getPurchaseOrder(id),
    enabled: Boolean(id),
    retry: false,
  });

  const changesQuery = useQuery({
    queryKey: ['purchase-changes', id],
    queryFn: () => listPurchaseChanges(id, 1, 50),
    enabled: Boolean(id),
    retry: false,
  });

  const refreshAll = () => {
    setModalMode(undefined);
    refreshFinance(['purchase']);
  };

  const onPaymentActionDone = () => {
    setExecPaymentId(undefined);
    setResolvePaymentId(undefined);
    refreshFinance(['account', 'ledger', 'purchase']);
  };

  const extMutation = useMutation({
    mutationFn: () => {
      const current = detailQuery.data;
      if (!current) throw new Error(p('actionFailed'));
      return updateExternalNumber({
        id: current.id,
        version: current.version,
        externalNumber: extValue.trim() || null,
      });
    },
    onSuccess: () => {
      message.success(p('externalNumberSaved'));
      refreshAll();
    },
    onError: (cause) => {
      message.error(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
      );
      refreshFinance(['purchase']);
    },
  });

  const order = detailQuery.data;
  if (!order) {
    return (
      <WorkspacePage
        title={p('purchaseDetailTitle')}
        actions={
          <Button onClick={() => history.push(purchasePath)}>
            {p('back')}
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

  const rev = order.currentRevision;
  const openRev = order.openRevision;
  const maintainable = canMaintainPurchase(order, currentUser);
  const canUpdate =
    maintainable && hasPermission('purchase-manager:purchase-order:update');
  const canReview =
    financeWriter && hasPermission('purchase-manager:purchase-order:review');
  const canChange =
    maintainable && hasPermission('purchase-manager:purchase-order:change');
  const canReceipt =
    maintainable && hasPermission('purchase-manager:purchase-order:receipt');
  const canInvoice =
    maintainable && hasPermission('purchase-manager:purchase-order:invoice');
  const canInvoiceCheck =
    financeWriter &&
    hasPermission('purchase-manager:purchase-order:invoice-check');
  const canCancel =
    maintainable && hasPermission('purchase-manager:purchase-order:cancel');
  const canPaymentQuery = hasPermission('finance-manager:payment-order:query');
  const canExecutePay =
    financeWriter && hasPermission('finance-manager:payment-order:execute');
  const canPayableQuery = hasPermission('finance-manager:payment-order:query');
  const canReimbQuery = hasPermission(
    'finance-manager:reimbursement-order:query',
  );

  const totalCents = toCents(rev?.totalAmount ?? 0) ?? 0n;
  const advanceCents = toCents(rev?.advanceAmount ?? 0) ?? 0n;
  const directCents = toCents(rev?.directAmount ?? 0) ?? 0n;

  const paidEmployeeCents =
    toCents(order.payable?.companyReimbursedAmount ?? 0) ?? 0n;
  const paidSupplierCents =
    toCents(order.payable?.companyDirectPaidAmount ?? 0) ?? 0n;
  const totalPaidCents = paidEmployeeCents + paidSupplierCents;
  const remainingCents =
    totalCents > totalPaidCents ? totalCents - totalPaidCents : 0n;
  const paidPercent =
    totalCents > 0n
      ? Math.min(100, Number((totalPaidCents * 100n) / totalCents))
      : 0;

  const advPercent =
    totalCents > 0n
      ? Math.min(100, Number((advanceCents * 100n) / totalCents))
      : 0;
  const dirPercent = totalCents > 0n ? Math.max(0, 100 - advPercent) : 0;

  // 供应商累计已收 = 员工实际垫付 + 公司直接实付（员工报销不重复计入）
  const supplierReceivedCents =
    order.payable?.supplierCumulativeReceived != null
      ? (toCents(order.payable.supplierCumulativeReceived) ??
        advanceCents + paidSupplierCents)
      : advanceCents + paidSupplierCents;

  const cancelBlockers = computeCancelBlockers(order);
  const canEditDraft =
    !order.cancelled &&
    canUpdate &&
    (rev?.status === 'DRAFT' || rev?.status === 'REJECTED');
  const canDoReview =
    !order.cancelled &&
    canReview &&
    (order.hasPendingChange || rev?.status === 'PENDING');
  const canStartChange =
    !order.cancelled &&
    canChange &&
    rev?.status === 'APPROVED' &&
    !order.hasPendingChange &&
    order.orderStatus !== 'COMPLETED';
  const canOperateFulfillment =
    !order.cancelled &&
    rev?.status === 'APPROVED' &&
    !order.hasPendingChange &&
    order.orderStatus !== 'COMPLETED';
  const canUnlink =
    !order.cancelled &&
    canUpdate &&
    Boolean(order.orderId) &&
    order.orderStatus === 'CANCELLED';

  const unlinkedChange = (changesQuery.data?.records ?? []).find(
    (c) => c.action === 'UNLINK_ORDER',
  );
  const unlinkedFromOrder =
    (unlinkedChange?.beforeData?.orderNumber as string | undefined) ||
    (unlinkedChange?.beforeData?.orderId as string | undefined);

  const supplierScheduleRows = (() => {
    if (!rev || directCents <= 0n) return [];
    const byStage = new Map<Finance.PaymentStage, Finance.PaymentOrder>();
    for (const pay of order.payments ?? []) {
      if (
        pay.sourceType === 'PURCHASE' &&
        pay.paymentStage &&
        pay.status !== 'VOIDED'
      ) {
        byStage.set(pay.paymentStage, pay);
      }
    }
    if (rev.paymentTerm === 'SPLIT') {
      const depPay = byStage.get('DEPOSIT');
      const balPay = byStage.get('BALANCE');
      const balNeed: string[] = [];
      if (order.receiptStatus !== 'ACCEPTED')
        balNeed.push(p('scheduleNeedReceipt'));
      if (rev.invoiceRequired && order.invoiceStatus !== 'MATCHED') {
        balNeed.push(p('scheduleNeedInvoice'));
      }
      return [
        {
          stage: 'DEPOSIT' as const,
          amount: rev.depositAmount ?? 0,
          condition: p('revApproved'),
          progress: depPay ? p('scheduleGenerated') : p('revPending'),
          payment: depPay,
        },
        {
          stage: 'BALANCE' as const,
          amount: rev.balanceAmount ?? 0,
          condition: rev.invoiceRequired
            ? `${p('receiptAccepted')} + ${p('invoiceMatched')}`
            : p('receiptAccepted'),
          progress: balPay
            ? p('scheduleGenerated')
            : balNeed.join(' / ') || p('scheduleWaitCondition'),
          payment: balPay,
        },
      ];
    }
    const fullPay = byStage.get('FULL');
    const need: string[] = [];
    if (
      rev.paymentTerm === 'ON_ACCEPTANCE' &&
      order.receiptStatus !== 'ACCEPTED'
    ) {
      need.push(p('scheduleNeedReceipt'));
    }
    if (rev.invoiceRequired && order.invoiceStatus !== 'MATCHED') {
      need.push(p('scheduleNeedInvoice'));
    }
    return [
      {
        stage: 'FULL' as const,
        amount: rev.directAmount,
        condition:
          rev.paymentTerm === 'ON_ACCEPTANCE'
            ? rev.invoiceRequired
              ? `${p('receiptAccepted')} + ${p('invoiceMatched')}`
              : p('receiptAccepted')
            : rev.invoiceRequired
              ? `${p('revApproved')} + ${p('invoiceMatched')}`
              : p('revApproved'),
        progress: fullPay
          ? p('scheduleGenerated')
          : need.join(' / ') || p('scheduleWaitCondition'),
        payment: fullPay,
      },
    ];
  })();

  const advMode = detectAdvanceMode(rev?.totalAmount, rev?.advanceAmount);

  return (
    <WorkspacePage
      title={order.purchaseNumber || p('unnumberedDraft')}
      subtitle={`${order.orderNumber ? `${p('filterOrderNumber')} ${order.orderNumber}` : p('independentShort')} · ${rev?.supplierName || '—'}`}
      badge={<PurchaseBusinessTag order={order} />}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(purchasePath)}>
            {p('back')}
          </Button>
          {order.orderId && (
            <Button
              onClick={() => {
                if (order.orderId) history.push(orderDetailPath(order.orderId));
              }}
            >
              {order.orderStatus === 'CANCELLED'
                ? p('viewCancelledOrder')
                : p('viewLinkedOrder')}
            </Button>
          )}
          {canUnlink && (
            <Button onClick={() => setModalMode('unlink')}>
              {p('unlinkOrder')}
            </Button>
          )}
          {canEditDraft && (
            <Button type="primary" onClick={() => setModalMode('edit')}>
              {p('editPurchase')}
            </Button>
          )}
          {canDoReview && (
            <Button type="primary" onClick={() => setModalMode('review')}>
              {order.hasPendingChange ? p('reviewChange') : p('reviewPurchase')}
            </Button>
          )}
          {canStartChange && (
            <Tooltip
              title={
                order.hasUnknownPayment ? p('unknownBlockPayHint') : undefined
              }
            >
              <Button
                disabled={order.hasUnknownPayment}
                onClick={() => setModalMode('change')}
              >
                {p('changePurchase')}
              </Button>
            </Tooltip>
          )}
          {!order.cancelled && canCancel && (
            <Tooltip
              title={
                cancelBlockers.length > 0
                  ? cancelBlockers
                      .map((code) => p(cancelBlockerTextKey(code)))
                      .join('；')
                  : undefined
              }
            >
              <Button
                danger
                disabled={cancelBlockers.length > 0}
                onClick={() => setModalMode('cancel')}
              >
                {p('cancelPurchase')}
              </Button>
            </Tooltip>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        {/* 2. 顶部 4 张金额指标卡 */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('kpiTotalAmount')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(rev?.totalAmount)}
            </div>
            <div className="mt-2">
              <Progress
                percent={paidPercent}
                size="small"
                format={() => p('kpiPaidPercent', { percent: paidPercent })}
              />
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className="flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              {p('kpiPaidEmployee')}
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {cny(centsText(paidEmployeeCents))}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className="flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
              <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
              {p('kpiPaidSupplier')}
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-primary-text)]">
              {cny(centsText(paidSupplierCents))}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('kpiRemainingUnpaid')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {cny(centsText(remainingCents))}
            </div>
          </div>
        </div>

        {/* 3. 语义异常与状态横幅 */}
        {order.cancelled && (
          <Alert
            showIcon
            type="error"
            title={p('bannerCancelledTitle')}
            description={p('bannerCancelledDesc', {
              reason: order.cancelReason || '—',
              time: order.cancelledAt ? dateText(order.cancelledAt) : '—',
            })}
          />
        )}
        {!order.cancelled &&
          order.orderStatus === 'CANCELLED' &&
          order.orderId && (
            <Alert
              showIcon
              type="warning"
              title={p('bannerOrderCancelledTitle')}
              description={p('bannerOrderCancelledDesc')}
            />
          )}
        {!order.orderId && unlinkedChange && (
          <Alert
            showIcon
            type="info"
            title={p('bannerUnlinkedTitle')}
            description={`${unlinkedFromOrder ? p('unlinkedOrderLabel', { order: unlinkedFromOrder }) : ''} · ${unlinkedChange.operatorName || '—'} · ${dateText(unlinkedChange.gmtCreate)}`}
          />
        )}
        {order.hasPendingChange && openRev && (
          <Alert
            showIcon
            type="warning"
            title={p('bannerPendingChangeTitle')}
            description={p('bannerPendingChangeDesc', {
              before: cny(rev?.totalAmount),
              after: cny(openRev.totalAmount),
              reason: openRev.changeReason || '—',
            })}
          />
        )}
        {!order.cancelled &&
          order.orderId &&
          order.costMatchesApproved === false && (
            <Alert
              showIcon
              type="warning"
              title={p('costMismatchBanner', {
                confirmed: cny(order.confirmedCostAmount),
                approved: cny(rev?.totalAmount),
              })}
              action={
                canReview ? (
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => setModalMode('reconcile-cost')}
                  >
                    {p('reconcileCostBtn')}
                  </Button>
                ) : undefined
              }
            />
          )}
        {!order.cancelled && order.closed && (
          <Alert showIcon type="success" title={p('bannerClosedTitle')} />
        )}

        {/* 4. 采购进度三卡独立展示 */}
        {!order.cancelled && (
          <Panel title={p('progressTitle')}>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                  {p('progressPayment')}
                </div>
                <div className="flex items-center gap-2">
                  {order.hasUnknownPayment ? (
                    <Tag color="orange">{p('payUnknown')}</Tag>
                  ) : (
                    <WriteoffStatusTag status={order.writeoffStatus} />
                  )}
                  <span className="text-xs text-[var(--ant-color-text-secondary)]">
                    {cny(centsText(totalPaidCents))} / {cny(rev?.totalAmount)}
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                  {p('progressReceipt')}
                </div>
                <ReceiptStatusTag status={order.receiptStatus} />
              </div>
              <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                  {p('progressInvoice')}
                </div>
                <InvoiceStatusTag status={order.invoiceStatus} />
              </div>
            </div>
          </Panel>
        )}

        {/* 5. 采购与锁定拆分卡 */}
        <Panel
          title={p('lockedSplitTitle')}
          action={
            !order.cancelled && canUpdate ? (
              <Button
                size="small"
                icon={<EditOutlined aria-hidden="true" />}
                onClick={() => {
                  setExtValue(order.externalNumber ?? '');
                  setModalMode('ext-number');
                }}
              >
                {p('editExternalNumber')}
              </Button>
            ) : undefined
          }
        >
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('filterOrderNumber')}
              </dt>
              <dd className="m-0">
                {order.orderId && order.orderNumber ? (
                  <Link to={orderDetailPath(order.orderId)}>
                    {order.orderNumber}
                  </Link>
                ) : (
                  p('independentShort')
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('colSupplier')}
              </dt>
              <dd className="m-0 font-medium">{rev?.supplierName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('purchaser')}
              </dt>
              <dd className="m-0">{order.purchaserName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('externalNumber')}
              </dt>
              <dd className="m-0 font-mono">
                {order.externalNumber || p('notFilled')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('businessDate')}
              </dt>
              <dd className="m-0">{rev?.businessDate || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('status')}
              </dt>
              <dd className="m-0">
                <PurchaseBusinessTag order={order} />
              </dd>
            </div>
            {rev?.remark && (
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('purchaseRemark')}
                </dt>
                <dd className="m-0 whitespace-pre-wrap">{rev.remark}</dd>
              </div>
            )}
          </dl>

          <div className="mt-4 border-t border-[var(--ant-color-border-secondary)] pt-4">
            <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-black/5">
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
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded border border-[var(--ant-color-success-border)] bg-[var(--ant-color-success-bg)] p-3">
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('colEmployeeAdvance')}（
                  {p(
                    advMode === 'FULL'
                      ? 'advanceFull'
                      : advMode === 'PARTIAL'
                        ? 'advancePartial'
                        : 'advanceNone',
                  )}
                  ）
                </div>
                <div className="mt-1 text-base font-bold text-[var(--ant-color-success)]">
                  {cny(rev?.advanceAmount)}
                </div>
                {advanceCents > 0n && (
                  <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                    {rev?.employeeName || '—'} ·{' '}
                    {rev?.advancedAt ? dateText(rev.advancedAt) : '—'} ·{' '}
                    <VoucherPreviewTrigger
                      attachments={rev?.advanceAttachments}
                    />
                  </div>
                )}
              </div>
              <div className="rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('colCompanyDirect')}
                </div>
                <div className="mt-1 text-base font-bold text-[var(--ant-color-primary-text)]">
                  {cny(rev?.directAmount)}
                </div>
                {directCents > 0n && (
                  <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                    {p(termLabelKey(rev?.paymentTerm))}
                    {rev?.invoiceRequired
                      ? ` · ${p('invoiceRequiredLabel')}`
                      : ''}
                  </div>
                )}
              </div>
              <div className="rounded border border-[var(--ant-color-border-secondary)] p-3">
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('supplierCumulativeReceived')}
                </div>
                <div className="mt-1 text-base font-bold">
                  {cny(centsText(supplierReceivedCents))}
                </div>
                <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                  {p('supplierCumulativeHint')}
                </div>
              </div>
            </div>
          </div>
        </Panel>

        {/* 6. 采购明细卡 */}
        <Panel
          title={p('itemsCard')}
          hint={p('itemsCount', { count: rev?.items?.length ?? 0 })}
        >
          <div className="mt-3">
            <GridTable
              minimum={780}
              alignRight={[2, 4]}
              headers={[
                p('itemName'),
                p('itemSpec'),
                p('itemUnitPrice'),
                p('orderedQty'),
                p('itemSubtotal'),
                p('itemRemark'),
              ]}
            >
              {(rev?.items ?? []).map((item, idx) => (
                <tr key={String(item.id ?? idx)}>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tag color={item.orderItemId ? 'blue' : 'default'}>
                        {p(
                          item.orderItemId
                            ? 'itemSourceOrder'
                            : 'itemSourceManual',
                        )}
                      </Tag>
                      <strong>{item.productName}</strong>
                    </div>
                  </td>
                  <td>{item.specification || '—'}</td>
                  <td className="quote-right">{cny(item.unitPrice)}</td>
                  <td>
                    {item.quantity} {item.unitName || ''}
                  </td>
                  <td className="quote-right">
                    <strong>{cny(item.lineAmount)}</strong>
                  </td>
                  <td>{item.remark || '—'}</td>
                </tr>
              ))}
            </GridTable>
            <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
              <span className={styles.muted}>
                {p('itemsCount', { count: rev?.items?.length ?? 0 })}
              </span>
              <strong>
                {p('itemsTotalLabel')}：{cny(rev?.totalAmount)}
              </strong>
            </div>
          </div>
        </Panel>

        {/* 7. 供应商付款约定卡（仅公司直付 > 0 展示，无人工申请或审批按钮） */}
        {supplierScheduleRows.length > 0 && (
          <Panel title={p('supplierScheduleTitle')}>
            <div className="mt-3">
              <GridTable
                minimum={660}
                alignRight={[1]}
                headers={[
                  p('scheduleStage'),
                  p('scheduleAmount'),
                  p('scheduleCondition'),
                  p('scheduleProgress'),
                  p('schedulePaymentDoc'),
                ]}
              >
                {supplierScheduleRows.map((row) => (
                  <tr key={row.stage}>
                    <td>{p(stageLabelKey(row.stage))}</td>
                    <td className="quote-right">{cny(row.amount)}</td>
                    <td>{row.condition}</td>
                    <td>{row.progress}</td>
                    <td>
                      {row.payment ? (
                        canPaymentQuery ? (
                          <Link to={paymentDetailPath(row.payment.id)}>
                            {row.payment.paymentNumber}
                          </Link>
                        ) : (
                          row.payment.paymentNumber
                        )
                      ) : (
                        <span className={styles.muted}>
                          {p('scheduleWaitCondition')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </GridTable>
            </div>
          </Panel>
        )}

        {/* 8. 双栏区 1：收货验收 + 发票核对 */}
        {!order.cancelled && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title={p('receiptCardTitle')}
              action={
                canOperateFulfillment && canReceipt ? (
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => setModalMode('receipt')}
                  >
                    {order.receipt ? p('updateReceipt') : p('recordReceipt')}
                  </Button>
                ) : undefined
              }
            >
              <div className="mt-3 grid gap-3">
                {order.receipt ? (
                  <>
                    <dl className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                          {p('progressReceipt')}
                        </dt>
                        <dd className="m-0">
                          <ReceiptStatusTag status={order.receipt.status} />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                          {p('receivedDate')}
                        </dt>
                        <dd className="m-0">{order.receipt.receivedDate}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                          {p('receiptVoucher')}
                        </dt>
                        <dd className="m-0">
                          <VoucherPreviewTrigger
                            attachments={order.receipt.attachments}
                          />
                        </dd>
                      </div>
                      {order.receipt.remark && (
                        <div className="sm:col-span-2">
                          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                            {p('receiptRemark')}
                          </dt>
                          <dd className="m-0 whitespace-pre-wrap">
                            {order.receipt.remark}
                          </dd>
                        </div>
                      )}
                    </dl>
                    <GridTable
                      minimum={420}
                      headers={[
                        p('itemName'),
                        p('orderedQty'),
                        p('receivedQty'),
                        p('receiptLineStatus'),
                      ]}
                    >
                      {order.receipt.items.map((line) => {
                        const matched =
                          line.qualityPassed &&
                          Math.abs(
                            line.quantity - (line.orderedQuantity ?? 0),
                          ) < 1e-6;
                        return (
                          <tr key={String(line.purchaseItemId)}>
                            <td>{line.productName}</td>
                            <td>
                              {line.orderedQuantity} {line.unitName || ''}
                            </td>
                            <td>
                              {line.quantity} {line.unitName || ''}
                            </td>
                            <td>
                              <Tag color={matched ? 'green' : 'red'}>
                                {p(
                                  matched
                                    ? 'receiptLineMatch'
                                    : 'receiptLineDiff',
                                )}
                              </Tag>
                            </td>
                          </tr>
                        );
                      })}
                    </GridTable>
                  </>
                ) : (
                  <p className={styles.muted}>{p('receiptNotRecorded')}</p>
                )}
              </div>
            </Panel>

            <Panel
              title={p('invoiceCardTitle')}
              action={
                <div className="flex flex-wrap gap-1.5">
                  {canOperateFulfillment && canInvoice && (
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => setModalMode('invoice')}
                    >
                      {order.invoice
                        ? p('updateInvoice')
                        : p('registerInvoice')}
                    </Button>
                  )}
                  {canOperateFulfillment &&
                    canInvoiceCheck &&
                    order.invoice &&
                    order.invoice.status !== 'MATCHED' && (
                      <Button
                        size="small"
                        onClick={() => setModalMode('invoice-check')}
                      >
                        {p('checkInvoice')}
                      </Button>
                    )}
                </div>
              }
            >
              <div className="mt-3 grid gap-3">
                {order.invoice ? (
                  <dl className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                        {p('progressInvoice')}
                      </dt>
                      <dd className="m-0">
                        <InvoiceStatusTag status={order.invoice.status} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                        {p('invoiceNumber')}
                      </dt>
                      <dd className="m-0 font-mono">
                        {order.invoice.invoiceNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                        {p('invoiceCompanyName')}
                      </dt>
                      <dd className="m-0">{order.invoice.companyName}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                        {p('invoiceTotalAmount')}
                      </dt>
                      <dd className="m-0 font-semibold">
                        {cny(order.invoice.totalAmount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                        {p('invoiceVoucher')}
                      </dt>
                      <dd className="m-0">
                        <VoucherPreviewTrigger
                          attachments={order.invoice.attachments}
                        />
                      </dd>
                    </div>
                    {order.invoice.differenceReason && (
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                          {p('invoiceDiffReason')}
                        </dt>
                        <dd className="m-0 text-[var(--ant-color-error)]">
                          {order.invoice.differenceReason}
                        </dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p className={styles.muted}>{p('invoiceNotRecorded')}</p>
                )}
                <Alert
                  showIcon
                  type="info"
                  title={
                    rev?.invoiceRequired
                      ? p('invoiceRequiredYesHint')
                      : p('invoiceRequiredNoHint')
                  }
                />
              </div>
            </Panel>
          </div>
        )}

        {/* 9. 双栏区 2：下游单据与付款 + 审批及变更记录 */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel
            title={p('downstreamTitle')}
            action={
              <div className="flex flex-wrap gap-1.5">
                {canReimbQuery && (
                  <Button
                    size="small"
                    onClick={() => history.push(reimbursementPath)}
                  >
                    {p('viewReimbursements')}
                  </Button>
                )}
                {canPaymentQuery && (
                  <Button
                    size="small"
                    onClick={() => history.push(paymentPath)}
                  >
                    {p('goPayments')}
                  </Button>
                )}
              </div>
            }
          >
            <div className="mt-3 grid gap-2.5">
              {order.payable && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3">
                  <div>
                    <div className="font-semibold">
                      {canPayableQuery ? (
                        <Link
                          to={payableDetailPath(
                            order.payable.purchaseOrderId ?? order.payable.id,
                          )}
                        >
                          {order.payable.payableNumber}
                        </Link>
                      ) : (
                        order.payable.payableNumber
                      )}
                    </div>
                    <div className={styles.muted}>
                      {p('payableColDoc')} · {cny(order.payable.totalAmount)}
                    </div>
                  </div>
                  <WriteoffStatusTag
                    status={order.payable.writeoffStatus}
                    mode="payable"
                  />
                </div>
              )}

              {order.reimbursement && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3">
                  <div>
                    <div className="font-semibold">
                      {canReimbQuery ? (
                        <Link
                          to={reimbursementDetailPath(order.reimbursement.id)}
                        >
                          {order.reimbursement.reimbursementNumber}
                        </Link>
                      ) : (
                        order.reimbursement.reimbursementNumber
                      )}
                    </div>
                    <div className={styles.muted}>
                      {p('reimbColDoc')} · {order.reimbursement.employeeName} ·{' '}
                      {cny(order.reimbursement.amount)}
                    </div>
                  </div>
                  <ReimbursementStatusTag status={order.reimbursement.status} />
                </div>
              )}

              {(order.payments ?? []).map((pay) => (
                <div
                  key={String(pay.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3"
                >
                  <div>
                    <div className="font-semibold">
                      {canPaymentQuery || canReimbQuery ? (
                        <Link to={paymentDetailPath(pay.id)}>
                          {pay.paymentNumber}
                        </Link>
                      ) : (
                        pay.paymentNumber
                      )}
                    </div>
                    <div className={styles.muted}>
                      {p(paymentKindLabelKey(pay))} · {pay.payeeName} ·{' '}
                      {cny(pay.amount)}（{p('payColPaid')}{' '}
                      {cny(pay.netPaidAmount)}）
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PaymentExecutionStatusTag status={pay.executionStatus} />
                    {canExecutePay && pay.hasUnknownTransaction && (
                      <Button
                        type="link"
                        size="small"
                        onClick={() => setResolvePaymentId(pay.id)}
                      >
                        {p('reimbActionResolveUnknown')}
                      </Button>
                    )}
                    {canExecutePay &&
                      !pay.hasUnknownTransaction &&
                      pay.executionStatus !== 'VOIDED' &&
                      pay.executionStatus !== 'PAID' && (
                        <Tooltip
                          title={
                            !pay.executable
                              ? pay.blockReason || p('payPaused')
                              : undefined
                          }
                        >
                          <span>
                            <Button
                              type="link"
                              size="small"
                              disabled={!pay.executable}
                              onClick={() => setExecPaymentId(pay.id)}
                            >
                              {p('reimbActionPay')}
                            </Button>
                          </span>
                        </Tooltip>
                      )}
                  </div>
                </div>
              ))}

              {!order.payable &&
                !order.reimbursement &&
                !order.payments?.length && (
                  <p className={styles.muted}>{p('empty')}</p>
                )}
            </div>
          </Panel>

          <Panel title={p('auditTimelineTitle')}>
            <div className="mt-3">
              <ChangeTimeline changes={changesQuery.data?.records} />
            </div>
          </Panel>
        </div>
      </div>

      {modalMode === 'edit' && (
        <PurchaseOrderFormModal
          mode="edit"
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'change' && (
        <PurchaseOrderFormModal
          mode="change"
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'review' && (
        <PurchaseOrderReviewModal
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'receipt' && (
        <PurchaseOrderReceiptModal
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'invoice' && (
        <PurchaseOrderInvoiceModal
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'invoice-check' && order.invoice && (
        <PurchaseOrderInvoiceCheckModal
          order={order}
          invoice={order.invoice}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'cancel' && (
        <CancelPurchaseOrderModal
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'unlink' && (
        <UnlinkOrderModal
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'reconcile-cost' && (
        <CostReconcileModal
          order={order}
          onCancel={() => setModalMode(undefined)}
          onSaved={refreshAll}
        />
      )}
      {modalMode === 'ext-number' && (
        <Modal
          open
          destroyOnHidden
          width={480}
          title={p('editExternalNumber')}
          onCancel={() => !extMutation.isPending && setModalMode(undefined)}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                onClick={() => setModalMode(undefined)}
                disabled={extMutation.isPending}
              >
                {p('cancel')}
              </Button>
              <Button
                type="primary"
                loading={extMutation.isPending}
                onClick={() => extMutation.mutate()}
              >
                {p('save')}
              </Button>
            </div>
          }
        >
          <Field label={p('externalNumber')}>
            {(fieldId) => (
              <Input
                id={fieldId}
                maxLength={128}
                className="font-mono"
                value={extValue}
                onChange={(e) => setExtValue(e.target.value)}
                onPressEnter={() => extMutation.mutate()}
              />
            )}
          </Field>
        </Modal>
      )}

      {execPaymentId && (
        <ExecutePaymentModal
          paymentId={execPaymentId}
          onCancel={() => setExecPaymentId(undefined)}
          onSaved={onPaymentActionDone}
        />
      )}
      {resolvePaymentId && (
        <UnknownResolveModal
          paymentId={resolvePaymentId}
          onCancel={() => setResolvePaymentId(undefined)}
          onSaved={onPaymentActionDone}
        />
      )}
    </WorkspacePage>
  );
}
