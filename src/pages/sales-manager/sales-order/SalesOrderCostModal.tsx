import {
  ModalForm,
  ProFormDateTimePicker,
  ProFormSelect,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { useMutation } from '@tanstack/react-query';
import { Alert, App, Form } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { createOrderCost } from '@/services/finance/salesOrderFinance';
import { useStyles } from '../shared/style';
import { errorMessage } from '../shared/ui';
import { useOrderText } from './shared';

type CostFormValues = {
  costItemId?: string;
  amount?: string;
  occurredAt: Dayjs;
  remark?: string;
};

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
  const { message } = App.useApp();
  const [form] = Form.useForm<CostFormValues>();
  const initialValues = useMemo(() => ({ occurredAt: dayjs() }), []);
  const [error, setError] = useState<string>();
  const dirty =
    Form.useWatch(
      (values) => Boolean(values.costItemId || values.amount || values.remark),
      form,
    ) ?? false;
  const mutation = useMutation({
    mutationFn: createOrderCost,
    onError: (cause) => setError(errorMessage(cause, t('costFailed'))),
  });
  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
    {
      discardTitle: t('discardDraft'),
      discardDescription: t('discardDraftHint'),
      confirm: t('confirm'),
      cancel: t('cancel'),
    },
  );
  const submit = async (values: CostFormValues) => {
    if (mutation.isPending) return false;
    try {
      await mutation.mutateAsync({
        orderId: order.id,
        costItemId: values.costItemId ?? '',
        amount: Number(values.amount?.trim()),
        occurredAt: values.occurredAt.toISOString(),
        remark: values.remark?.trim() || null,
      });
      message.success(t('costSaved'));
      allowNavigation();
      onSaved();
    } catch {
      /* Keep the form open; onError retains the business error. */
    }
    return false;
  };
  const amountInvalid = t('amountInvalid');
  return (
    <ModalForm<CostFormValues>
      form={form}
      open
      width={520}
      title={t('addCost')}
      initialValues={initialValues}
      dateFormatter={false}
      disabled={mutation.isPending}
      autoFocusFirstInput={false}
      onFinish={submit}
      modalProps={{
        onCancel: close,
        okText: t('saveCost'),
        cancelText: t('cancel'),
      }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="info" title={t('costFormHint')} />
        {!items.length && (
          <Alert showIcon type="warning" title={t('noCostItems')} />
        )}
        <div className={styles.fields}>
          <ProFormSelect
            name="costItemId"
            label={t('costItem')}
            placeholder={t('selectCostItem')}
            options={items.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            rules={[{ required: true, message: t('costItemRequired') }]}
          />
          <ProFormText
            name="amount"
            label={t('costAmountCny')}
            fieldProps={{ inputMode: 'decimal', prefix: '¥' }}
            rules={[
              {
                validator: (_, value) => {
                  const text = typeof value === 'string' ? value.trim() : '';
                  const amount = Number(text);
                  return /^\d+(\.\d{1,2})?$/.test(text) &&
                    Number.isFinite(amount) &&
                    amount > 0
                    ? Promise.resolve()
                    : Promise.reject(new Error(amountInvalid));
                },
              },
            ]}
          />
          <ProFormDateTimePicker
            name="occurredAt"
            label={t('occurredAt')}
            fieldProps={{ allowClear: false, className: 'w-full' }}
            rules={[{ required: true, message: t('occurredAt') }]}
          />
          <div className="col-span-2">
            <ProFormTextArea
              name="remark"
              label={t('costRemark')}
              fieldProps={{ rows: 2, maxLength: 1024 }}
            />
          </div>
        </div>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </ModalForm>
  );
}
