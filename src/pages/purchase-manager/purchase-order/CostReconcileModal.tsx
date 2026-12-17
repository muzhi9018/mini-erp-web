import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Input, Modal } from 'antd';
import { useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import { cny } from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { errorMessage, Field } from '@/pages/sales-manager/shared/ui';
import { reconcilePurchaseCost } from '@/services/purchase/purchaseOrder';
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
      width={560}
      title={p('reconcileCostTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={mutation.isPending}>
            {p('cancel')}
          </Button>
          <Button
            type="primary"
            loading={mutation.isPending}
            onClick={() => {
              setError(undefined);
              mutation.mutate();
            }}
          >
            {p('confirm')}
          </Button>
        </div>
      }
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
