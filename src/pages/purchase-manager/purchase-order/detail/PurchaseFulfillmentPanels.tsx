import { Button, Tag } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { cny } from '@/pages/finance-manager/shared';
import {
  InvoiceStatusTag,
  ReceiptStatusTag,
  usePurchaseText,
  VoucherPreviewTrigger,
} from '../../shared/ui';

export function PurchaseFulfillmentPanels({
  order,
  invoiceRequired,
  canOperateFulfillment,
  canReceipt,
  canInvoice,
  canInvoiceCheck,
  onOpenReceipt,
  onOpenInvoice,
  onOpenInvoiceCheck,
}: {
  order: Purchase.PurchaseOrder;
  invoiceRequired: boolean;
  canOperateFulfillment: boolean;
  canReceipt: boolean;
  canInvoice: boolean;
  canInvoiceCheck: boolean;
  onOpenReceipt: () => void;
  onOpenInvoice: () => void;
  onOpenInvoiceCheck: () => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  return (
    <div className={styles.dualAt1100}>
      <Panel
        title={p('receiptCardTitle')}
        action={
          canOperateFulfillment && canReceipt ? (
            <Button size="small" type="primary" onClick={onOpenReceipt}>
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
                  <dd className="m-0">
                    {order.receipt.receivedDate
                      ? order.receipt.receivedDate.slice(0, 10)
                      : '—'}
                  </dd>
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
                    Math.abs(line.quantity - (line.orderedQuantity ?? 0)) <
                      1e-6;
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
                          {p(matched ? 'receiptLineMatch' : 'receiptLineDiff')}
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
              <Button size="small" type="primary" onClick={onOpenInvoice}>
                {order.invoice ? p('updateInvoice') : p('registerInvoice')}
              </Button>
            )}
            {canOperateFulfillment &&
              canInvoiceCheck &&
              order.invoice &&
              order.invoice.status !== 'MATCHED' && (
                <Button size="small" onClick={onOpenInvoiceCheck}>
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
                <dd className="m-0 font-mono">{order.invoice.invoiceNumber}</dd>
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
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {invoiceRequired
              ? p('invoiceRequiredYesHint')
              : p('invoiceRequiredNoHint')}
          </div>
        </div>
      </Panel>
    </div>
  );
}
