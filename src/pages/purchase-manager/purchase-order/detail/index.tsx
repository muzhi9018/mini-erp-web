import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Tag, Tooltip } from 'antd';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import purchaseZh from '@/locales/zh-CN/purchase';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import UnknownResolveModal from '@/pages/finance-manager/payment-order/UnknownResolveModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceWriter } from '@/pages/finance-manager/role';
import {
  centsText,
  cny,
  isVersionConflict,
  toCents,
} from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import {
  getPurchaseOrder,
  listPurchaseChanges,
  updateExternalNumber,
} from '@/services/purchase/purchaseOrder';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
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
import { PurchaseFulfillmentPanels } from './PurchaseFulfillmentPanels';
import { PurchaseOrderBasicCard } from './PurchaseOrderBasicCard';
import { PurchaseOrderKpiCards } from './PurchaseOrderKpiCards';

export default function PurchaseDetailPage() {
  const scopeKey = useUserScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return (
    <PurchaseDetailContent
      key={`${scopeKey}-${id}`}
      id={id}
      scopeKey={scopeKey}
    />
  );
}

function ExternalNumberEditModal({
  value,
  pending,
  onChange,
  onCancel,
  onSave,
}: {
  value: string;
  pending: boolean;
  onChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  useRestoreFocus();
  return (
    <Modal
      open
      destroyOnHidden
      width="min(880px, calc(100vw - 32px))"
      title={t('purchase.editExternalNumberShort', '修改第三方单号')}
      onCancel={() => !pending && onCancel()}
      onOk={onSave}
      okText={t('purchase.save', '保存')}
      cancelText={t('purchase.cancel', '取消')}
      confirmLoading={pending}
      cancelButtonProps={{ disabled: pending }}
    >
      <div className={`${styles.groupHint} !mb-3`} role="note">
        {t(
          'purchase.externalNumberNotice',
          '第三方采购单号仅用于追溯留痕，不改变采购金额、锁定拆分、付款、验收或发票。',
        )}
      </div>
      <Field label={t('purchase.externalNumber', '第三方采购单号')}>
        {(fieldId) => (
          <Input
            id={fieldId}
            autoFocus
            maxLength={128}
            className="font-mono"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onPressEnter={onSave}
          />
        )}
      </Field>
    </Modal>
  );
}

function PurchaseDetailContent({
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
    queryKey: ['purchase-order', scopeKey, id],
    queryFn: () => getPurchaseOrder(id),
    enabled: Boolean(id),
    retry: false,
  });

  const changesQuery = useInfiniteQuery({
    queryKey: ['purchase-changes', scopeKey, id],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => listPurchaseChanges(id, pageParam, 50),
    getNextPageParam: (lastPage, pages) =>
      lastPage.records.length && pages.length * 50 < lastPage.total
        ? pages.length + 1
        : undefined,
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
      if (!current)
        throw new Error(t('purchase.actionFailed', '操作失败，请稍后重试'));
      return updateExternalNumber({
        id: current.id,
        version: current.version,
        externalNumber: extValue.trim() || null,
      });
    },
    onSuccess: () => {
      message.success(
        t('purchase.externalNumberSaved', '第三方采购单号已更新'),
      );
      refreshAll();
    },
    onError: (cause) => {
      message.error(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
      refreshFinance(['purchase']);
    },
  });

  const order = detailQuery.data;
  if (!order) {
    return (
      <WorkspacePage
        title={t('purchase.purchaseDetailTitle', '采购单详情')}
        actions={
          <Button onClick={() => history.push(purchasePath)}>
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

  const changes = changesQuery.data?.pages.flatMap((page) => page.records);
  const unlinkedChange = changes?.find((c) => c.action === 'UNLINK_ORDER');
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
        balNeed.push(t('purchase.scheduleNeedReceipt', '待验收通过'));
      if (rev.invoiceRequired && order.invoiceStatus !== 'MATCHED') {
        balNeed.push(t('purchase.scheduleNeedInvoice', '待发票核对完成'));
      }
      return [
        {
          stage: 'DEPOSIT' as const,
          amount: rev.depositAmount ?? 0,
          condition: t('purchase.revApproved', '已通过'),
          progress: depPay
            ? t('purchase.scheduleGenerated', '已生成')
            : t('purchase.revPending', '待审批'),
          payment: depPay,
        },
        {
          stage: 'BALANCE' as const,
          amount: rev.balanceAmount ?? 0,
          condition: rev.invoiceRequired
            ? `${t('purchase.receiptAccepted', '验收通过')} + ${t('purchase.invoiceMatched', '核对完成')}`
            : t('purchase.receiptAccepted', '验收通过'),
          progress: balPay
            ? t('purchase.scheduleGenerated', '已生成')
            : balNeed.join(' / ') ||
              t('purchase.scheduleWaitCondition', '条件满足后自动生成'),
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
      need.push(t('purchase.scheduleNeedReceipt', '待验收通过'));
    }
    if (rev.invoiceRequired && order.invoiceStatus !== 'MATCHED') {
      need.push(t('purchase.scheduleNeedInvoice', '待发票核对完成'));
    }
    return [
      {
        stage: 'FULL' as const,
        amount: rev.directAmount,
        condition:
          rev.paymentTerm === 'ON_ACCEPTANCE'
            ? rev.invoiceRequired
              ? `${t('purchase.receiptAccepted', '验收通过')} + ${t('purchase.invoiceMatched', '核对完成')}`
              : t('purchase.receiptAccepted', '验收通过')
            : rev.invoiceRequired
              ? `${t('purchase.revApproved', '已通过')} + ${t('purchase.invoiceMatched', '核对完成')}`
              : t('purchase.revApproved', '已通过'),
        progress: fullPay
          ? t('purchase.scheduleGenerated', '已生成')
          : need.join(' / ') ||
            t('purchase.scheduleWaitCondition', '条件满足后自动生成'),
        payment: fullPay,
      },
    ];
  })();

  const advMode = detectAdvanceMode(rev?.totalAmount, rev?.advanceAmount);

  type SupplierScheduleRow = (typeof supplierScheduleRows)[number];

  const itemColumns: ProColumns<Purchase.PurchaseOrderItem>[] = [
    {
      title: t('purchase.itemSourceTitle', '来源 / 采购项'),
      key: 'productName',
      search: false,
      render: (_, item) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag color={item.orderItemId ? 'blue' : 'default'}>
            {item.orderItemId
              ? t('purchase.itemSourceOrder', '订单带入')
              : t('purchase.itemSourceManual', '手动录入')}
          </Tag>
          <strong>{item.productName}</strong>
        </div>
      ),
    },
    {
      title: t('purchase.itemSpec', '规格说明'),
      key: 'specification',
      search: false,
      render: (_, item) => item.specification || '—',
    },
    {
      title: t('purchase.itemUnitPrice', '采购单价（CNY）'),
      key: 'unitPrice',
      align: 'right',
      search: false,
      render: (_, item) => cny(item.unitPrice),
    },
    {
      title: t('purchase.orderedQty', '采购数量'),
      key: 'quantity',
      search: false,
      render: (_, item) => `${item.quantity} ${item.unitName || ''}`,
    },
    {
      title: t('purchase.itemSubtotal', '小计（CNY）'),
      key: 'lineAmount',
      align: 'right',
      search: false,
      render: (_, item) => <strong>{cny(item.lineAmount)}</strong>,
    },
    {
      title: t('purchase.itemRemark', '行备注'),
      key: 'remark',
      search: false,
      render: (_, item) => item.remark || '—',
    },
  ];

  const scheduleColumns: ProColumns<SupplierScheduleRow>[] = [
    {
      title: t('purchase.scheduleStage', '阶段'),
      key: 'stage',
      search: false,
      render: (_, row) =>
        t(
          `purchase.${stageLabelKey(row.stage)}`,
          (purchaseZh as Record<string, string>)[stageLabelKey(row.stage)],
        ),
    },
    {
      title: t('purchase.scheduleAmount', '阶段金额（CNY）'),
      key: 'amount',
      align: 'right',
      search: false,
      render: (_, row) => cny(row.amount),
    },
    {
      title: t('purchase.scheduleCondition', '付款条件'),
      dataIndex: 'condition',
      key: 'condition',
      search: false,
    },
    {
      title: t('purchase.scheduleProgress', '当前进度'),
      dataIndex: 'progress',
      key: 'progress',
      search: false,
    },
    {
      title: t('purchase.schedulePaymentDoc', '付款单'),
      key: 'payment',
      search: false,
      render: (_, row) =>
        row.payment ? (
          canPaymentQuery ? (
            <Link to={paymentDetailPath(row.payment.id)}>
              {row.payment.paymentNumber}
            </Link>
          ) : (
            row.payment.paymentNumber
          )
        ) : (
          <span className={styles.muted}>
            {t('purchase.scheduleWaitCondition', '条件满足后自动生成')}
          </span>
        ),
    },
  ];

  return (
    <WorkspacePage
      title={
        order.purchaseNumber || t('purchase.unnumberedDraft', '未编号草稿')
      }
      subtitle={`${order.orderNumber ? `${order.orderNumber}${order.orderStatus === 'CANCELLED' ? `（${t('purchase.sourceOrderCancelledTag', '原订单已取消')}）` : ''}` : t('purchase.independentShort', '独立采购 · 公司内部支出')} · ${rev?.supplierName || '—'}`}
      badge={<PurchaseBusinessTag order={order} />}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(purchasePath)}>
            {t('purchase.back', '返回列表')}
          </Button>
          {order.orderId && (
            <Button
              onClick={() => {
                if (order.orderId)
                  history.push(
                    `${orderDetailPath(order.orderId)}?tab=purchases`,
                  );
              }}
            >
              {order.orderStatus === 'CANCELLED'
                ? t('purchase.viewCancelledOrder', '回查原取消订单')
                : t('purchase.viewLinkedOrder', '查看关联订单')}
            </Button>
          )}
          {canUnlink && (
            <Button onClick={() => setModalMode('unlink')}>
              {t('purchase.unlinkOrder', '解除订单关联')}
            </Button>
          )}
          {canEditDraft && (
            <Button type="primary" onClick={() => setModalMode('edit')}>
              {t('purchase.editPurchase', '编辑采购单')}
            </Button>
          )}
          {canDoReview && (
            <Button type="primary" onClick={() => setModalMode('review')}>
              {order.hasPendingChange
                ? t('purchase.reviewChange', '审批变更')
                : t('purchase.reviewPurchase', '业务审批')}
            </Button>
          )}
          {canStartChange && (
            <Tooltip
              title={
                order.hasUnknownPayment
                  ? t(
                      'purchase.unknownBlockPayHint',
                      '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
                    )
                  : undefined
              }
            >
              <Button
                disabled={order.hasUnknownPayment}
                onClick={() => setModalMode('change')}
              >
                {t('purchase.changePurchase', '发起采购变更')}
              </Button>
            </Tooltip>
          )}
          {!order.cancelled && canCancel && (
            <Tooltip
              title={
                cancelBlockers.length > 0
                  ? cancelBlockers
                      .map((code) =>
                        t(
                          `purchase.${cancelBlockerTextKey(code)}`,
                          (purchaseZh as Record<string, string>)[
                            cancelBlockerTextKey(code)
                          ],
                        ),
                      )
                      .join('；')
                  : undefined
              }
            >
              <Button
                danger
                disabled={cancelBlockers.length > 0}
                onClick={() => setModalMode('cancel')}
              >
                {t('purchase.cancelPurchase', '取消采购')}
              </Button>
            </Tooltip>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        {/* 2. 顶部 4 张金额指标卡 */}
        <PurchaseOrderKpiCards
          rev={rev}
          paidPercent={paidPercent}
          paidEmployeeCents={paidEmployeeCents}
          paidSupplierCents={paidSupplierCents}
          remainingCents={remainingCents}
        />

        {/* 3. 语义异常与状态横幅 */}
        {order.cancelled && (
          <Alert
            showIcon
            type="error"
            title={t('purchase.bannerCancelledTitle', '该采购单已取消')}
            description={t(
              'purchase.bannerCancelledDesc',
              '取消原因：{reason} · 取消时间：{time}',
              {
                reason: order.cancelReason || '—',
                time: order.cancelledAt ? dateText(order.cancelledAt) : '—',
              },
            )}
          />
        )}
        {!order.cancelled &&
          order.orderStatus === 'CANCELLED' &&
          order.orderId && (
            <Alert
              showIcon
              type="warning"
              title={t(
                'purchase.bannerOrderCancelledTitle',
                '关联销售订单已取消',
              )}
              description={t(
                'purchase.bannerOrderCancelledDesc',
                '采购单不随销售订单取消作废，仍可继续推进或显式解除订单关联；不再向该已取消订单新增成本或提成。',
              )}
            />
          )}
        {!order.orderId && unlinkedChange && (
          <Alert
            showIcon
            type="info"
            title={t(
              'purchase.bannerUnlinkedTitle',
              '已解除订单关联（当前为独立采购）',
            )}
            description={`${unlinkedFromOrder ? t('purchase.unlinkedOrderLabel', '无关联 · 原 {order}（已解除）', { order: unlinkedFromOrder }) : ''} · ${unlinkedChange.operatorName || '—'} · ${dateText(unlinkedChange.gmtCreate)}`}
          />
        )}
        {order.hasPendingChange && openRev && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'purchase.bannerPendingChangeTitle',
              '存在待审批的采购变更',
            )}
            description={t(
              'purchase.bannerPendingChangeDesc',
              '变更前总额 {before} → 变更后总额 {after} · 原因：{reason}。审批期间下游操作已暂停。',
              {
                before: cny(rev?.totalAmount),
                after: cny(openRev.totalAmount),
                reason: openRev.changeReason || '—',
              },
            )}
          />
        )}
        {!order.cancelled &&
          order.orderId &&
          order.costMatchesApproved === false && (
            <Alert
              showIcon
              type="warning"
              title={t(
                'purchase.costMismatchBanner',
                '已确认订单采购成本（{confirmed}）与当前批准总额（{approved}）不一致，请财务核对并更正成本。',
                {
                  confirmed: cny(order.confirmedCostAmount),
                  approved: cny(rev?.totalAmount),
                },
              )}
              action={
                canReview ? (
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => setModalMode('reconcile-cost')}
                  >
                    {t('purchase.reconcileCostBtn', '更正订单采购成本')}
                  </Button>
                ) : undefined
              }
            />
          )}
        {!order.cancelled && order.closed && (
          <Alert
            showIcon
            type="success"
            title={t(
              'purchase.bannerClosedTitle',
              '整单已闭环（付款已付清 · 收货验收通过 · 发票核对完成）',
            )}
          />
        )}

        {/* 4. 采购进度三卡独立展示 */}
        {!order.cancelled && (
          <Panel
            title={t('purchase.progressTitle', '采购进度（三项独立推进）')}
            hint={t(
              'purchase.progressPanelHint',
              '资料完整后可在系统内完成整单闭环；当前按实际进度独立推进。',
            )}
          >
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.progressPayment', '公司付款')}
                </div>
                <div className="flex items-center gap-2">
                  {order.hasUnknownPayment ? (
                    <Tag color="orange">
                      {t('purchase.payUnknown', '结果待核对')}
                    </Tag>
                  ) : (
                    <WriteoffStatusTag status={order.writeoffStatus} />
                  )}
                  <span className="text-xs text-[var(--ant-color-text-secondary)]">
                    {cny(centsText(totalPaidCents))} / {cny(rev?.totalAmount)}
                  </span>
                </div>
                <div className={`${styles.muted} mt-2`}>
                  {t(
                    'purchase.progressPaymentHint',
                    '汇总公司实际报销与直付净额',
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.progressReceipt', '收货验收')}
                </div>
                <ReceiptStatusTag status={order.receiptStatus} />
                <div className={`${styles.muted} mt-2`}>
                  {t(
                    'purchase.progressReceiptHint',
                    '按实际到货登记，不等付款或发票',
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
                <div className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.progressInvoice', '发票核对')}
                </div>
                <InvoiceStatusTag status={order.invoiceStatus} />
                <div className={`${styles.muted} mt-2`}>
                  {t(
                    'purchase.progressInvoiceHint',
                    '票到随时补齐，同一采购统一核对',
                  )}
                </div>
              </div>
            </div>
          </Panel>
        )}

        {/* 5. 采购与锁定拆分卡 */}
        <PurchaseOrderBasicCard
          order={order}
          rev={rev}
          canUpdate={canUpdate}
          advPercent={advPercent}
          dirPercent={dirPercent}
          advMode={advMode}
          advanceCents={advanceCents}
          directCents={directCents}
          supplierReceivedCents={supplierReceivedCents}
          onEdit={() => {
            setExtValue(order.externalNumber ?? '');
            setModalMode('ext-number');
          }}
        />

        {/* 6. 采购明细卡 */}
        <Panel
          title={t('purchase.itemsCard', '采购明细')}
          hint={t('purchase.itemsCount', '共 {count} 项', {
            count: rev?.items?.length ?? 0,
          })}
        >
          <div className="mt-3">
            <ProTable<Purchase.PurchaseOrderItem>
              rowKey={(item) =>
                String(item.id ?? `${item.productName}-${item.quantity}`)
              }
              columns={itemColumns}
              dataSource={rev?.items ?? []}
              search={false}
              options={false}
              dateFormatter="string"
              pagination={false}
              toolBarRender={false}
              cardProps={false}
              scroll={{ x: 940 }}
            />
            <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
              <span className={styles.muted}>
                {t('purchase.itemsCount', '共 {count} 项', {
                  count: rev?.items?.length ?? 0,
                })}{' '}
                · {t('purchase.itemsLockedFooter', '审批后明细与单价锁定')}
              </span>
              <strong>
                {t('purchase.itemsTotalLabel', '采购项合计（CNY）')}：
                {cny(rev?.totalAmount)}
              </strong>
            </div>
          </div>
        </Panel>

        {/* 7. 供应商付款约定卡（仅公司直付 > 0 展示，无人工申请或审批按钮） */}
        {supplierScheduleRows.length > 0 && (
          <Panel title={t('purchase.supplierScheduleTitle', '供应商付款约定')}>
            <div className="mt-3">
              <ProTable<SupplierScheduleRow>
                rowKey="stage"
                columns={scheduleColumns}
                dataSource={supplierScheduleRows}
                search={false}
                options={false}
                dateFormatter="string"
                pagination={false}
                toolBarRender={false}
                cardProps={false}
                scroll={{ x: 660 }}
              />
            </div>
          </Panel>
        )}

        {/* 8. 双栏区 1：收货验收 + 发票核对 */}
        {!order.cancelled && (
          <PurchaseFulfillmentPanels
            order={order}
            invoiceRequired={Boolean(rev?.invoiceRequired)}
            canOperateFulfillment={canOperateFulfillment}
            canReceipt={canReceipt}
            canInvoice={canInvoice}
            canInvoiceCheck={canInvoiceCheck}
            onOpenReceipt={() => setModalMode('receipt')}
            onOpenInvoice={() => setModalMode('invoice')}
            onOpenInvoiceCheck={() => setModalMode('invoice-check')}
          />
        )}

        {/* 9. 双栏区 2：下游单据与付款 + 审批及变更记录 */}
        <div className={styles.dualAt1100}>
          <Panel
            title={t('purchase.downstreamTitle', '下游单据与付款')}
            action={
              <div className="flex flex-wrap gap-1.5">
                {canReimbQuery && (
                  <Button
                    size="small"
                    onClick={() => history.push(reimbursementPath)}
                  >
                    {t('purchase.viewReimbursements', '查看报销单')}
                  </Button>
                )}
                {canPaymentQuery && (
                  <Button
                    size="small"
                    onClick={() => history.push(paymentPath)}
                  >
                    {t('purchase.goPayments', '进入付款管理')}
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
                      {t('purchase.payableColDoc', '供应商应付')} ·{' '}
                      {cny(order.payable.totalAmount)}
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
                      {t('purchase.reimbColDoc', '报销单 / 采购')} ·{' '}
                      {order.reimbursement.employeeName} ·{' '}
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
                      {t(
                        `purchase.${paymentKindLabelKey(pay)}`,
                        (purchaseZh as Record<string, string>)[
                          paymentKindLabelKey(pay)
                        ],
                      )}{' '}
                      · {pay.payeeName} · {cny(pay.amount)}（
                      {t('purchase.payColPaid', '已执行（CNY）')}{' '}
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
                        {t('purchase.reimbActionResolveUnknown', '核对原结果')}
                      </Button>
                    )}
                    {canExecutePay &&
                      !pay.hasUnknownTransaction &&
                      pay.executionStatus !== 'VOIDED' &&
                      pay.executionStatus !== 'PAID' && (
                        <Tooltip
                          title={
                            !pay.executable
                              ? pay.blockReason ||
                                t('purchase.payPaused', '采购变更暂停')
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
                              {t('purchase.reimbActionPay', '执行支付')}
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
                  <p className={styles.muted}>
                    {t('purchase.empty', '暂无数据')}
                  </p>
                )}
            </div>
          </Panel>

          <Panel title={t('purchase.auditTimelineTitle', '采购审批及变更记录')}>
            <div className="mt-3">
              {changes && (
                <ChangeTimeline changes={changes} revisions={order.revisions} />
              )}
              {(changesQuery.isPending || changesQuery.error) && (
                <QueryStatus
                  pending={changesQuery.isPending}
                  error={changesQuery.error}
                  retry={() => void changesQuery.refetch()}
                />
              )}
              {changesQuery.hasNextPage && (
                <Button
                  type="link"
                  loading={changesQuery.isFetchingNextPage}
                  onClick={() => void changesQuery.fetchNextPage()}
                >
                  {t('purchase.loadEarlierChanges', '加载更早记录')}
                </Button>
              )}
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
        <ExternalNumberEditModal
          value={extValue}
          pending={extMutation.isPending}
          onChange={setExtValue}
          onCancel={() => setModalMode(undefined)}
          onSave={() => extMutation.mutate()}
        />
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
