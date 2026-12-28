import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, Button, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import { useI18n } from '@/hooks/useI18n';
import { rememberOrderDetailReturn } from '@/models/orderFilters';
import { payoutRoleLabel } from '@/pages/finance-manager/payouts/shared';
import PurchaseOrderFormModal from '@/pages/purchase-manager/purchase-order/PurchaseOrderFormModal';
import {
  InvoiceStatusTag,
  purchaseDetailPath,
  ReceiptStatusTag,
  WriteoffStatusTag,
} from '@/pages/purchase-manager/shared/ui';
import {
  getOrderPurchaseSummary,
  getPurchaseOrder,
  listOrderPurchaseChanges,
} from '@/services/purchase/purchaseOrder';
import { dateText } from '@/utils/date';
import { useStyles } from '../shared/style';
import { DetailEmpty, DetailPanel } from './detail/DetailPanel';
import { orderCny } from './shared';
import { useOrderStyles } from './style';

export default function SalesOrderPurchasePanel({
  order,
  highlightPurchaseId,
  onSaved,
}: {
  order: Sales.Order;
  highlightPurchaseId?: string;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
  const { hasPermission } = useAccess();
  const [creatingPurchase, setCreatingPurchase] = useState(false);

  const canQuerySummary =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all') ||
    hasPermission('purchase-manager:purchase-order:query');
  const canCreatePurchase = hasPermission(
    'purchase-manager:purchase-order:create',
  );
  const canOpenPurchase = hasPermission(
    'purchase-manager:purchase-order:query',
  );

  const summaryQuery = useQuery({
    queryKey: ['order-purchase-summary', order.id],
    queryFn: () => getOrderPurchaseSummary(order.id),
    enabled: Boolean(order.id) && canQuerySummary,
    retry: false,
  });

  const changesQuery = useQuery({
    queryKey: ['order-purchase-changes', order.id],
    queryFn: () => listOrderPurchaseChanges(order.id, 1, 50),
    enabled: Boolean(order.id) && canQuerySummary,
    retry: false,
  });

  const summary = summaryQuery.data;
  const purchaseItems = summary?.purchases ?? [];

  // 按已授权的采购详情读取实际净支付拆分（公司已付员工 / 公司已付供应商），不从已付合计臆拆。
  const detailQueries = useQueries({
    queries: purchaseItems.map((item) => ({
      queryKey: ['order-purchase-detail-split', item.purchaseOrderId],
      queryFn: () => getPurchaseOrder(item.purchaseOrderId),
      enabled: Boolean(item.purchaseOrderId) && canOpenPurchase,
      retry: false,
    })),
  });

  type PurchaseSummaryRow = (typeof purchaseItems)[number] & {
    detail: (typeof detailQueries)[number];
  };
  const purchaseRows = purchaseItems.map((item, index) => ({
    ...item,
    detail: detailQueries[index],
  }));
  function paidAmount(
    { detail, purchaseOrderId }: PurchaseSummaryRow,
    field: 'companyReimbursedAmount' | 'companyDirectPaidAmount',
  ) {
    if (!canOpenPurchase || !purchaseOrderId) return '—';
    if (detail.isPending)
      return <span role="status">{t('order.splitLoading', '加载中…')}</span>;
    if (detail.isError)
      return (
        <Button type="link" onClick={() => void detail.refetch()}>
          {t('order.splitFailed', '加载失败，重试')}
        </Button>
      );
    return (
      <span className="tabular-nums whitespace-nowrap">
        {orderCny(detail.data?.payable?.[field])}
      </span>
    );
  }

  useEffect(() => {
    if (!highlightPurchaseId || !purchaseItems.length) return;
    const row = document.querySelector(
      `tr[data-row-key="${CSS.escape(String(highlightPurchaseId))}"]`,
    );
    if (row && typeof row.scrollIntoView === 'function') {
      row.scrollIntoView({ block: 'center' });
    }
  }, [highlightPurchaseId, purchaseItems.length]);

  if (!canQuerySummary) return null;

  const cancelled = order.status === 'CANCELLED';
  const isOpen =
    order.status === 'RECEIVING' || order.status === 'PENDING_COMPLETION';
  const unlinkedRecords = (changesQuery.data?.records ?? []).filter(
    (entry) => entry.action === 'UNLINK_ORDER',
  );

  const purchaseColumns: ProColumns<PurchaseSummaryRow>[] = [
    {
      title: t('order.purchaseColOrder', '采购单'),
      key: 'purchaseNumber',
      render: (_, item) => (
        <div className={styles.listTitle}>
          {canOpenPurchase ? (
            <Link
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
            <span>
              {item.purchaseNumber ||
                t('purchase.unnumberedDraft', '未编号草稿')}
            </span>
          )}
          {item.supplierName && (
            <div className={styles.muted}>{item.supplierName}</div>
          )}
          {item.externalNumber && (
            <div className={`${styles.muted} font-mono`}>
              {t('order.thirdPartyNumberPrefix', '第三方：')}
              {item.externalNumber}
            </div>
          )}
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
      title: t('order.purchaseColStatus', '关联与履约状态'),
      key: 'fulfillmentStatus',
      render: (_, item) => (
        <div className="grid gap-1">
          <div className="flex flex-wrap gap-1">
            {item.cancelled && (
              <Tag color="red">{t('purchase.revCancelled', '已取消')}</Tag>
            )}
            {item.hasPendingChange && (
              <Tag color="orange">
                {t('purchase.revPendingChange', '变更待审批')}
              </Tag>
            )}
            {item.closed && (
              <Tag color="green">{t('purchase.revFulfilled', '履约完成')}</Tag>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            <WriteoffStatusTag status={item.writeoffStatus} />
            <ReceiptStatusTag status={item.receiptStatus} />
            <InvoiceStatusTag status={item.invoiceStatus} />
          </div>
        </div>
      ),
    },
    {
      title: t('purchase.colTotalAmount', '采购总额（CNY）'),
      key: 'totalAmount',
      align: 'right',
      render: (_, item) => (
        <strong className="tabular-nums whitespace-nowrap">
          {orderCny(item.totalAmount)}
        </strong>
      ),
    },
    {
      title: t('order.purchaseColPaidEmployee', '已付员工（CNY）'),
      key: 'paidEmployee',
      align: 'right',
      render: (_, item) => paidAmount(item, 'companyReimbursedAmount'),
    },
    {
      title: t('order.purchaseColPaidSupplier', '已付供应商（CNY）'),
      key: 'paidSupplier',
      align: 'right',
      render: (_, item) => paidAmount(item, 'companyDirectPaidAmount'),
    },
    {
      title: t('order.purchaseColUnpaid', '剩余未付（CNY）'),
      key: 'unpaidAmount',
      align: 'right',
      render: (_, item) => (
        <span className="tabular-nums whitespace-nowrap">
          {orderCny(item.unpaidAmount)}
        </span>
      ),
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
          poNumber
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
          {(entry.afterData?.remark as string | undefined) || '—'}
        </span>
      ),
    },
  ];

  return (
    <div className={styles.stack}>
      {cancelled && (
        <div className={orderStyles.detailNotice} role="note">
          {t(
            'purchase.orderCancelledPurchaseNotice',
            '本订单已取消：关联采购、报销、供应商应付及付款不随订单取消暂停或作废，仍独立推进；不再向本取消订单新增采购成本或提成。具备采购维护权限时可在采购详情显式解除订单关联。',
          )}
        </div>
      )}

      <DetailPanel
        title={t('order.purchaseTab', '关联采购')}
        action={
          canCreatePurchase ? (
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
        {!cancelled &&
          summary &&
          !summary.completable &&
          summary.blockers.length > 0 && (
            <div className={orderStyles.detailPanelBody}>
              <Alert
                showIcon
                type="warning"
                title={t(
                  'purchase.orderCompletionBlockersTitle',
                  '以下关联采购尚未整单闭环，暂不能完结销售订单：',
                )}
                description={
                  <ul className="m-0 pl-4">
                    {summary.blockers.map((blocker) => (
                      <li
                        key={`${blocker.purchaseOrderId}-${blocker.code}-${blocker.message}`}
                      >
                        <strong>
                          {blocker.purchaseNumber || blocker.purchaseOrderId}
                        </strong>
                        ：{blocker.message}
                      </li>
                    ))}
                  </ul>
                }
              />
            </div>
          )}

        {summaryQuery.isPending || summaryQuery.error ? (
          <div className={orderStyles.detailPanelBody}>
            <QueryStatus
              pending={summaryQuery.isPending}
              error={summaryQuery.error}
              retry={() => summaryQuery.refetch()}
            />
          </div>
        ) : purchaseRows.length ? (
          <ProTable<PurchaseSummaryRow>
            rowKey={(item) => String(item.purchaseOrderId)}
            columns={purchaseColumns}
            dataSource={purchaseRows}
            search={false}
            options={false}
            dateFormatter="string"
            pagination={false}
            toolBarRender={false}
            cardProps={false}
            scroll={{ x: 960 }}
          />
        ) : (
          <DetailEmpty
            title={
              cancelled
                ? t(
                    'order.cancelledPurchasesEmptyTitle',
                    '本单已取消，暂无关联采购',
                  )
                : t('order.purchasesEmptyTitle', '尚无关联采购')
            }
            description={
              cancelled
                ? t(
                    'order.cancelledPurchasesEmptyDesc',
                    '已取消订单不可发起新采购；若历史存在关联采购或解除记录，将在此独立保留回查。',
                  )
                : t(
                    'order.purchasesEmptyDesc',
                    '从订单明细带入采购，保存后独立维护；如无需采购，可按收款与成本条件办理后续完结。',
                  )
            }
          />
        )}
      </DetailPanel>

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
          onSaved={() => {
            setCreatingPurchase(false);
            void summaryQuery.refetch();
            void changesQuery.refetch();
            onSaved();
          }}
        />
      )}
    </div>
  );
}
