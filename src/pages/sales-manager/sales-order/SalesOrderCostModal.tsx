import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, DatePicker, Input, Modal, Select } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { createOrderCost } from '@/services/finance/salesOrderFinance';
import { useStyles } from '../shared/style';
import { errorMessage, Field } from '../shared/ui';
import { useOrderText } from './shared';

export default function SalesOrderCostModal({
  order,
  items,
  onCancel,
  onSaved,
}: {
  order: Sales.Order;
  items: Finance.CostItem[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [costItemId, setCostItemId] = useState('');
  const [amount, setAmount] = useState('');
  const [occurredAt, setOccurredAt] = useState<Dayjs>(dayjs());
  const [remark, setRemark] = useState('');
  const [error, setError] = useState<string>();
  const mutation = useMutation({
    mutationFn: createOrderCost,
    onSuccess: () => {
      message.success(t('costSaved'));
      allowNavigation();
      onSaved();
    },
    onError: (cause) => setError(errorMessage(cause, t('costFailed'))),
  });
  const dirty = Boolean(costItemId || amount || remark);
  const allowNavigation = useUnsavedChanges(
    dirty || mutation.isPending,
    undefined,
    mutation.isPending,
  );
  const close = () => {
    if (mutation.isPending) return;
    const leave = () => {
      allowNavigation();
      onCancel();
    };
    if (dirty)
      modal.confirm({
        title: t('discardDraft'),
        content: t('discardDraftHint'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: leave,
      });
    else leave();
  };
  const submit = () => {
    if (mutation.isPending) return;
    if (!costItemId) {
      setError(t('costItemRequired'));
      return;
    }
    const value = Number(amount);
    if (
      !/^\d+(\.\d{1,2})?$/.test(amount.trim()) ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      setError(t('amountInvalid'));
      return;
    }
    mutation.mutate({
      orderId: order.id,
      costItemId,
      amount: value,
      occurredAt: occurredAt.toISOString(),
      remark: remark.trim() || null,
    });
  };
  return (
    <Modal
      open
      width={520}
      title={t('addCost')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close}>{t('cancel')}</Button>
          <Button type="primary" loading={mutation.isPending} onClick={submit}>
            {t('saveCost')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="info" title={t('costFormHint')} />
        {!items.length && (
          <Alert showIcon type="warning" title={t('noCostItems')} />
        )}
        <div className={styles.fields}>
          <Field label={t('costItem')}>
            {(id) => (
              <Select
                id={id}
                value={costItemId || undefined}
                placeholder={t('selectCostItem')}
                options={items.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
                onChange={setCostItemId}
              />
            )}
          </Field>
          <Field label={t('costAmountCny')}>
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                prefix="¥"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            )}
          </Field>
          <Field label={t('occurredAt')}>
            {(id) => (
              <DatePicker
                id={id}
                showTime
                className="w-full"
                value={occurredAt}
                onChange={(value) => value && setOccurredAt(value)}
              />
            )}
          </Field>
          <div className="col-span-2">
            <Field label={t('costRemark')}>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                />
              )}
            </Field>
          </div>
        </div>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
