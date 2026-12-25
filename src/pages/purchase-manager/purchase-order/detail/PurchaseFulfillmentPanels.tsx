import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Button, Tag } from 'antd';
import { Panel } from '@/components/Panel';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import {
  InvoiceStatusTag,
  ReceiptStatusTag,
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
  const t = useI18n();
  const { styles } = useStyles();

  const receiptItemColumns: ProColumns<Purchase.PurchaseOrderReceiptItem>[] = [
    {
      title: t('purchase.itemName', '采购项名称'),
      dataIndex: 'productName',
      key: 'productName',
      search: false,
    },
    {
      title: t('purchase.orderedQty', '采购数量'),
      key: 'orderedQuantity',
      search: false,
      render: (_, line) => `${line.orderedQuantity} ${line.unitName || ''}`,
    },
    {
      title: t('purchase.receivedQty', '实收 / 完成数量'),
      key: 'quantity',
      search: false,
      render: (_, line) => `${line.quantity} ${line.unitName || ''}`,
    },
    {
      title: t('purchase.receiptLineStatus', '验收情况'),
      key: 'status',
      search: false,
      render: (_, line) => {
        const matched =
          line.qualityPassed &&
          Math.abs(line.quantity - (line.orderedQuantity ?? 0)) < 1e-6;
        return (
          <Tag color={matched ? 'green' : 'red'}>
            {matched
              ? t('purchase.receiptLineMatch', '一致')
              : t('purchase.receiptLineDiff', '存在差异')}
          </Tag>
        );
      },
    },
  ];

  return (
    <div className={styles.dualAt1100}>
      <Panel
        title={t('purchase.receiptCardTitle', '收货验收')}
        action={
          canOperateFulfillment && canReceipt ? (
            <Button size="small" type="primary" onClick={onOpenReceipt}>
              {order.receipt
                ? t('purchase.updateReceipt', '更新收货验收')
                : t('purchase.recordReceipt', '登记收货验收')}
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
                    {t('purchase.progressReceipt', '收货验收')}
                  </dt>
                  <dd className="m-0">
                    <ReceiptStatusTag status={order.receipt.status} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.receivedDate', '实际收货日期')}
                  </dt>
                  <dd className="m-0">
                    {order.receipt.receivedDate
                      ? order.receipt.receivedDate.slice(0, 10)
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.receiptVoucher', '验收凭证')}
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
                      {t('purchase.receiptRemark', '异常 / 处理说明')}
                    </dt>
                    <dd className="m-0 whitespace-pre-wrap">
                      {order.receipt.remark}
                    </dd>
                  </div>
                )}
              </dl>
              <ProTable<Purchase.PurchaseOrderReceiptItem>
                rowKey={(line) => String(line.purchaseItemId)}
                columns={receiptItemColumns}
                dataSource={order.receipt.items}
                search={false}
                options={false}
                dateFormatter="string"
                pagination={false}
                toolBarRender={false}
                cardProps={false}
                scroll={{ x: 420 }}
              />
            </>
          ) : (
            <p className={styles.muted}>
              {t(
                'purchase.receiptNotRecorded',
                '尚未登记收货验收；审批通过且无待审变更即可登记，无需等待付款或发票。',
              )}
            </p>
          )}
        </div>
      </Panel>

      <Panel
        title={t('purchase.invoiceCardTitle', '发票核对')}
        action={
          <div className="flex flex-wrap gap-1.5">
            {canOperateFulfillment && canInvoice && (
              <Button size="small" type="primary" onClick={onOpenInvoice}>
                {order.invoice
                  ? t('purchase.updateInvoice', '补正发票')
                  : t('purchase.registerInvoice', '登记发票')}
              </Button>
            )}
            {canOperateFulfillment &&
              canInvoiceCheck &&
              order.invoice &&
              order.invoice.status !== 'MATCHED' && (
                <Button size="small" onClick={onOpenInvoiceCheck}>
                  {t('purchase.checkInvoice', '财务核票')}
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
                  {t('purchase.progressInvoice', '发票核对')}
                </dt>
                <dd className="m-0">
                  <InvoiceStatusTag status={order.invoice.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.invoiceNumber', '发票编号')}
                </dt>
                <dd className="m-0 font-mono">{order.invoice.invoiceNumber}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.invoiceCompanyName', '发票公司抬头')}
                </dt>
                <dd className="m-0">{order.invoice.companyName}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.invoiceTotalAmount', '发票全额（CNY）')}
                </dt>
                <dd className="m-0 font-semibold">
                  {cny(order.invoice.totalAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.invoiceVoucher', '发票凭证')}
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
                    {t('purchase.invoiceDiffReason', '差异说明')}
                  </dt>
                  <dd className="m-0 text-[var(--ant-color-error)]">
                    {order.invoice.differenceReason}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className={styles.muted}>
              {t(
                'purchase.invoiceNotRecorded',
                '尚未登记发票；审批通过后即可登记，后补或补正发票不重审已通过报销。',
              )}
            </p>
          )}
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {invoiceRequired
              ? t(
                  'purchase.invoiceRequiredYesHint',
                  '本采购已约定见票付款，订金以外的供应商付款须先完成发票核对。',
                )
              : t(
                  'purchase.invoiceRequiredNoHint',
                  '本采购未约定见票付款，发票后补不阻断已满足条件的付款与报销。',
                )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
