import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { Button, Modal, Tooltip } from 'antd';
import { useEffect, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import { useI18n } from '@/hooks/useI18n';
import { rememberOrderDetailReturn } from '@/models/orderFilters';
import { payoutRoleLabel } from '@/pages/finance-manager/payouts/shared';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceWriter } from '@/pages/finance-manager/role';
import { toCents } from '@/pages/finance-manager/shared';
import PurchaseOrderFormModal from '@/pages/purchase-manager/purchase-order/PurchaseOrderFormModal';
import {
  PurchaseOrderInvoiceCheckModal,
  PurchaseOrderInvoiceModal,
} from '@/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal';
import PurchaseOrderReceiptModal from '@/pages/purchase-manager/purchase-order/PurchaseOrderReceiptModal';
import PurchaseOrderReviewModal from '@/pages/purchase-manager/purchase-order/PurchaseOrderReviewModal';
import UnlinkOrderModal from '@/pages/purchase-manager/purchase-order/UnlinkOrderModal';
import {
  canMaintainPurchase,
  detectAdvanceMode,
} from '@/pages/purchase-manager/shared/model';
import {
  ActionCell,
  purchaseDetailPath,
  type RowActionItem,
} from '@/pages/purchase-manager/shared/ui';
import {
  getPurchaseOrder,
  listOrderPurchaseChanges,
} from '@/services/purchase/purchaseOrder';
import { dateText } from '@/utils/date';
import { useStyles } from '../shared/style';
import { DetailEmpty, DetailPanel } from './detail/DetailPanel';
import { orderCny } from './shared';
import { useOrderStyles } from './style';

type RowModalAction =
  | 'review'
  | 'edit'
  | 'receipt'
  | 'invoice'
  | 'invoice-check'
  | 'unlink';

type DotTone = 'ok' | 'progress' | 'warn' | 'err' | 'muted';

function isExceptionRow(item: Purchase.OrderPurchaseItemSummary): boolean {
  if (item.cancelled) return false;
  return (
    item.revisionStatus === 'REJECTED' ||
    Boolean(item.hasUnknownPayment) ||
    item.receiptStatus === 'EXCEPTION' ||
    item.invoiceStatus === 'MISMATCH' ||
    Boolean(item.blockers?.includes('COST_AMOUNT_MISMATCH'))
  );
}

