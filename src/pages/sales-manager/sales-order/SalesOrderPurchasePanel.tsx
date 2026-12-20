import { PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, Button, Tag } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import { cny } from '@/pages/finance-manager/shared';
import PurchaseOrderFormModal from '@/pages/purchase-manager/purchase-order/PurchaseOrderFormModal';
import {
  InvoiceStatusTag,
  purchaseDetailPath,
  ReceiptStatusTag,
  usePurchaseText,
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
  const p = usePurchaseText();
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
        title={p('orderPurchasesTitle')}
        action={
          isOpen && canCreatePurchase ? (
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined aria-hidden="true" />}
              onClick={() => setCreatingPurchase(true)}
            >
              {p('createPurchaseFromOrder')}
            </Button>
          ) : undefined
        }
      >
        <div className="mt-3 grid gap-3">
          {order.status === 'CANCELLED' && (
            <Alert
              showIcon
              type="warning"
              title={p('orderCancelledPurchaseNotice')}
            />
          )}

          {summary && !summary.completable && summary.blockers.length > 0 && (
            <Alert
              showIcon
              type="warning"
              title={p('orderCompletionBlockersTitle')}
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
                p('filterPurchaseNumber'),
                p('colSupplier'),
                p('colTotalAmount'),
                p('reimbColPaid'),
                p('reimbColUnpaid'),
                p('progressPayment'),
                p('progressReceipt'),
                p('progressInvoice'),
              ]}
            >
              {summary.purchases.map((item) => (
                <tr key={String(item.purchaseOrderId)}>
                  <td className={styles.listTitle}>
                    {canOpenPurchase ? (
                      <Link to={purchaseDetailPath(item.purchaseOrderId)}>
                        {item.purchaseNumber || p('unnumberedDraft')}
                      </Link>
                    ) : (
                      <span>{item.purchaseNumber || p('unnumberedDraft')}</span>
                    )}
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {item.externalNumber && (
                        <span className="font-mono text-xs text-black/45">
                          {item.externalNumber}
                        </span>
                      )}
                      {item.cancelled && (
                        <Tag color="red">{p('revCancelled')}</Tag>
                      )}
                      {item.hasPendingChange && (
                        <Tag color="orange">{p('revPendingChange')}</Tag>
                      )}
                      {item.closed && (
                        <Tag color="green">{p('revFulfilled')}</Tag>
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
            <p className={styles.muted}>{p('orderPurchasesEmpty')}</p>
          )}
        </div>
      </Panel>

      {unlinkedRecords.length > 0 && (
        <Panel title={p('unlinkedHistoryTitle')}>
          <div className="mt-3">
            <GridTable
              minimum={720}
              headers={[
                p('filterPurchaseNumber'),
                p('unlinkedHistoryRelation'),
                p('unlinkedHistoryOperator'),
                p('unlinkedHistoryTime'),
                p('remark'),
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
                      {order.orderNumber} → {p('unlinkAfterValue')}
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
