import { PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, Button, Tag } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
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
            <GridTable
              minimum={900}
              alignRight={[2, 3, 4, 5]}
              headers={[
                t('purchase.filterPurchaseNumber', '采购单号'),
                t('purchase.colSupplier', '供应商'),
                t('purchase.colTotalAmount', '采购总额'),
                t('purchase.reimbColPaid', '已付'),
                t('purchase.reimbColUnpaid', '未付'),
                t('purchase.progressPayment', '公司付款'),
                t('purchase.progressReceipt', '收货验收'),
                t('purchase.progressInvoice', '发票核对'),
              ]}
            >
              {summary.purchases.map((item) => (
                <tr key={String(item.purchaseOrderId)}>
                  <td className={styles.listTitle}>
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
                        <Tag color="red">
                          {t('purchase.revCancelled', '已取消')}
                        </Tag>
                      )}
                      {item.hasPendingChange && (
                        <Tag color="orange">
                          {t('purchase.revPendingChange', '变更待审批')}
                        </Tag>
                      )}
                      {item.closed && (
                        <Tag color="green">
                          {t('purchase.revFulfilled', '履约完成')}
                        </Tag>
                      )}
                    </div>
                  </td>
                  <td>{item.supplierName || '—'}</td>
                  <td className="quote-right">
                    <strong>{cny(item.totalAmount)}</strong>
                  </td>
                  <td className="quote-right">{cny(item.paidAmount)}</td>
                  <td className="quote-right">{cny(item.unpaidAmount)}</td>
                  <td className="quote-right">
                    <WriteoffStatusTag status={item.writeoffStatus} />
                  </td>
                  <td>
                    <ReceiptStatusTag status={item.receiptStatus} />
                  </td>
                  <td>
                    <InvoiceStatusTag status={item.invoiceStatus} />
                  </td>
                </tr>
              ))}
            </GridTable>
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
            <GridTable
              minimum={720}
              headers={[
                t('purchase.filterPurchaseNumber', '采购单号'),
                t('purchase.unlinkedHistoryRelation', '解除前后关系'),
                t('purchase.unlinkedHistoryOperator', '操作人 / 角色'),
                t('purchase.unlinkedHistoryTime', '解除时间'),
                t('purchase.remark', '备注'),
              ]}
            >
              {unlinkedRecords.map((entry) => {
                const poNumber =
                  (entry.afterData?.purchaseNumber as string | undefined) ||
                  (entry.beforeData?.purchaseNumber as string | undefined) ||
                  String(entry.purchaseOrderId ?? entry.targetId);
                return (
                  <tr key={String(entry.id)}>
                    <td>
                      {canOpenPurchase && entry.purchaseOrderId ? (
                        <Link to={purchaseDetailPath(entry.purchaseOrderId)}>
                          {poNumber}
                        </Link>
                      ) : (
                        poNumber
                      )}
                    </td>
                    <td>
                      {order.orderNumber} →{' '}
                      {t('purchase.unlinkAfterValue', '无关联订单（独立采购）')}
                    </td>
                    <td>
                      {entry.operatorName || '—'}
                      {entry.operatorRoleCode
                        ? ` · ${entry.operatorRoleCode}`
                        : ''}
                    </td>
                    <td>{dateText(entry.gmtCreate)}</td>
                    <td>
                      {(entry.afterData?.remark as string | undefined) || '—'}
                    </td>
                  </tr>
                );
              })}
            </GridTable>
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
