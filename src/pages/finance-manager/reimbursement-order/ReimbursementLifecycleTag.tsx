import { Tag } from 'antd';
import { useI18n } from '@/hooks/useI18n';

/** 报销单在列表和详情对外展示的合并生命周期标签。 */
export function ReimbursementLifecycleTag({
  status,
  executionStatus,
}: {
  status: Finance.ReimbursementStatus;
  executionStatus?: Finance.PaymentExecutionStatus | null;
}) {
  const t = useI18n();
  if (status === 'PENDING') {
    return <Tag color="orange">{t('purchase.reimbPending', '待报销核对')}</Tag>;
  }
  if (status === 'REJECTED') {
    return <Tag color="red">{t('purchase.reimbRejected', '已驳回')}</Tag>;
  }
  if (status === 'VOIDED') {
    return <Tag color="red">{t('purchase.reimbVoided', '已作废')}</Tag>;
  }
  if (!executionStatus) {
    return <Tag color="green">{t('purchase.reimbApproved', '已核对通过')}</Tag>;
  }
  if (executionStatus === 'PAID') {
    return <Tag color="green">{t('purchase.reimbStatusPaid', '已付清')}</Tag>;
  }
  if (executionStatus === 'PARTIAL') {
    return (
      <Tag color="orange">{t('purchase.reimbStatusPartial', '部分已付')}</Tag>
    );
  }
  if (executionStatus === 'UNKNOWN') {
    return <Tag color="orange">{t('purchase.payUnknown', '结果待核对')}</Tag>;
  }
  if (executionStatus === 'PAUSED') {
    return <Tag color="orange">{t('purchase.payPaused', '采购变更暂停')}</Tag>;
  }
  if (executionStatus === 'VOIDED') {
    return <Tag color="red">{t('purchase.payVoided', '已作废')}</Tag>;
  }
  return <Tag color="orange">{t('purchase.payPending', '待执行')}</Tag>;
}
