import { Modal, Radio } from 'antd';
import { useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  stageLabelKey,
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
  const t = useI18n();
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
      title={t('purchase.selectSupplierPaymentTitle', '选择供应商付款单')}
      onCancel={close}
      onOk={() => {
        if (!selectedId) return;
        allowNavigation();
        onConfirm(selectedId);
      }}
      okText={t('purchase.continueExecutePay', '继续执行支付')}
      cancelText={t('purchase.cancel', '取消')}
      okButtonProps={{ disabled: !selectedId }}
    >
      <div className="grid gap-3">
        <p className="m-0 text-xs text-[var(--ant-color-text-secondary)]">
          {t(
            'purchase.selectSupplierPaymentHint',
            '供应商应付 {payable}（采购 {purchase}）存在 {count} 笔可执行的供应商付款单。请明确选择其中一笔进入支付；不会合并多阶段，也不包含员工垫付报销。',
            {
              payable: payments[0]?.payableNumber ?? '—',
              purchase:
                payments[0]?.purchaseNumber ?? payments[0]?.sourceNumber ?? '—',
              count: payments.length,
            },
          )}
        </p>
        <strong className="text-xs">
          {t('purchase.selectSupplierPaymentLegend', '可执行的供应商付款阶段')}
        </strong>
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
                      <span>
                        ·{' '}
                        {t(
                          `purchase.${stageLabelKey(item.paymentStage)}`,
                          (purchaseZh as Record<string, string>)[
                            stageLabelKey(item.paymentStage)
                          ],
                        )}
                      </span>
                    </span>
                    <PaymentExecutionStatusTag status={item.executionStatus} />
                  </span>
                  <span className="grid gap-2 pl-6 text-xs sm:grid-cols-3">
                    <span>
                      {t('purchase.payColLocked', '锁定金额（CNY）')}{' '}
                      <strong>{cny(item.amount)}</strong>
                    </span>
                    <span>
                      {t('purchase.payColPaid', '已执行（CNY）')}{' '}
                      {cny(item.netPaidAmount)}
                    </span>
                    <span>
                      {t('purchase.payColRemaining', '未执行（CNY）')}{' '}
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
