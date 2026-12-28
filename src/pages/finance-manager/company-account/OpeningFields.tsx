import { DatePicker, Form, Input } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import { currencySymbol } from '@/utils/money';
import { amountErrorKey, parseAmountResult } from '../shared';

export function OpeningFormItems({
  remarkName = 'remark',
}: {
  remarkName?: string;
}) {
  const t = useI18n();
  return (
    <>
      <Form.Item
        label={t('finance.openingBalance', '期初余额（CNY）')}
        name="openingBalance"
        rules={[
          {
            required: true,
            message: t('finance.required', '此项为必填项'),
          },
          {
            validator: (_, value?: string) => {
              const parsed = parseAmountResult(value ?? '', {
                allowZero: true,
              });
              return parsed.value === undefined
                ? Promise.reject(
                    new Error(
                      t(
                        `finance.${amountErrorKey(parsed.reason, 'amountNonNegative')}`,
                        (financeZh as Record<string, string>)[
                          amountErrorKey(parsed.reason, 'amountNonNegative')
                        ],
                      ),
                    ),
                  )
                : Promise.resolve();
            },
          },
        ]}
      >
        <Input inputMode="decimal" prefix={currencySymbol('CNY')} />
      </Form.Item>
      <Form.Item
        label={t('finance.cutoffAt', '启账截止时点')}
        name="cutoffAt"
        rules={[
          {
            required: true,
            message: t('finance.required', '此项为必填项'),
          },
          {
            validator: (_, value?: Dayjs) =>
              value?.isAfter(dayjs())
                ? Promise.reject(
                    new Error(
                      t(
                        'finance.cutoffFuture',
                        '启账截止时点不能晚于当前时间。',
                      ),
                    ),
                  )
                : Promise.resolve(),
          },
        ]}
      >
        <DatePicker showTime className="w-full" />
      </Form.Item>
      <Form.Item
        className="col-span-2"
        label={t('finance.openingRemark', '启账说明')}
        name={remarkName}
        rules={[
          {
            max: 1024,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input.TextArea rows={2} maxLength={1024} />
      </Form.Item>
    </>
  );
}
