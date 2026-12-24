import { EditOutlined } from '@ant-design/icons';
import { Link } from '@umijs/max';
import { Button } from 'antd';
import { Panel } from '@/components/Panel';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { dateText } from '@/utils/date';
import {
  PurchaseBusinessTag,
  termLabelKey,
  usePurchaseText,
  VoucherPreviewTrigger,
} from '../../shared/ui';

export function PurchaseOrderBasicCard({
  order,
  rev,
  canUpdate,
  advPercent,
  dirPercent,
  advMode,
  advanceCents,
  directCents,
  supplierReceivedCents,
  onEdit,
}: {
  order: Purchase.PurchaseOrder;
  rev?: Purchase.PurchaseOrderRevision | null;
  canUpdate: boolean;
  advPercent: number;
  dirPercent: number;
  advMode: 'NONE' | 'PARTIAL' | 'FULL';
  advanceCents: bigint;
  directCents: bigint;
  supplierReceivedCents: bigint;
  onEdit: () => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  return (
    <Panel
      title={p('lockedSplitTitle')}
      action={
        !order.cancelled && canUpdate ? (
          <Button size="small" onClick={onEdit}>
            <EditOutlined aria-hidden="true" />
            {p('editExternalNumberShort')}
          </Button>
        ) : undefined
      }
    >
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('linkedOrderLabel')}
          </dt>
          <dd className="m-0">
            {order.orderId && order.orderNumber ? (
              <Link
                to={`${orderDetailPath(order.orderId)}?tab=purchases`}
                className="font-mono"
              >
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
            {p('status')}
          </dt>
          <dd className="m-0">
            <PurchaseBusinessTag order={order} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('businessDate')}
          </dt>
          <dd className="m-0">
            {rev?.businessDate ? rev.businessDate.slice(0, 10) : '—'}
          </dd>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('purchaseRemark')}
          </dt>
          <dd className="m-0 whitespace-pre-wrap">{rev?.remark || '—'}</dd>
        </div>
      </dl>

      <div className="mt-4 border-t border-[var(--ant-color-border-secondary)] pt-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <strong className="text-sm">{p('splitApprovalTitle')}</strong>
          <span className={styles.muted}>{p('splitApprovalHint')}</span>
        </div>
        <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-black/5">
          {advPercent > 0 && (
            <div
              className="bg-emerald-500"
              style={{ width: `${advPercent}%` }}
            />
          )}
          {dirPercent > 0 && (
            <div className="bg-blue-500" style={{ width: `${dirPercent}%` }} />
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
                <VoucherPreviewTrigger attachments={rev?.advanceAttachments} />
              </div>
            )}
            {advanceCents <= 0n && (
              <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                {p('noEmployeeAdvance')}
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
                {p(termLabelKey(rev?.paymentTerm))} ·{' '}
                {p(
                  rev?.paymentTerm === 'SPLIT'
                    ? 'termSplitHint'
                    : rev?.paymentTerm === 'ON_ACCEPTANCE'
                      ? 'termOnAcceptanceHint'
                      : 'termPrepaidHint',
                )}
                {rev?.invoiceRequired ? ` · ${p('invoiceRequiredLabel')}` : ''}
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
  );
}
