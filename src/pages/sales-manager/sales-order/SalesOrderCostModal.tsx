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
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { createOrderCost } from '@/services/finance/salesOrderFinance';
import { currencySymbol } from '@/utils/money';
import { useStyles } from '../shared/style';
import { errorMessage } from '../shared/ui';
import { orderModalStyles, useOrderStyles } from './style';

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
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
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
    onError: (cause) =>
      setError(
        errorMessage(cause, t('order.costFailed', '保存成本失败，请重试。')),
      ),
  });
  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
    {
      discardTitle: t('order.discardDraft', '放弃未保存的修改？'),
      discardDescription: t(
        'order.discardDraftHint',
        '关闭后将丢失当前输入，提交结果不明时请先核对结果。',
      ),
      confirm: t('order.confirm', '确认'),
      cancel: t('order.cancel', '取消'),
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
      message.success(t('order.costSaved', '成本已保存，未生成公司付款。'));
      allowNavigation();
      onSaved();
    } catch {
      /* Keep the form open; onError retains the business error. */
    }
    return false;
  };
  const amountInvalid = t(
    'order.amountInvalid',
    '金额须大于 0，最多两位小数。',
  );
  return (
    <ModalForm<CostFormValues>
      form={form}
      open
      width="min(680px, calc(100vw - 32px))"
      title={
        order.orderNumber
          ? t('order.addCostWithOrder', '录入订单成本 · {number}', {
              number: order.orderNumber,
            })
          : t('order.addCost', '录入成本')
      }
      initialValues={initialValues}
      dateFormatter={false}
      disabled={mutation.isPending}
      autoFocusFirstInput={false}
      onFinish={submit}
      modalProps={{
        className: orderStyles.orderModal,
        styles: orderModalStyles,
        closeIcon: <span>{t('order.close', '关闭')}</span>,
        onCancel: close,
        okText: t('order.saveCost', '保存成本'),
        cancelText: t('order.cancel', '取消'),
      }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={t(
            'order.costFormHint',
            '金额固定 CNY；采购成本由采购来源归集，不可手工重复录入。',
          )}
        />
        {!items.length && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.noCostItems',
              '暂无启用人工成本项，请由财务在「成本项配置」中维护。',
            )}
          />
        )}
        <div className={styles.fields}>
          <ProFormSelect
            name="costItemId"
            label={t('order.costItem', '成本项')}
            placeholder={t('order.selectCostItem', '请选择成本项')}
            options={items.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            rules={[
              {
                required: true,
                message: t(
                  'order.costItemRequired',
                  '请选择启用的人工成本项。',
                ),
              },
            ]}
          />
          <ProFormText
            name="amount"
            label={t('order.costAmountCny', '金额（CNY）')}
            fieldProps={{ inputMode: 'decimal', prefix: currencySymbol('CNY') }}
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
            label={t('order.occurredAt', '发生时间')}
            fieldProps={{ allowClear: false, className: 'w-full' }}
            rules={[
              {
                required: true,
                message: t('order.occurredAt', '发生时间'),
              },
            ]}
          />
          <div className="col-span-2">
            <ProFormTextArea
              name="remark"
              label={t('order.costRemark', '成本备注')}
              fieldProps={{ rows: 2, maxLength: 1024 }}
            />
          </div>
        </div>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </ModalForm>
  );
}
