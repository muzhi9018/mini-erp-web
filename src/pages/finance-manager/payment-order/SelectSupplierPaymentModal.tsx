import { Modal, Radio } from 'antd';
import { useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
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
  useRestoreFocus(
    () =>
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main [role="tabpanel"][aria-hidden="false"] button.ant-btn:not(:disabled)',
      ) ??
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main button.ant-btn:not(:disabled)',
      ),
  );

  return (
    <Modal
      open
      destroyOnHidden
      focusTriggerAfterClose={false}
      width="min(880px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(620px, calc(100dvh - 200px))',
          overflowY: 'auto',
        },
      }}
      title={p('selectSupplierPaymentTitle')}
      onCancel={close}
      onOk={() => {
        if (!selectedId) return;
        allowNavigation();
        onConfirm(selectedId);
      }}
      okText={p('continueExecutePay')}
      cancelText={p('cancel')}
      okButtonProps={{ disabled: !selectedId }}
    >
      <div className="grid gap-3">
        <p className="m-0 text-xs text-[var(--ant-color-text-secondary)]">
          {p('selectSupplierPaymentHint', {
            payable: payments[0]?.payableNumber ?? '—',
            purchase:
              payments[0]?.purchaseNumber ?? payments[0]?.sourceNumber ?? '—',
            count: payments.length,
          })}
        </p>
        <strong className="text-xs">{p('selectSupplierPaymentLegend')}</strong>
        <Radio.Group
          className="grid w-full gap-3"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
        >
          {payments.map((item) => {
            const active = selectedId === item.id;
            return (
              <Radio
                key={String(item.id)}
                value={item.id}
                className={`flex w-full items-start gap-2 rounded-lg border p-3 transition ${
                  active
                    ? 'border-[var(--ant-color-primary)] bg-[var(--ant-color-primary-bg)]'
                    : 'border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] hover:border-[var(--ant-color-primary-border-hover)]'
                }`}
                styles={{
                  root: { marginInlineEnd: 0 },
                  label: { flex: 1, minWidth: 0 },
                }}
              >
                <span className="grid w-full gap-2">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <strong>{item.paymentNumber}</strong>
                      <span>· {p(stageLabelKey(item.paymentStage))}</span>
                    </span>
                    <PaymentExecutionStatusTag status={item.executionStatus} />
                  </span>
                  <span className="grid gap-2 pl-6 text-xs sm:grid-cols-3">
                    <span>
                      {p('payColLocked')} <strong>{cny(item.amount)}</strong>
                    </span>
                    <span>
                      {p('payColPaid')} {cny(item.netPaidAmount)}
                    </span>
                    <span>
                      {p('payColRemaining')}{' '}
                      <strong className="text-[var(--ant-color-primary-text)]">
                        {cny(item.remainingAmount)}
                      </strong>
                    </span>
                  </span>
                </span>
              </Radio>
            );
          })}
        </Radio.Group>
      </div>
    </Modal>
  );
}
