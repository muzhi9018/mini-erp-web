import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { cny } from '@/pages/finance-manager/shared';
import { reconcilePurchaseCost } from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';

export default function CostReconcileModal({
  order,
  onCancel,
  onSaved,
}: {
  order: Purchase.PurchaseOrder;
  onCancel: () => void;
  onSaved: (updated: Purchase.PurchaseOrder) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const mutation = useMutation({
    mutationFn: () => {
      if (!reason.trim())
        throw new Error(
          t('purchase.reconcileCostReasonRequired', '请输入成本更正说明'),
        );
      return reconcilePurchaseCost({
        id: order.id,
        costReconcileReason: reason.trim(),
      });
    },
    onSuccess: (updated) => {
      message.success(
        t('purchase.reconcileCostSuccess', '订单采购成本已更正并刷新最新状态'),
      );
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        errorMessage(cause, t('purchase.actionFailed', '操作失败，请稍后重试')),
      );
    },
  });
  const { allowNavigation, close } = useDirtyClose(
    reason.trim() !== '',
    mutation.isPending,
    onCancel,
  );

  return (
    <Modal
      open
      destroyOnHidden
      width="min(560px, calc(100vw - 32px))"
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={t('purchase.reconcileCostTitle', '更正订单采购成本')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={t('purchase.confirm', '确认')}
      cancelText={t('purchase.cancel', '取消')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="warning"
          title={t(
            'purchase.costMismatchBanner',
            '已确认订单采购成本（{confirmed}）与当前批准总额（{approved}）不一致，请财务核对并更正成本。',
            {
              confirmed: cny(order.confirmedCostAmount),
              approved: cny(order.currentRevision?.totalAmount),
            },
          )}
        />
        <Field
          label={t('purchase.reconcileCostReason', '成本更正说明')}
          required
        >
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={1024}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
