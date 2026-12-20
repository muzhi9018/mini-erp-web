import { Alert, Input, Radio } from 'antd';
import { Field } from '@/components/Field';
import { useProblemText } from '../shared';

export function CompensationFields({
  lossCents,
  compSourcesVerified,
  effectiveMaxCompensableCents,
  needCompensation,
  onNeedCompensationChange,
  compensationAmountRaw,
  onCompensationAmountChange,
  compensationRemark,
  onCompensationRemarkChange,
}: {
  lossCents: bigint | null;
  compSourcesVerified: boolean;
  effectiveMaxCompensableCents: bigint;
  needCompensation: boolean;
  onNeedCompensationChange: (value: boolean) => void;
  compensationAmountRaw: string;
  onCompensationAmountChange: (value: string) => void;
  compensationRemark: string;
  onCompensationRemarkChange: (value: string) => void;
}) {
  const t = useProblemText();
  return (
    <>
      {lossCents != null &&
        lossCents > 0n &&
        compSourcesVerified &&
        effectiveMaxCompensableCents === 0n && (
          <Alert
            showIcon
            type="warning"
            title={t('compZeroCompensableNotice')}
          />
        )}
      <Field label={t('fieldNeedCompensation')}>
        {() => (
          <Radio.Group
            value={needCompensation}
            disabled={lossCents === 0n}
            onChange={(event) =>
              onNeedCompensationChange(Boolean(event.target.value))
            }
          >
            <Radio value={false}>{t('needCompensationNo')}</Radio>
            <Radio
              value={true}
              disabled={
                lossCents === 0n ||
                (compSourcesVerified &&
                  lossCents != null &&
                  lossCents > 0n &&
                  effectiveMaxCompensableCents === 0n)
              }
            >
              {t('needCompensationYes')}
            </Radio>
          </Radio.Group>
        )}
      </Field>
      {needCompensation && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('fieldCompensationAmount')} required>
            {(id) => (
              <Input
                id={id}
                prefix="¥"
                inputMode="decimal"
                value={compensationAmountRaw}
                onChange={(event) =>
                  onCompensationAmountChange(event.target.value)
                }
              />
            )}
          </Field>
          <Field label={t('fieldCompensationRemark')}>
            {(id) => (
              <Input
                id={id}
                maxLength={1024}
                placeholder={t('fieldCompensationRemarkPlaceholder')}
                value={compensationRemark}
                onChange={(event) =>
                  onCompensationRemarkChange(event.target.value)
                }
              />
            )}
          </Field>
        </div>
      )}
    </>
  );
}
