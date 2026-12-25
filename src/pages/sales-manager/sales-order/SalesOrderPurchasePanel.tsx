import { PlusOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, Button, Tag } from 'antd';
import { useState } from 'react';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import PurchaseOrderFormModal from '@/pages/purchase-manager/purchase-order/PurchaseOrderFormModal';
import {
  InvoiceStatusTag,
  purchaseDetailPath,
  ReceiptStatusTag,
  WriteoffStatusTag,
} from '@/pages/purchase-manager/shared/ui';
import {
  getOrderPurchaseSummary,
  listOrderPurchaseChanges,
} from '@/services/purchase/purchaseOrder';
import { dateText } from '@/utils/date';
import { useStyles } from '../shared/style';

export default function SalesOrderPurchasePanel({
  order,
  onSaved,
}: {
  order: Sales.Order;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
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

  if (!canQuerySummary) return null;

  const summary = summaryQuery.data;
  const isOpen =
    order.status === 'RECEIVING' || order.status === 'PENDING_COMPLETION';
  const unlinkedRecords = (changesQuery.data?.records ?? []).filter(
    (entry) => entry.action === 'UNLINK_ORDER',
  );
  const purchaseColumns: ProColumns<
    NonNullable<typeof summary>['purchases'][number]
  >[] = [
    {
      title: t('purchase.filterPurchaseNumber', '采购单号'),
      key: 'purchaseNumber',
      render: (_, item) => (
        <div className={styles.listTitle}>
          {canOpenPurchase ? (
            <Link to={purchaseDetailPath(item.purchaseOrderId)}>
              {item.purchaseNumber ||
                t('purchase.unnumberedDraft', '未编号草稿')}
            </Link>
          ) : (
            <span>
              {item.purchaseNumber ||
                t('purchase.unnumberedDraft', '未编号草稿')}
            </span>
          )}
          <div className="mt-0.5 flex flex-wrap gap-1">
            {item.externalNumber && (
              <span className="font-mono text-xs text-black/45">
                {item.externalNumber}
              </span>
            )}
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
        </div>
      ),
    },
    {
      title: t('purchase.colSupplier', '供应商'),
      key: 'supplierName',
      render: (_, item) => item.supplierName || '—',
    },
    {
      title: t('purchase.colTotalAmount', '采购总额'),
      key: 'totalAmount',
      align: 'right',
      render: (_, item) => <strong>{cny(item.totalAmount)}</strong>,
    },
    {
      title: t('purchase.reimbColPaid', '已付'),
      key: 'paidAmount',
      align: 'right',
      render: (_, item) => cny(item.paidAmount),
    },
    {
      title: t('purchase.reimbColUnpaid', '未付'),
      key: 'unpaidAmount',
      align: 'right',
      render: (_, item) => cny(item.unpaidAmount),
    },
    {
      title: t('purchase.progressPayment', '公司付款'),
      key: 'writeoffStatus',
      align: 'right',
      render: (_, item) => <WriteoffStatusTag status={item.writeoffStatus} />,
    },
    {
      title: t('purchase.progressReceipt', '收货验收'),
      key: 'receiptStatus',
      render: (_, item) => <ReceiptStatusTag status={item.receiptStatus} />,
    },
    {
      title: t('purchase.progressInvoice', '发票核对'),
      key: 'invoiceStatus',
      render: (_, item) => <InvoiceStatusTag status={item.invoiceStatus} />,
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
          <Link to={purchaseDetailPath(entry.purchaseOrderId)}>{poNumber}</Link>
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
      render: (_, entry) =>
        `${entry.operatorName || '—'}${entry.operatorRoleCode ? ` · ${entry.operatorRoleCode}` : ''}`,
    },
    {
      title: t('purchase.unlinkedHistoryTime', '解除时间'),
      key: 'gmtCreate',
      render: (_, entry) => dateText(entry.gmtCreate),
    },
    {
      title: t('purchase.remark', '备注'),
      key: 'remark',
      render: (_, entry) =>
        (entry.afterData?.remark as string | undefined) || '—',
    },
  ];

  return (
    <div className={styles.stack}>
      <Panel
        title={t('purchase.orderPurchasesTitle', '关联采购单')}
        action={
          isOpen && canCreatePurchase ? (
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined aria-hidden="true" />}
              onClick={() => setCreatingPurchase(true)}
            >
              {t('purchase.createPurchaseFromOrder', '从本订单新建采购')}
            </Button>
          ) : undefined
        }
      >
        <div className="mt-3 grid gap-3">
          {order.status === 'CANCELLED' && (
            <Alert
              showIcon
              type="warning"
              title={t(
                'purchase.orderCancelledPurchaseNotice',
                '原销售订单已取消，关联采购单不随订单取消作废或暂停，仍独立推进；不再向本订单新增成本或提成，有权限可在采购侧显式解除订单关联。',
              )}
            />
          )}

          {summary && !summary.completable && summary.blockers.length > 0 && (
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
          )}

          {summaryQuery.isPending || summaryQuery.error ? (
            <QueryStatus
              pending={summaryQuery.isPending}
              error={summaryQuery.error}
              retry={() => summaryQuery.refetch()}
            />
          ) : summary?.purchases.length ? (
            <ProTable<NonNullable<typeof summary>['purchases'][number]>
              rowKey={(item) => String(item.purchaseOrderId)}
              columns={purchaseColumns}
              dataSource={summary.purchases}
              search={false}
              options={false}
              dateFormatter="string"
              pagination={false}
              toolBarRender={false}
              cardProps={false}
              scroll={{ x: 900 }}
            />
          ) : (
            <p className={styles.muted}>
              {t(
                'purchase.orderPurchasesEmpty',
                '本订单暂无关联采购单；如无需采购，可直接按收款与成本条件完结订单。',
              )}
            </p>
          )}
        </div>
      </Panel>

      {unlinkedRecords.length > 0 && (
        <Panel title={t('purchase.unlinkedHistoryTitle', '已解除采购关联回查')}>
          <div className="mt-3">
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
          </div>
        </Panel>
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
