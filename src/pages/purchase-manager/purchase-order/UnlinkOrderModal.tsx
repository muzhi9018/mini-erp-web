import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { cny, isVersionConflict } from '@/pages/finance-manager/shared';
import { unlinkPurchaseOrder } from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';

export default function UnlinkOrderModal({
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
      message.success(t('purchase.unlinkSuccess', '已解除与已取消订单的关联'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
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
      title={t('purchase.unlinkModalTitle', '解除已取消订单关联')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={t('purchase.unlinkConfirmBtn', '确认解除订单关联')}
      cancelText={t('purchase.cancel', '取消')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={t(
            'purchase.unlinkModalBanner',
            '解除后本采购变为无关联订单的独立采购，不清空商品明细、不改金额与拆分、不重审、不改付款/验收/票据，后续不再向原取消订单计入成本或提成。',
          )}
        />

        <dl className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.filterPurchaseNumber', '采购单号')}
            </dt>
            <dd className="m-0 font-semibold">
              {order.purchaseNumber ||
                t('purchase.unnumberedDraft', '未编号草稿')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colTotalAmount', '采购总额（CNY）')}
            </dt>
            <dd className="m-0 font-semibold">
              {cny(order.currentRevision?.totalAmount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.unlinkBefore', '解除前关联')}
            </dt>
            <dd className="m-0">
              {order.orderNumber}（
              {t('purchase.sourceOrderCancelledTag', '原订单已取消')}）
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.unlinkAfter', '解除后关联')}
            </dt>
            <dd className="m-0 font-medium text-[var(--ant-color-primary-text)]">
              {t('purchase.unlinkAfterValue', '无关联订单（独立采购）')}
            </dd>
          </div>
        </dl>

        <Field label={t('purchase.unlinkRemark', '解除关联说明（选填）')}>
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
