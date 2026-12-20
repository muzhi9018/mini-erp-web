import { history } from '@umijs/max';
import { Button, Select, Tooltip } from 'antd';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { toCents } from '@/pages/finance-manager/shared';
import {
  paymentDetailPath,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';

export function PaymentStatusSelect({
  value,
  onChange,
}: {
  value?: Finance.PaymentExecutionStatus;
  onChange: (value?: Finance.PaymentExecutionStatus) => void;
}) {
  const p = usePurchaseText();
  return (
    <Select
      className="w-[150px]"
      allowClear
      aria-label={p('payFilterStatus')}
      placeholder={p('payFilterStatus')}
      value={value}
      options={[
        { value: 'PENDING', label: p('payPending') },
        { value: 'PARTIAL', label: p('payPartial') },
        { value: 'PAID', label: p('payPaid') },
        { value: 'UNKNOWN', label: p('payUnknown') },
        { value: 'PAUSED', label: p('payPaused') },
        { value: 'VOIDED', label: p('payVoided') },
      ]}
      onChange={onChange}
    />
  );
}

export function PaymentFilterButtons({
  onQuery,
  onReset,
}: {
  onQuery: () => void;
  onReset: () => void;
}) {
  const p = usePurchaseText();
  return (
    <>
      <Button type="primary" onClick={onQuery}>
        {p('query')}
      </Button>
      <Button onClick={onReset}>{p('reset')}</Button>
    </>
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
  const p = usePurchaseText();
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
        {p('detail')}
      </Button>
      {canExecutePay && row.hasUnknownTransaction && (
        <Button
          type="link"
          size="small"
          danger={resolveDanger}
          onClick={() => onResolve(row.id)}
        >
          {p('reimbActionResolveUnknown')}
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
              {p('reimbActionPay')}
            </Button>
          </span>
        </Tooltip>
      )}
    </div>
  );
}
