import { DatePicker, Form, Input } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { amountErrorKey, parseAmountResult, useFinanceText } from '../shared';

export function OpeningFormItems({
  remarkName = 'remark',
}: {
  remarkName?: string;
}) {
  const f = useFinanceText();
  return (
    <>
      <Form.Item
        label={f('openingBalance')}
        name="openingBalance"
        rules={[
          { required: true, message: f('required') },
          {
            validator: (_, value?: string) => {
              const parsed = parseAmountResult(value ?? '', {
                allowZero: true,
              });
              return parsed.value === undefined
                ? Promise.reject(
                    new Error(
                      f(amountErrorKey(parsed.reason, 'amountNonNegative')),
                    ),
                  )
                : Promise.resolve();
            },
          },
        ]}
      >
        <Input inputMode="decimal" prefix="¥" />
      </Form.Item>
      <Form.Item
        label={f('cutoffAt')}
        name="cutoffAt"
        rules={[
          { required: true, message: f('required') },
          {
            validator: (_, value?: Dayjs) =>
              value?.isAfter(dayjs())
                ? Promise.reject(new Error(f('cutoffFuture')))
                : Promise.resolve(),
          },
        ]}
      >
        <DatePicker showTime className="w-full" />
      </Form.Item>
      <Form.Item
        className="col-span-2"
        label={f('openingRemark')}
        name={remarkName}
        rules={[{ max: 1024, message: f('tooLong') }]}
      >
        <Input.TextArea rows={2} maxLength={1024} />
      </Form.Item>
    </>
  );
}
