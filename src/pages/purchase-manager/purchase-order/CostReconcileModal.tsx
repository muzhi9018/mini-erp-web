import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { cny } from '@/pages/finance-manager/shared';
import { reconcilePurchaseCost } from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';
import { usePurchaseText } from '../shared/ui';

export default function CostReconcileModal({
  order,
  onCancel,
  onSaved,
}: {
  order: Purchase.PurchaseOrder;
  onCancel: () => void;
  onSaved: (updated: Purchase.PurchaseOrder) => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const mutation = useMutation({
    mutationFn: () => {
      if (!reason.trim()) throw new Error(p('reconcileCostReasonRequired'));
      return reconcilePurchaseCost({
        id: order.id,
        costReconcileReason: reason.trim(),
      });
    },
    onSuccess: (updated) => {
      message.success(p('reconcileCostSuccess'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(errorMessage(cause, p('actionFailed')));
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
      title={p('reconcileCostTitle')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={p('confirm')}
      cancelText={p('cancel')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="warning"
          title={p('costMismatchBanner', {
            confirmed: cny(order.confirmedCostAmount),
            approved: cny(order.currentRevision?.totalAmount),
          })}
        />
        <Field label={p('reconcileCostReason')} required>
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
