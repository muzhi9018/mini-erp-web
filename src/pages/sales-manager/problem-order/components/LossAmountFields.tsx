import { Input } from 'antd';
import { Field } from '@/components/Field';
import { useProblemText } from '../shared';

function isZeroLossAmountInput(value: string) {
  const trimmed = value.trim();
  return trimmed === '0' || trimmed === '0.00';
}

export function LossAmountFields({
  lossAmountRaw,
  onLossAmountChange,
  lossRemark,
  onLossRemarkChange,
  onZeroLoss,
  required,
}: {
  lossAmountRaw: string;
  onLossAmountChange: (value: string) => void;
  lossRemark: string;
  onLossRemarkChange: (value: string) => void;
  onZeroLoss: () => void;
  required?: boolean;
}) {
  const t = useProblemText();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t('fieldLossAmount')} required={required}>
        {(id) => (
          <Input
            id={id}
            prefix="¥"
            inputMode="decimal"
            placeholder={t('fieldLossAmountPlaceholder')}
            value={lossAmountRaw}
            onChange={(event) => {
              const value = event.target.value;
              onLossAmountChange(value);
              if (isZeroLossAmountInput(value)) onZeroLoss();
            }}
          />
        )}
      </Field>
      <Field label={t('fieldLossRemark')}>
        {(id) => (
          <Input
            id={id}
            maxLength={1024}
            placeholder={t('fieldLossRemarkPlaceholder')}
            value={lossRemark}
            onChange={(event) => onLossRemarkChange(event.target.value)}
          />
        )}
      </Field>
    </div>
  );
}
