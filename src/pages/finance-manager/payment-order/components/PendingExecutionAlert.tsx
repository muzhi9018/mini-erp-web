import { Alert } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import { dateText } from '@/utils/date';
import type { PendingExecution } from '../pendingExecution';

export function PendingExecutionAlert({
  pending,
}: {
  pending?: PendingExecution;
}) {
  const t = useI18n();
  if (!pending) return null;
  return (
    <Alert
      showIcon
      type="warning"
      title={t(
        'purchase.pendingExecutionTitle',
        '付款结果待核对（已锁定原提交）',
      )}
      description={
        <div className="grid gap-2">
          <div>
            {t(
              'purchase.pendingExecutionHint',
              '原支付请求结果不确定，已锁定原提交的金额、账户、时间、凭证与请求标识。请先核对原付款结果，核实前禁止修改参数或再次执行支付。',
            )}
          </div>
          <dl className="grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.payColDoc', '付款单 / 类型')}
              </dt>
              <dd className="m-0 font-semibold">{pending.paymentNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.executePayAmount', '本次实际执行金额（CNY）')}
              </dt>
              <dd className="m-0 font-semibold">{cny(pending.amount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.executePayAccount', '公司付款账户')}
              </dt>
              <dd className="m-0">{pending.accountLabel}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.executePayTime', '实际付款时间')}
              </dt>
              <dd className="m-0">{dateText(pending.occurredAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.executePayReceipt', '实际付款回单')}
              </dt>
              <dd className="m-0">
                {pending.vouchers.map((voucher) => voucher.name).join('、') ||
                  '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.pendingExecutionRequestId', '原请求标识')}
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
