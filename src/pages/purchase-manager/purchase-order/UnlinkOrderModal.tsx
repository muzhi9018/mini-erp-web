import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { cny, isVersionConflict } from '@/pages/finance-manager/shared';
import { unlinkPurchaseOrder } from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';
import { usePurchaseText } from '../shared/ui';

export default function UnlinkOrderModal({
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
  const [remark, setRemark] = useState('');
  const [error, setError] = useState<string>();

  const mutation = useMutation({
    mutationFn: () =>
      unlinkPurchaseOrder({
        id: order.id,
        version: order.version,
        remark: remark.trim() || null,
      }),
    onSuccess: (updated) => {
      message.success(p('unlinkSuccess'));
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
    remark.trim() !== '',
    mutation.isPending,
    onCancel,
  );

  return (
    <Modal
      open
      destroyOnHidden
      width="min(600px, calc(100vw - 32px))"
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={p('unlinkModalTitle')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={p('unlinkConfirmBtn')}
      cancelText={p('cancel')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="info" title={p('unlinkModalBanner')} />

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
              {p('colTotalAmount')}
            </dt>
            <dd className="m-0 font-semibold">
              {cny(order.currentRevision?.totalAmount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('unlinkBefore')}
            </dt>
            <dd className="m-0">
              {order.orderNumber}（{p('sourceOrderCancelledTag')}）
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('unlinkAfter')}
            </dt>
            <dd className="m-0 font-medium text-[var(--ant-color-primary-text)]">
              {p('unlinkAfterValue')}
            </dd>
          </div>
        </dl>

        <Field label={p('unlinkRemark')}>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={512}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
            />
          )}
        </Field>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
