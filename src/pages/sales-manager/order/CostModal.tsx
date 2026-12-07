import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, DatePicker, Input, Modal, Select } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { createOrderCost } from '@/services/finance/orderFinance';
import { useStyles } from '../shared/style';
import { errorMessage, Field } from '../shared/ui';
import { useOrderText } from './shared';

export default function CostModal({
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
  const { message } = App.useApp();
  const [costItemId, setCostItemId] = useState('');
  const [amount, setAmount] = useState('');
  const [occurredAt, setOccurredAt] = useState<Dayjs>(dayjs());
  const [remark, setRemark] = useState('');
  const [error, setError] = useState<string>();
  const mutation = useMutation({
    mutationFn: createOrderCost,
    onSuccess: () => {
      message.success(t('costSaved'));
      onSaved();
    },
    onError: (cause) => setError(errorMessage(cause, t('costFailed'))),
  });
  const submit = () => {
    if (!costItemId) {
      setError(t('costItemRequired'));
      return;
    }
    const value = Number(amount);
    if (!amount.trim() || !Number.isFinite(value) || value <= 0) {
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
      onCancel={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel}>{t('cancel')}</Button>
          <Button type="primary" loading={mutation.isPending} onClick={submit}>
            {t('saveCost')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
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
