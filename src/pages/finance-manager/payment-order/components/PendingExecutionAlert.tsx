import { Alert } from 'antd';
import { cny } from '@/pages/finance-manager/shared';
import { usePurchaseText } from '@/pages/purchase-manager/shared/ui';
import { dateText } from '@/utils/date';
import type { PendingExecution } from '../pendingExecution';

export function PendingExecutionAlert({
  pending,
}: {
  pending?: PendingExecution;
}) {
  const p = usePurchaseText();
  if (!pending) return null;
  return (
    <Alert
      showIcon
      type="warning"
      title={p('pendingExecutionTitle')}
      description={
        <div className="grid gap-2">
          <div>{p('pendingExecutionHint')}</div>
          <dl className="grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('payColDoc')}
              </dt>
              <dd className="m-0 font-semibold">{pending.paymentNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayAmount')}
              </dt>
              <dd className="m-0 font-semibold">{cny(pending.amount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayAccount')}
              </dt>
              <dd className="m-0">{pending.accountLabel}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayTime')}
              </dt>
              <dd className="m-0">{dateText(pending.occurredAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayReceipt')}
              </dt>
              <dd className="m-0">
                {pending.vouchers.map((voucher) => voucher.name).join('、') ||
                  '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('pendingExecutionRequestId')}
              </dt>
              <dd className="m-0 break-all font-mono text-xs">
                {pending.requestId}
              </dd>
            </div>
          </dl>
        </div>
      }
    />
  );
}
