import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { cny, isVersionConflict } from '@/pages/finance-manager/shared';
import { cancelPurchaseOrder } from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';
import { type CancelBlockerCode, computeCancelBlockers } from '../shared/model';
import {
  PurchaseBusinessTag,
  type PurchaseTextKey,
  usePurchaseText,
} from '../shared/ui';

export function cancelBlockerTextKey(code: CancelBlockerCode): PurchaseTextKey {
  switch (code) {
    case 'HAS_ADVANCE':
      return 'blockerHasAdvance';
    case 'HAS_PAID':
      return 'blockerHasPaid';
    case 'HAS_RECEIPT':
      return 'blockerHasReceipt';
    case 'HAS_COST':
      return 'blockerHasCost';
    case 'HAS_UNKNOWN':
      return 'blockerHasUnknown';
    case 'ORDER_COMPLETED':
      return 'blockerOrderCompleted';
  }
}

export default function CancelPurchaseOrderModal({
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

  const blockers = computeCancelBlockers(order);
  const blocked = blockers.length > 0;

  const mutation = useMutation({
    mutationFn: () => {
      if (blocked) throw new Error(p(cancelBlockerTextKey(blockers[0])));
      if (!reason.trim()) throw new Error(p('cancelReasonRequired'));
      return cancelPurchaseOrder({
        id: order.id,
        version: order.version,
        cancelReason: reason.trim(),
      });
    },
    onSuccess: (updated) => {
      message.success(p('cancelSuccess'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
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
      width="min(620px, calc(100vw - 32px))"
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={p('cancelModalTitle')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={p('cancelPurchase')}
      cancelText={p('cancel')}
      confirmLoading={mutation.isPending}
      okButtonProps={{ danger: true, disabled: blocked || mutation.isPending }}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="warning" title={p('cancelModalBanner')} />

        {blocked && (
          <Alert
            showIcon
            type="error"
            title={p('cancelBlockedTitle')}
            description={
              <ul className="m-0 pl-4">
                {blockers.map((code) => (
                  <li key={code}>{p(cancelBlockerTextKey(code))}</li>
                ))}
              </ul>
            }
          />
        )}

        <dl className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('filterPurchaseNumber')}
            </dt>
            <dd className="m-0 font-semibold">
              {order.purchaseNumber || p('unnumberedDraft')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('status')}
            </dt>
            <dd className="m-0">
              <PurchaseBusinessTag order={order} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('colSupplier')}
            </dt>
            <dd className="m-0">
              {order.currentRevision?.supplierName || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('colTotalAmount')}
            </dt>
            <dd className="m-0 font-semibold">
              {cny(order.currentRevision?.totalAmount)}
            </dd>
          </div>
        </dl>

        <Field label={p('cancelReason')} required>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={512}
              disabled={blocked}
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