export default function SalesOrderPurchasePanel({
  order,
  highlightPurchaseId,
  onClearHighlight,
  summaryQuery,
}: {
  order: Sales.Order;
  highlightPurchaseId?: string;
  onClearHighlight?: () => void;
  summaryQuery: UseQueryResult<Purchase.OrderPurchaseSummary>;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: orderStyles, cx } = useOrderStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const refreshFinance = useFinanceRefresh();

  const [creatingPurchase, setCreatingPurchase] = useState(false);
  const [activeAction, setActiveAction] = useState<{
    id: Purchase.Id;
    type: RowModalAction;
  }>();
  const [activeHighlightId, setActiveHighlightId] = useState<string>();

  const canCreatePurchase = hasPermission(
    'purchase-manager:purchase-order:create',
  );
  const canOpenPurchase = hasPermission(
    'purchase-manager:purchase-order:query',
  );
  const canReview =
    financeWriter && hasPermission('purchase-manager:purchase-order:review');
  const canUpdate = hasPermission('purchase-manager:purchase-order:update');
  const canReceipt = hasPermission('purchase-manager:purchase-order:receipt');
  const canInvoice = hasPermission('purchase-manager:purchase-order:invoice');
  const canInvoiceCheck =
    financeWriter &&
    hasPermission('purchase-manager:purchase-order:invoice-check');

  // 仅已取消的销售订单允许解除关联，其他订单无需查询解除轨迹。
  const cancelled = order.status === 'CANCELLED';
  const changesQuery = useQuery({
    queryKey: ['order-purchase-changes', order.id],
    queryFn: () => listOrderPurchaseChanges(order.id, 1, 50),
    enabled: cancelled && Boolean(order.id),
    retry: false,
  });

  const summary = summaryQuery.isSuccess ? summaryQuery.data : undefined;
  const purchaseRows = summary?.purchases ?? [];

  // 打开行内业务弹窗时按最新详情读取，确保版本、明细与凭证为服务端实时数据。
  const actionDetailQuery = useQuery({
    queryKey: ['order-purchase-action-detail', order.id, activeAction?.id],
    queryFn: async () => {
      const detail = await getPurchaseOrder(activeAction?.id ?? '');
      // 采购可能在列表加载后被解除关联，审批版本号仍未变化。
      if (String(detail.orderId) !== String(order.id)) {
        throw new Error(
          t(
            'purchase.reviewUnavailable',
            '采购状态已变更，请关闭后刷新列表再核对。',
          ),
        );
      }
      return detail;
    },
    enabled: canOpenPurchase && Boolean(activeAction?.id),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });

  type PurchaseSummaryRow = Purchase.OrderPurchaseItemSummary;

  useEffect(() => {
    if (!highlightPurchaseId || !purchaseRows.length) return;
    const targetId = String(highlightPurchaseId);
    setActiveHighlightId(targetId);
    const frame = requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(
        `tr[data-row-key="${CSS.escape(targetId)}"]`,
      );
      if (row) {
        if (typeof row.scrollIntoView === 'function') {
          row.scrollIntoView({ block: 'center', behavior: 'auto' });
        }
        const focusEl =
          row.querySelector<HTMLElement>('a, button:not(:disabled)') ?? row;
        if (focusEl === row) row.setAttribute('tabindex', '-1');
        focusEl.focus({ preventScroll: true });
      }
    });
    const timer = window.setTimeout(() => {
      setActiveHighlightId(undefined);
      onClearHighlight?.();
    }, 2200);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [highlightPurchaseId, purchaseRows.length, onClearHighlight]);

  const orderCompleted = order.status === 'COMPLETED';
  const isOpen =
    order.status === 'RECEIVING' || order.status === 'PENDING_COMPLETION';
  const unlinkedRecords = (
    cancelled && changesQuery.isSuccess ? changesQuery.data.records : []
  ).filter((entry) => entry.action === 'UNLINK_ORDER');

  const activeRows = purchaseRows.filter((item) => !item.cancelled);
  const activeCount = summary?.activePurchaseCount;
  const closedCount = summary?.closedPurchaseCount;
  const excludedCount =
    summary?.cancelledPurchaseCount != null &&
    (!cancelled || changesQuery.isSuccess)
      ? summary.cancelledPurchaseCount + unlinkedRecords.length
      : undefined;
  const pendingApprovalCount = activeRows.filter(
    (item) => item.revisionStatus === 'PENDING' || item.hasPendingChange,
  ).length;
  const exceptionCount = activeRows.filter(isExceptionRow).length;
  const allClosed =
    activeCount != null &&
    activeCount > 0 &&
    closedCount === activeCount &&
    summary?.completable === true;

  const refreshAfterPurchaseMutation = (focusPurchaseId?: Purchase.Id) => {
    setActiveAction(undefined);
    setCreatingPurchase(false);
    void refreshFinance(['purchase']);
    if (focusPurchaseId) {
      requestAnimationFrame(() => {
        const row = document.querySelector<HTMLElement>(
          `tr[data-row-key="${CSS.escape(String(focusPurchaseId))}"]`,
        );
        const focusEl =
          row?.querySelector<HTMLElement>('a, button:not(:disabled)') ?? row;
        if (focusEl) {
          if (focusEl === row) row?.setAttribute('tabindex', '-1');
          focusEl.focus({ preventScroll: true });
        }
      });
    }
  };

  const renderDotStatus = (text: string, tone: DotTone, title?: string) => {
    if (tone === 'muted') {
      return (
        <span
          className={cx(orderStyles.poDotStatus, orderStyles.poDotMuted)}
          title={title}
        >
          {text}
        </span>
      );
    }
    const toneCls =
      tone === 'ok'
        ? orderStyles.poDotOk
        : tone === 'err'
          ? orderStyles.poDotErr
          : tone === 'warn'
            ? orderStyles.poDotWarn
            : orderStyles.poDotProgress;
    return (
      <span
        className={cx(orderStyles.poDotStatus, toneCls)}
        title={title ?? text}
      >
        <i aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  };

  const renderApprovalCell = (item: PurchaseSummaryRow) => {
    if (item.cancelled) {
      return (
        <div>
          <span className={cx(orderStyles.poBadge, orderStyles.poBadgeDanger)}>
            {t('purchase.revCancelled', '已取消')}
          </span>
          <div className={styles.muted}>
            {t('order.poExcludedFromClosure', '排除完结检查')}
          </div>
        </div>
      );
    }
    if (item.hasPendingChange) {
      return (
        <div>
          <span className={cx(orderStyles.poBadge, orderStyles.poBadgeWarning)}>
            {t('purchase.revPendingChange', '变更待审批')}
          </span>
          <div className={styles.muted}>
            {t('order.poDownstreamPaused', '下游暂停')}
          </div>
        </div>
      );
    }
    if (item.revisionStatus === 'DRAFT') {
      return (
        <div>
          <span className={cx(orderStyles.poBadge, orderStyles.poBadgeNeutral)}>
            {t('purchase.revDraft', '草稿')}
          </span>
          <div className={styles.muted}>
            {t('order.poDraftNotSubmitted', '未提交审批')}
          </div>
        </div>
      );
    }
    if (item.revisionStatus === 'PENDING') {
      return (
        <span className={cx(orderStyles.poBadge, orderStyles.poBadgeWarning)}>
          {t('purchase.revPending', '待审批')}
        </span>
      );
    }
    if (item.revisionStatus === 'REJECTED') {
      return (
        <div>
          <span className={cx(orderStyles.poBadge, orderStyles.poBadgeDanger)}>
            {t('purchase.revRejected', '已驳回')}
          </span>
          <div className={styles.muted}>
            {t('order.poRejectedCanResubmit', '补正可重提')}
          </div>
        </div>
      );
    }
    if (item.revisionStatus !== 'APPROVED') return '—';
    return (
      <div>
        <span className={cx(orderStyles.poBadge, orderStyles.poBadgeSuccess)}>
          {t('order.poStatusApproved', '已审批')}
        </span>
        {item.closed && (
          <div className={orderStyles.poSubOk}>
            {t('order.poFullClosed', '整单闭环')}
          </div>
        )}
      </div>
    );
  };

  const renderPaymentStatusCell = (item: PurchaseSummaryRow) => {
    if (item.cancelled || item.revisionStatus !== 'APPROVED') {
      return renderDotStatus('—', 'muted');
    }
    if (item.hasUnknownPayment) {
      return renderDotStatus(
        t('purchase.payUnknown', '结果待核对'),
        'err',
        t('purchase.progressPayment', '公司付款'),
      );
    }
    if (item.writeoffStatus === 'SETTLED') {
      return renderDotStatus(t('purchase.writeoffSettled', '已付清'), 'ok');
    }
    if (item.writeoffStatus === 'PARTIAL') {
      return renderDotStatus(
        t('purchase.writeoffPartial', '部分付款'),
        'progress',
      );
    }
    return renderDotStatus(t('purchase.writeoffUnpaid', '未付款'), 'progress');
  };

  const renderReceiptStatusCell = (item: PurchaseSummaryRow) => {
    if (item.cancelled || item.revisionStatus !== 'APPROVED') {
      return renderDotStatus('—', 'muted');
    }
    const dot =
      item.receiptStatus === 'ACCEPTED'
        ? renderDotStatus(t('purchase.receiptAccepted', '验收通过'), 'ok')
        : item.receiptStatus === 'EXCEPTION'
          ? renderDotStatus(t('purchase.receiptException', '验收异常'), 'err')
          : renderDotStatus(t('purchase.receiptPending', '待收货'), 'progress');
    const hasCostMismatch = Boolean(
      item.blockers?.includes('COST_AMOUNT_MISMATCH'),
    );
    const hasConfirmedCost =
      item.receiptStatus === 'ACCEPTED' &&
      item.confirmedCostAmount != null &&
      !item.blockers?.includes('COST_MISSING');
    return (
      <div>
        {dot}
        {hasCostMismatch ? (
          <div className={orderStyles.poSubWarn}>
            {t('order.poCostMismatchShort', '成本待更正')}
          </div>
        ) : hasConfirmedCost ? (
          <div className={orderStyles.poSubOk}>
            {t('order.poCostBookedTag', '已计成本')}
          </div>
        ) : null}
      </div>
    );
  };

  const renderInvoiceStatusCell = (item: PurchaseSummaryRow) => {
    if (item.cancelled || item.revisionStatus !== 'APPROVED') {
      return renderDotStatus('—', 'muted');
    }
    if (item.invoiceStatus === 'MATCHED') {
      return renderDotStatus(t('purchase.invoiceMatched', '核对完成'), 'ok');
    }
    if (item.invoiceStatus === 'MISMATCH') {
      return renderDotStatus(
        t('purchase.invoiceMismatch', '差异待处理'),
        'err',
      );
    }
    if (item.invoiceStatus === 'PENDING') {
      return renderDotStatus(
        t('purchase.invoicePending', '已登记待核票'),
        'warn',
      );
    }
    if (item.invoiceStatus === 'WAIT_RECEIPT') {
      return renderDotStatus(
        t('purchase.invoiceWaitReceipt', '已到票待匹配'),
        'progress',
      );
    }
    return renderDotStatus(t('purchase.invoiceMissing', '待补票'), 'progress');
  };

  const buildRowActions = (item: PurchaseSummaryRow): RowActionItem[] => {
    const actions: RowActionItem[] = [];
    if (!canOpenPurchase) return actions;
    const maintainable = canMaintainPurchase(item, currentUser);

    actions.push({
      key: 'detail',
      label: t('purchase.detail', '详情'),
      onClick: () => {
        rememberOrderDetailReturn({
          orderId: String(order.id),
          tab: 'purchases',
          purchaseOrderId: String(item.purchaseOrderId),
        });
        history.push(purchaseDetailPath(item.purchaseOrderId));
      },
    });

    if (item.cancelled) return actions;

    // 业务审批 / 审批变更（仅财务或管理员，且订单未完结）
    if (
      !orderCompleted &&
      canReview &&
      (item.revisionStatus === 'PENDING' || item.hasPendingChange)
    ) {
      actions.push({
        key: 'review',
        label: item.hasPendingChange
          ? t('purchase.reviewChange', '审批变更')
          : t('purchase.reviewPurchase', '业务审批'),
        onClick: () =>
          setActiveAction({ id: item.purchaseOrderId, type: 'review' }),
      });
    }

    // 编辑采购（草稿或已驳回，具维护权且订单未完结）
    if (
      !orderCompleted &&
      maintainable &&
      canUpdate &&
      (item.revisionStatus === 'DRAFT' || item.revisionStatus === 'REJECTED')
    ) {
      actions.push({
        key: 'edit',
        label: t('order.poActionEdit', '编辑采购'),
        onClick: () =>
          setActiveAction({ id: item.purchaseOrderId, type: 'edit' }),
      });
    }

    // 已审批且无待审变更、订单未完结：收货验收 / 登记或补正发票 / 财务核票
    if (
      !orderCompleted &&
      item.revisionStatus === 'APPROVED' &&
      !item.hasPendingChange
    ) {
      if (maintainable && canReceipt && item.receiptStatus !== 'ACCEPTED') {
        actions.push({
          key: 'receipt',
          label:
            item.receiptStatus === 'EXCEPTION'
              ? t('order.poActionUpdateReceipt', '更新验收')
              : t('order.poActionReceipt', '收货验收'),
          onClick: () =>
            setActiveAction({ id: item.purchaseOrderId, type: 'receipt' }),
        });
      }
      if (maintainable && canInvoice && item.invoiceStatus !== 'MATCHED') {
        actions.push({
          key: 'invoice',
          label:
            item.invoiceStatus && item.invoiceStatus !== 'MISSING'
              ? t('purchase.updateInvoice', '补正发票')
              : t('purchase.registerInvoice', '登记发票'),
          onClick: () =>
            setActiveAction({ id: item.purchaseOrderId, type: 'invoice' }),
        });
      }
      // 财务核票仅限具备财务核票权限的财务/管理员，不扩大采购人或销售审核权限。
      if (
        canInvoiceCheck &&
        item.invoiceStatus &&
        item.invoiceStatus !== 'MISSING' &&
        item.invoiceStatus !== 'MATCHED'
      ) {
        actions.push({
          key: 'invoice-check',
          label: t('purchase.checkInvoice', '财务核票'),
          onClick: () =>
            setActiveAction({
              id: item.purchaseOrderId,
              type: 'invoice-check',
            }),
        });
      }
    }

    // 原订单已取消：允许有维护权人员显式解除关联
    if (cancelled && maintainable && canUpdate) {
      actions.push({
        key: 'unlink',
        label: t('order.poActionUnlink', '解除关联'),
        onClick: () =>
          setActiveAction({ id: item.purchaseOrderId, type: 'unlink' }),
      });
    }

    return actions;
  };

  const renderPaidSplitCell = (item: PurchaseSummaryRow) => {
    if (item.cancelled || item.revisionStatus !== 'APPROVED') {
      return <span className={styles.muted}>—</span>;
    }
    return (
      <div className={orderStyles.poPaidSplit}>
        <div>
          <span>{t('order.poPaidEmpShort', '员工')}</span>
          <b>{orderCny(item.companyReimbursedAmount)}</b>
        </div>
        <div>
          <span>{t('order.poPaidSupShort', '供应商')}</span>
          <b>{orderCny(item.companyDirectPaidAmount)}</b>
        </div>
      </div>
    );
  };

  const purchaseColumns: ProColumns<PurchaseSummaryRow>[] = [
    {
      title: t('order.poColNumberExternal', '采购单号 / 第三方单号'),
      key: 'purchaseNumber',
      render: (_, item) => (
        <div className="grid gap-0.5">
          {canOpenPurchase ? (
            <Link
              className="font-mono font-semibold text-[var(--ant-color-text)] whitespace-nowrap hover:text-[var(--ant-color-primary)]"
              to={purchaseDetailPath(item.purchaseOrderId)}
              onClick={() =>
                rememberOrderDetailReturn({
                  orderId: String(order.id),
                  tab: 'purchases',
                  purchaseOrderId: String(item.purchaseOrderId),
                })
              }
            >
              {item.purchaseNumber ||
                t('purchase.unnumberedDraft', '未编号草稿')}
            </Link>
          ) : (
            <strong className="font-mono whitespace-nowrap">
              {item.purchaseNumber ||
                t('purchase.unnumberedDraft', '未编号草稿')}
            </strong>
          )}
          <div className={`${styles.muted} font-mono whitespace-nowrap`}>
            {t('order.thirdPartyNumberPrefix', '第三方：')}
            {item.externalNumber || t('purchase.notFilled', '未填写')}
          </div>
          {cancelled && !item.cancelled && (
            <div className={styles.muted}>
              {t(
                'order.purchaseCancelledIndependent',
                '原订单已取消 · 采购独立跟进',
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('purchase.colSupplier', '供应商'),
      key: 'supplierName',
      render: (_, item) => {
        const advMode =
          item.totalAmount != null && item.advanceAmount != null
            ? detectAdvanceMode(item.totalAmount, item.advanceAmount)
            : undefined;
        const advText =
          advMode === 'FULL'
            ? t('purchase.advanceFull', '全额垫付')
            : advMode === 'PARTIAL'
              ? t('purchase.advancePartial', '部分垫付')
              : advMode === 'NONE'
                ? t('purchase.advanceNone', '不垫付')
                : undefined;
        const metaLine = [item.purchaserName, advText]
          .filter(Boolean)
          .join(' · ');
        return (
          <div>
            <strong className="font-semibold text-[var(--ant-color-text)]">
              {item.supplierName || '—'}
            </strong>
            {metaLine && (
              <div
                className={styles.muted}
                title={`${t('purchase.colEmployeeAdvance', '员工垫付（CNY）')} ${orderCny(item.advanceAmount)} · ${t('purchase.colCompanyDirect', '公司直付额（CNY）')} ${orderCny(item.directAmount)}`}
              >
                {metaLine}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: t('order.poColApproval', '审批状态'),
      key: 'approvalStatus',
      render: (_, item) => renderApprovalCell(item),
    },
    {
      title: t('purchase.progressPayment', '公司付款'),
      key: 'paymentStatus',
      render: (_, item) => renderPaymentStatusCell(item),
    },
    {
      title: t('purchase.progressReceipt', '收货验收'),
      key: 'receiptStatus',
      render: (_, item) => renderReceiptStatusCell(item),
    },
    {
      title: t('order.poColInvoice', '票据核对'),
      key: 'invoiceStatus',
      render: (_, item) => renderInvoiceStatusCell(item),
    },
    {
      title: t('purchase.colTotalAmount', '采购总额（CNY）'),
      key: 'totalAmount',
      align: 'right',
      render: (_, item) => (
        <div className="whitespace-nowrap">
          <strong className="tabular-nums">{orderCny(item.totalAmount)}</strong>
          {!item.cancelled && item.revisionStatus !== 'APPROVED' && (
            <div className={styles.muted}>
              {t('order.poUnapprovedEstimate', '未审批预计')}
            </div>
          )}
        </div>
      ),
    },
    {
      title: t('order.poColPaidSplit', '已付（员工 / 供应商）'),
      key: 'paidSplit',
      align: 'right',
      render: (_, item) => renderPaidSplitCell(item),
    },
    {
      title: t('order.purchaseColUnpaid', '剩余未付（CNY）'),
      key: 'unpaidAmount',
      align: 'right',
      render: (_, item) => {
        if (item.cancelled) return <span className={styles.muted}>—</span>;
        if (item.revisionStatus !== 'APPROVED') {
          return (
            <div className="whitespace-nowrap">
              <span className={styles.muted}>—</span>
              <div className={styles.muted}>
                {t('order.poPendingApprovalPayable', '待审批确认')}
              </div>
            </div>
          );
        }
        const isZero = toCents(item.unpaidAmount) === 0n;
        return (
          <span
            className={cx(
              'tabular-nums whitespace-nowrap',
              isZero && orderStyles.poZeroAmount,
            )}
          >
            {orderCny(item.unpaidAmount)}
          </span>
        );
      },
    },
    {
      title: t('order.actions', '操作'),
      key: 'actions',
      valueType: 'option',
      render: (_, item) => {
        const actions = buildRowActions(item);
        if (!actions.length) {
          return (
            <span className={styles.muted}>{t('order.readonly', '只读')}</span>
          );
        }
        return <ActionCell actions={actions} />;
      },
    },
  ];

  const unlinkedColumns: ProColumns<(typeof unlinkedRecords)[number]>[] = [
    {
      title: t('purchase.filterPurchaseNumber', '采购单号'),
      key: 'purchaseNumber',
      render: (_, entry) => {
        const poNumber =
          (entry.afterData?.purchaseNumber as string | undefined) ||
          (entry.beforeData?.purchaseNumber as string | undefined) ||
          String(entry.purchaseOrderId ?? entry.targetId);
        return canOpenPurchase && entry.purchaseOrderId ? (
          <Link
            className="font-mono"
            to={purchaseDetailPath(entry.purchaseOrderId)}
            onClick={() =>
              rememberOrderDetailReturn({
                orderId: String(order.id),
                tab: 'purchases',
                purchaseOrderId: String(entry.purchaseOrderId),
              })
            }
          >
            {poNumber}
          </Link>
        ) : (
          <span className="font-mono">{poNumber}</span>
        );
      },
    },
    {
      title: t('purchase.unlinkedHistoryRelation', '解除前后关系'),
      key: 'relation',
      render: () =>
        `${order.orderNumber} → ${t('purchase.unlinkAfterValue', '无关联订单（独立采购）')}`,
    },
    {
      title: t('purchase.unlinkedHistoryOperator', '操作人 / 角色'),
      key: 'operator',
      render: (_, entry) => (
        <>
          <div>{entry.operatorName || '—'}</div>
          {entry.operatorRoleCode && (
            <div className={styles.muted}>
              {payoutRoleLabel(t, entry.operatorRoleCode)}
            </div>
          )}
        </>
      ),
    },
    {
      title: t('purchase.unlinkedHistoryTime', '解除时间'),
      key: 'gmtCreate',
      render: (_, entry) => dateText(entry.gmtCreate),
    },
    {
      title: t('purchase.remark', '备注'),
      key: 'remark',
      render: (_, entry) => (
        <span className="whitespace-pre-wrap break-words">
          {(entry.afterData?.remark as string | undefined) ||
            (entry.afterData?.reason as string | undefined) ||
            '—'}
        </span>
      ),
    },
  ];

  const panelDescription = !summary?.purchases
    ? undefined
    : purchaseRows.length
      ? t(
          'order.poPanelHasDataDesc',
          '采购建立关联后即时展示；付款、收货验收与核票分别推进，验收通过归集一次成本。',
        )
      : t(
          'order.poPanelEmptyDesc',
          '未关联采购不阻止订单完结；有采购需求时可从本订单新建。',
        );

  const activeOrder =
    actionDetailQuery.isSuccess && canOpenPurchase
      ? actionDetailQuery.data
      : undefined;

  return (
    <div className={styles.stack}>
      {cancelled && (
        <div className={orderStyles.poCancelledBanner} role="note">
          <span>{t('purchase.sourceOrderCancelledTag', '原订单已取消')}</span>
          <p>
            {t(
              'purchase.orderCancelledPurchaseNotice',
              '关联采购、报销、供应商应付及付款不随订单取消暂停或作废，仍独立推进；不再向本取消订单新增采购成本。具备采购维护权限时可在行内或采购详情显式解除关联。',
            )}
          </p>
        </div>
      )}

      <DetailPanel
        title={t('order.purchaseTab', '关联采购')}
        description={panelDescription}
        action={
          canCreatePurchase && purchaseRows.length > 0 ? (
            <Button
              type="primary"
              disabled={!isOpen}
              title={
                !isOpen
                  ? t(
                      'order.closedReason',
                      '订单已完结或已取消，不能新增记录。',
                    )
                  : undefined
              }
              icon={<PlusOutlined aria-hidden="true" />}
              onClick={() => setCreatingPurchase(true)}
            >
              {t('purchase.createPurchaseFromOrder', '从本订单新建采购')}
            </Button>
          ) : undefined
        }
      >
        {!summary?.purchases ? (
          <div className={orderStyles.detailPanelBody}>
            <QueryStatus
              pending={summaryQuery.isPending}
              error={
                summaryQuery.error ??
                (!summaryQuery.isPending &&
                  new Error(t('order.list.unavailable', '暂不可用')))
              }
              retry={() => summaryQuery.refetch()}
            />
          </div>
        ) : purchaseRows.length ? (
          <>
            <section
              className={orderStyles.ordPoSummary}
              aria-label={t('order.poSummaryAria', '关联采购进度摘要')}
            >
              <div className={orderStyles.ordPoMetrics}>
                <span>
                  {t('order.poSummaryActive', '有效关联')}{' '}
                  <strong>{activeCount ?? '—'}</strong>{' '}
                  {t('order.poUnitCount', '单')} ·{' '}
                  {t('order.poSummaryClosed', '已闭环')}{' '}
                  <strong>{closedCount ?? '—'}</strong>{' '}
                  {t('order.poUnitCount', '单')}
                  {excludedCount != null && excludedCount > 0
                    ? t(
                        'order.poSummaryExcluded',
                        '（另含 {count} 单已取消／解除）',
                        {
                          count: excludedCount,
                        },
                      )
                    : ''}
                </span>
                <span className={orderStyles.ordPoSep} aria-hidden="true">
                  ·
                </span>
                <span>
                  {t('order.poSummaryTotal', '采购总额')}{' '}
                  <strong>{orderCny(summary?.totalAmount)}</strong>
                  {t(
                    'order.poSummaryBreakdown',
                    '（已审批 {approved}，未审批预计 {estimated}）',
                    {
                      approved: orderCny(summary?.totalApprovedAmount),
                      estimated: orderCny(summary?.totalUnapprovedAmount),
                    },
                  )}
                </span>
                <span className={orderStyles.ordPoSep} aria-hidden="true">
                  ·
                </span>
                <span>
                  {t('order.poSummaryPaid', '累计实付')}{' '}
                  <strong>{orderCny(summary?.totalPaidAmount)}</strong>
                </span>
                <span className={orderStyles.ordPoSep} aria-hidden="true">
                  ·
                </span>
                <Tooltip
                  title={t(
                    'order.poFormalUnpaidTooltip',
                    '仅统计已审批采购的正式应付余额，未审批预计金额不计入财务应付',
                  )}
                >
                  <span>
                    {t('order.poSummaryUnpaid', '正式剩余未付')}{' '}
                    <strong>
                      {orderCny(summary?.totalFormalUnpaidAmount)}
                    </strong>
                  </span>
                </Tooltip>
              </div>
              <div className={orderStyles.ordPoPills}>
                {pendingApprovalCount > 0 && (
                  <span
                    className={cx(
                      orderStyles.ordPoPill,
                      orderStyles.ordPoPillWarn,
                    )}
                  >
                    {t('order.poPillPendingApproval', '待审批 {count}', {
                      count: pendingApprovalCount,
                    })}
                  </span>
                )}
                {exceptionCount > 0 && (
                  <span
                    className={cx(
                      orderStyles.ordPoPill,
                      orderStyles.ordPoPillErr,
                    )}
                  >
                    {t('order.poPillException', '需关注异常 {count}', {
                      count: exceptionCount,
                    })}
                  </span>
                )}
                {allClosed && (
                  <span
                    className={cx(
                      orderStyles.ordPoPill,
                      orderStyles.ordPoPillOk,
                    )}
                  >
                    {t('order.poPillAllClosed', '有效采购已全部闭环')}
                  </span>
                )}
              </div>
            </section>

            <div className={orderStyles.ordPoTable}>
              <ProTable<PurchaseSummaryRow>
                rowKey={(item) => String(item.purchaseOrderId)}
                rowClassName={(item) =>
                  cx(
                    item.cancelled && 'ord-po-row-muted',
                    activeHighlightId === String(item.purchaseOrderId) &&
                      'ord-po-row-highlight',
                  )
                }
                columns={purchaseColumns}
                dataSource={purchaseRows}
                search={false}
                options={false}
                dateFormatter="string"
                pagination={false}
                toolBarRender={false}
                cardProps={false}
                scroll={{ x: 1180 }}
              />
            </div>
          </>
        ) : (
          <DetailEmpty
            title={
              cancelled
                ? t(
                    'order.cancelledPurchasesEmptyTitle',
                    '本单已取消，暂无关联采购',
                  )
                : t('order.purchasesEmptyTitle', '暂无关联采购')
            }
            description={
              cancelled
                ? t(
                    'order.cancelledPurchasesEmptyDesc',
                    '已取消订单不可发起新采购；若历史存在关联采购或解除记录，将在此独立保留回查。',
                  )
                : t(
                    'order.purchasesEmptyDesc',
                    '本订单未关联采购单；不强制造单，可按需从订单带入商品新建采购。',
                  )
            }
            action={
              canCreatePurchase && isOpen ? (
                <Button
                  type="primary"
                  icon={<PlusOutlined aria-hidden="true" />}
                  onClick={() => setCreatingPurchase(true)}
                >
                  {t('purchase.createPurchaseFromOrder', '从本订单新建采购')}
                </Button>
              ) : undefined
            }
          />
        )}
      </DetailPanel>

      {cancelled && changesQuery.error && (
        <QueryStatus
          error={changesQuery.error}
          retry={() => void changesQuery.refetch()}
        />
      )}
      {unlinkedRecords.length > 0 && (
        <DetailPanel
          title={t('purchase.unlinkedHistoryTitle', '已解除采购关联回查')}
        >
          <ProTable<(typeof unlinkedRecords)[number]>
            rowKey={(entry) => String(entry.id)}
            columns={unlinkedColumns}
            dataSource={unlinkedRecords}
            search={false}
            options={false}
            dateFormatter="string"
            pagination={false}
            toolBarRender={false}
            cardProps={false}
            scroll={{ x: 720 }}
          />
        </DetailPanel>
      )}

      {creatingPurchase && (
        <PurchaseOrderFormModal
          mode="create"
          presetOrder={{
            id: order.id,
            orderNumber: order.orderNumber,
            customerName: order.customerName,
          }}
          onCancel={() => setCreatingPurchase(false)}
          onSaved={() => refreshAfterPurchaseMutation()}
        />
      )}

      {activeAction &&
        (actionDetailQuery.isPending || actionDetailQuery.error) && (
          <Modal
            open
            destroyOnHidden
            width={480}
            title={t('purchase.purchaseDetailTitle', '采购单详情')}
            onCancel={() => setActiveAction(undefined)}
            footer={
              <Button onClick={() => setActiveAction(undefined)}>
                {t('purchase.close', '关闭')}
              </Button>
            }
          >
            <QueryStatus
              pending={actionDetailQuery.isPending}
              error={actionDetailQuery.error}
              retry={() => void actionDetailQuery.refetch()}
            />
          </Modal>
        )}

      {activeAction?.type === 'review' && activeOrder && (
        <PurchaseOrderReviewModal
          order={activeOrder}
          onCancel={() => setActiveAction(undefined)}
          onSaved={() => refreshAfterPurchaseMutation(activeOrder.id)}
        />
      )}

      {activeAction?.type === 'edit' && activeOrder && (
        <PurchaseOrderFormModal
          mode="edit"
          order={activeOrder}
          onCancel={() => setActiveAction(undefined)}
          onSaved={() => refreshAfterPurchaseMutation(activeOrder.id)}
        />
      )}

      {activeAction?.type === 'receipt' && activeOrder && (
        <PurchaseOrderReceiptModal
          order={activeOrder}
          onCancel={() => setActiveAction(undefined)}
          onSaved={() => refreshAfterPurchaseMutation(activeOrder.id)}
        />
      )}

      {activeAction?.type === 'invoice' && activeOrder && (
        <PurchaseOrderInvoiceModal
          order={activeOrder}
          onCancel={() => setActiveAction(undefined)}
          onSaved={() => refreshAfterPurchaseMutation(activeOrder.id)}
        />
      )}

      {activeAction?.type === 'invoice-check' &&
        activeOrder &&
        activeOrder.invoice && (
          <PurchaseOrderInvoiceCheckModal
            order={activeOrder}
            invoice={activeOrder.invoice}
            onCancel={() => setActiveAction(undefined)}
            onSaved={() => refreshAfterPurchaseMutation(activeOrder.id)}
          />
        )}

      {activeAction?.type === 'unlink' && activeOrder && (
        <UnlinkOrderModal
          order={activeOrder}
          onCancel={() => setActiveAction(undefined)}
          onSaved={() => refreshAfterPurchaseMutation(activeOrder.id)}
        />
      )}
    </div>
  );
}
