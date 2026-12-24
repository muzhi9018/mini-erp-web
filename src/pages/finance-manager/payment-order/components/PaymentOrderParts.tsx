import { history } from '@umijs/max';
import { Button, Select, Tooltip } from 'antd';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { toCents } from '@/pages/finance-manager/shared';
import { paymentDetailPath } from '@/pages/purchase-manager/shared/ui';

export function PaymentStatusSelect({
  value,
  onChange,
}: {
  value?: Finance.PaymentExecutionStatus;
  onChange: (value?: Finance.PaymentExecutionStatus) => void;
}) {
  const t = useI18n();
  return (
    <Select
      allowClear
      aria-label={t('purchase.payFilterStatus', '付款状态')}
      placeholder={t('purchase.payFilterStatus', '付款状态')}
      value={value}
      options={[
        {
          value: 'PENDING',
          label: t('purchase.payPending', '待执行'),
        },
        {
          value: 'PARTIAL',
          label: t('purchase.payPartial', '部分已支付'),
        },
        {
          value: 'PAID',
          label: t('purchase.payPaid', '已支付'),
        },
        {
          value: 'UNKNOWN',
          label: t('purchase.payUnknown', '结果待核对'),
        },
        {
          value: 'PAUSED',
          label: t('purchase.payPaused', '采购变更暂停'),
        },
        {
          value: 'VOIDED',
          label: t('purchase.payVoided', '已作废'),
        },
      ]}
      onChange={onChange}
    />
  );
}

export function PaymentFilterButtons({
  onQuery,
  onReset,
}: {
  onQuery?: () => void;
  onReset: () => void;
}) {
  const t = useI18n();
  return (
    <div className="erp-query-actions">
      <Button type="primary" htmlType="submit" onClick={onQuery}>
        {t('purchase.query', '查询')}
      </Button>
      <Button htmlType="button" onClick={onReset}>
        {t('purchase.reset', '重置筛选')}
      </Button>
    </div>
  );
}

export function PaymentOrderActions({
  row,
  fromTab,
  canExecutePay,
  requirePositiveRemaining = false,
  resolveDanger = false,
  blockedFallback,
  onExecute,
  onResolve,
}: {
  row: Finance.PaymentOrder;
  fromTab: 'ALL' | 'EMPLOYEE' | 'COMPENSATION' | 'PAYROLL' | 'COMMISSION';
  canExecutePay: boolean;
  requirePositiveRemaining?: boolean;
  resolveDanger?: boolean;
  blockedFallback: string;
  onExecute: (id: Finance.Id) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const showPay =
    canExecutePay &&
    !row.hasUnknownTransaction &&
    row.executionStatus !== 'VOIDED' &&
    row.executionStatus !== 'PAID' &&
    (!requirePositiveRemaining || (toCents(row.remainingAmount) ?? 0n) > 0n);
  return (
    <div className={styles.rowActions}>
      <Button
        type="link"
        size="small"
        onClick={() =>
          history.push(`${paymentDetailPath(row.id)}?from=${fromTab}`)
        }
      >
        {t('purchase.detail', '详情')}
      </Button>
      {canExecutePay && row.hasUnknownTransaction && (
        <Button
          type="link"
          size="small"
          danger={resolveDanger}
          onClick={() => onResolve(row.id)}
        >
          {t('purchase.reimbActionResolveUnknown', '核对原结果')}
        </Button>
      )}
      {showPay && (
        <Tooltip
          title={
            !row.executable ? row.blockReason || blockedFallback : undefined
          }
        >
          <span>
            <Button
              type="link"
              size="small"
              disabled={!row.executable}
              onClick={() => onExecute(row.id)}
            >
              {t('purchase.reimbActionPay', '执行支付')}
            </Button>
          </span>
        </Tooltip>
      )}
    </div>
  );
}
