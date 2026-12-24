import { Tag } from 'antd';
import { usePurchaseText } from '@/pages/purchase-manager/shared/ui';

/** 报销单在列表和详情对外展示的合并生命周期标签。 */
export function ReimbursementLifecycleTag({
  status,
  executionStatus,
}: {
  status: Finance.ReimbursementStatus;
  executionStatus?: Finance.PaymentExecutionStatus | null;
}) {
  const p = usePurchaseText();
  if (status === 'PENDING') {
    return <Tag color="orange">{p('reimbPending')}</Tag>;
  }
  if (status === 'REJECTED') {
    return <Tag color="red">{p('reimbRejected')}</Tag>;
  }
  if (status === 'VOIDED') {
    return <Tag color="red">{p('reimbVoided')}</Tag>;
  }
  if (!executionStatus) {
    return <Tag color="green">{p('reimbApproved')}</Tag>;
  }
  if (executionStatus === 'PAID') {
    return <Tag color="green">{p('reimbStatusPaid')}</Tag>;
  }
  if (executionStatus === 'PARTIAL') {
    return <Tag color="orange">{p('reimbStatusPartial')}</Tag>;
  }
  if (executionStatus === 'UNKNOWN') {
    return <Tag color="orange">{p('payUnknown')}</Tag>;
  }
  if (executionStatus === 'PAUSED') {
    return <Tag color="orange">{p('payPaused')}</Tag>;
  }
  if (executionStatus === 'VOIDED') {
    return <Tag color="red">{p('payVoided')}</Tag>;
  }
  return <Tag color="orange">{p('payPending')}</Tag>;
}
