import { Button, Modal, Radio } from 'antd';
import { useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import { cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  stageLabelKey,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';

export default function SelectSupplierPaymentModal({
  payments,
  onCancel,
  onConfirm,
}: {
  payments: Finance.PaymentOrder[];
  onCancel: () => void;
  onConfirm: (paymentId: Finance.Id) => void;
}) {
  const p = usePurchaseText();
  // 禁止静默默认选中，由用户明确单选其中一笔阶段付款单。
  const [selectedId, setSelectedId] = useState<Finance.Id>();
  const { allowNavigation, close } = useDirtyClose(
    Boolean(selectedId),
    false,
    onCancel,
  );

  return (
    <Modal
      open
      destroyOnHidden
      width={640}
      title={p('selectSupplierPaymentTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close}>{p('cancel')}</Button>
          <Button
            type="primary"
            disabled={!selectedId}
            onClick={() => {
              if (!selectedId) return;
              allowNavigation();
              onConfirm(selectedId);
            }}
          >
            {p('continueExecutePay')}
          </Button>
        </div>
      }
    >
      <div className="grid gap-3">
        <p className="m-0 text-xs text-[var(--ant-color-text-secondary)]">
          {p('selectSupplierPaymentHint')}
        </p>
        {payments.map((item) => {
          const checked = selectedId === item.id;
          return (
            <button
              key={String(item.id)}
              type="button"
              className={`grid cursor-pointer gap-2 rounded-lg border p-3 text-left transition ${
                checked
                  ? 'border-[var(--ant-color-primary)] bg-[var(--ant-color-primary-bg)]'
                  : 'border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] hover:border-[var(--ant-color-primary-border-hover)]'
              }`}
              onClick={() => setSelectedId(item.id)}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Radio checked={checked} />
                  <strong>{item.paymentNumber}</strong>
                  <span>· {p(stageLabelKey(item.paymentStage))}</span>
                </div>
                <PaymentExecutionStatusTag status={item.executionStatus} />
              </div>
              <div className="grid gap-2 pl-6 text-xs sm:grid-cols-3">
                <div>
                  {p('payColLocked')}：<strong>{cny(item.amount)}</strong>
                </div>
                <div>
                  {p('payColPaid')}：{cny(item.netPaidAmount)}
                </div>
                <div>
                  {p('payColRemaining')}：
                  <strong className="text-[var(--ant-color-primary-text)]">
                    {cny(item.remainingAmount)}
                  </strong>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
