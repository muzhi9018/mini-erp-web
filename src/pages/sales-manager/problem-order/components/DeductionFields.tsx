import { Alert, Input, Radio, Tag } from 'antd';
import type { ReactNode } from 'react';
import { Field } from '@/components/Field';
import { useI18n } from '@/hooks/useI18n';
import { currencySymbol } from '@/utils/money';

export type DeductionFieldsValue = {
  needDeduction: boolean;
  deductionAmountRaw: string;
  deductionReason: string;
  deductionBasis: string;
};

export function DeductionFields({
  lossCents,
  value,
  onChange,
  summary,
}: {
  lossCents: bigint | null;
  value: DeductionFieldsValue;
  onChange: (value: DeductionFieldsValue) => void;
  summary: ReactNode;
}) {
  const t = useI18n();
  return (
    <>
      <Field label={t('problem.fieldNeedDeduction', '是否例外扣销售提成')}>
        {() => (
          <Radio.Group
            value={value.needDeduction}
            disabled={lossCents === 0n}
            onChange={(event) =>
              onChange({
                ...value,
                needDeduction: Boolean(event.target.value),
              })
            }
          >
            <Radio value={false}>
              {t(
                'problem.needDeductionNo',
                '否（默认公司全额承担，不扣销售提成）',
              )}
            </Radio>
            <Radio value={true}>
              {t('problem.needDeductionYes', '是（登记例外扣销售提成决定）')}
            </Radio>
          </Radio.Group>
        )}
      </Field>
      {value.needDeduction && (
        <div className="grid gap-3">
          {summary}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t(
                'problem.fieldDeductionAmount',
                '本次拟扣人民币金额（CNY）',
              )}
              required
            >
              {(id) => (
                <Input
                  id={id}
                  prefix={currencySymbol('CNY')}
                  inputMode="decimal"
                  value={value.deductionAmountRaw}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      deductionAmountRaw: event.target.value,
                    })
                  }
                />
              )}
            </Field>
            <Field
              label={t('problem.fieldDeductionPendingStatus', '当前执行状态')}
            >
              {() => (
                <Tag color="orange">
                  {t('problem.deductionPending', '待处理')}
                </Tag>
              )}
            </Field>
            <Field
              label={t('problem.fieldDeductionReason', '扣成原因')}
              required
            >
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  placeholder={t(
                    'problem.fieldDeductionReasonPlaceholder',
                    '说明需要例外扣提成的明确原因',
                  )}
                  value={value.deductionReason}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      deductionReason: event.target.value,
                    })
                  }
                />
              )}
            </Field>
            <Field
              label={t('problem.fieldDeductionBasis', '扣成依据')}
              required
            >
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  placeholder={t(
                    'problem.fieldDeductionBasisPlaceholder',
                    '说明责任认定、沟通记录或制度依据',
                  )}
                  value={value.deductionBasis}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      deductionBasis: event.target.value,
                    })
                  }
                />
              )}
            </Field>
          </div>
          <Alert
            showIcon
            type="warning"
            title={t(
              'problem.deductionNotice',
              '系统不按损失比例自动计算扣成。本期仅登记待处理的责任决定，尚未执行工资扣回或责任款回收；不修改原订单提成、不自动冲减工资，且存在待处理扣成时无法关闭问题单。',
            )}
          />
        </div>
      )}
    </>
  );
}
