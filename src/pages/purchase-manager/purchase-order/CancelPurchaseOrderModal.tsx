import { useMutation } from '@tanstack/react-query';
import { Alert, App, Input, Modal } from 'antd';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny, isVersionConflict } from '@/pages/finance-manager/shared';
import { cancelPurchaseOrder } from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';
import { type CancelBlockerCode, computeCancelBlockers } from '../shared/model';
import { PurchaseBusinessTag, type PurchaseTextKey } from '../shared/ui';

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
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const blockers = computeCancelBlockers(order);
  const blocked = blockers.length > 0;

  const mutation = useMutation({
    mutationFn: () => {
      if (blocked)
        throw new Error(
          t(
            `purchase.${cancelBlockerTextKey(blockers[0])}`,
            (purchaseZh as Record<string, string>)[
              cancelBlockerTextKey(blockers[0])
            ],
          ),
        );
      if (!reason.trim())
        throw new Error(t('purchase.cancelReasonRequired', '请填写取消原因'));
      return cancelPurchaseOrder({
        id: order.id,
        version: order.version,
        cancelReason: reason.trim(),
      });
    },
    onSuccess: (updated) => {
      message.success(t('purchase.cancelSuccess', '采购单已取消'));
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
      title={t('purchase.cancelModalTitle', '取消采购单')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={t('purchase.cancelPurchase', '取消采购')}
      cancelText={t('purchase.cancel', '取消')}
      confirmLoading={mutation.isPending}
      okButtonProps={{ danger: true, disabled: blocked || mutation.isPending }}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="warning"
          title={t(
            'purchase.cancelModalBanner',
            '取消将终止未执行的审批、应付、报销与付款待办并保留单号与历史；不生成资金流水，不自动取消关联销售订单。',
          )}
        />

        {blocked && (
          <Alert
            showIcon
            type="error"
            title={t(
              'purchase.cancelBlockedTitle',
              '当前采购单存在以下阻断项，无法直接取消：',
            )}
            description={
              <ul className="m-0 pl-4">
                {blockers.map((code) => (
                  <li key={code}>
                    {t(
                      `purchase.${cancelBlockerTextKey(code)}`,
                      (purchaseZh as Record<string, string>)[
                        cancelBlockerTextKey(code)
                      ],
                    )}
                  </li>
                ))}
              </ul>
            }
          />
        )}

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
              {t('purchase.status', '状态')}
            </dt>
            <dd className="m-0">
              <PurchaseBusinessTag order={order} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colSupplier', '供应商')}
            </dt>
            <dd className="m-0">
              {order.currentRevision?.supplierName || '—'}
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
        </dl>

        <Field label={t('purchase.cancelReason', '取消原因')} required>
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
