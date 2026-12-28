import { Input } from 'antd';
import { Field } from '@/components/Field';
import { useI18n } from '@/hooks/useI18n';
import { currencySymbol } from '@/utils/money';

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
  const t = useI18n();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field
        label={t('problem.fieldLossAmount', '人民币确认损失（CNY）')}
        required={required}
      >
        {(id) => (
          <Input
            id={id}
            prefix={currencySymbol('CNY')}
            inputMode="decimal"
            placeholder={t(
              'problem.fieldLossAmountPlaceholder',
              '允许显式填 0；财务确认时必填',
            )}
            value={lossAmountRaw}
            onChange={(event) => {
              const value = event.target.value;
              onLossAmountChange(value);
              if (isZeroLossAmountInput(value)) onZeroLoss();
            }}
          />
        )}
      </Field>
      <Field label={t('problem.fieldLossRemark', '损失组成及核对说明')}>
        {(id) => (
          <Input
            id={id}
            maxLength={1024}
            placeholder={t(
              'problem.fieldLossRemarkPlaceholder',
              '说明各项损失的核对口径与构成',
            )}
            value={lossRemark}
            onChange={(event) => onLossRemarkChange(event.target.value)}
          />
        )}
      </Field>
    </div>
  );
}
