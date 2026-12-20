import { Alert, Input, Radio, Tag } from 'antd';
import type { ReactNode } from 'react';
import { Field } from '@/components/Field';
import { useProblemText } from '../shared';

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
  const t = useProblemText();
  return (
    <>
      <Field label={t('fieldNeedDeduction')}>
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
            <Radio value={false}>{t('needDeductionNo')}</Radio>
            <Radio value={true}>{t('needDeductionYes')}</Radio>
          </Radio.Group>
        )}
      </Field>
      {value.needDeduction && (
        <div className="grid gap-3">
          {summary}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('fieldDeductionAmount')} required>
              {(id) => (
                <Input
                  id={id}
                  prefix="¥"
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
            <Field label={t('fieldDeductionPendingStatus')}>
              {() => <Tag color="orange">{t('deductionPending')}</Tag>}
            </Field>
            <Field label={t('fieldDeductionReason')} required>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  placeholder={t('fieldDeductionReasonPlaceholder')}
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
            <Field label={t('fieldDeductionBasis')} required>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={2}
                  maxLength={1024}
                  placeholder={t('fieldDeductionBasisPlaceholder')}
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
          <Alert showIcon type="warning" title={t('deductionNotice')} />
        </div>
      )}
    </>
  );
}
