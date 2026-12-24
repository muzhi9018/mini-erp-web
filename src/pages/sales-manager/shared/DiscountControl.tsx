import { Input, Select } from 'antd';
import { useFieldStyles } from '@/components/Field/index.style';
import type { DiscountInput } from './model';
import { useStyles } from './style';
import { currencySymbol, useText } from './ui';

export function FoldInput({
  value,
  label,
  id,
  error,
  onChange,
}: {
  value: string;
  label: string;
  id?: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const t = useText();
  return (
    <Input
      id={id}
      aria-label={label}
      inputMode="decimal"
      maxLength={8}
      status={error ? 'error' : undefined}
      value={value}
      suffix={t('foldUnit')}
      placeholder={t('foldExample')}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function DiscountControl({
  value,
  currency,
  line,
  error,
  onChange,
}: {
  value: DiscountInput;
  currency?: Sales.Currency;
  line?: number;
  error?: string;
  onChange: (value: DiscountInput) => void;
}) {
  const { styles } = useStyles();
  const { styles: fieldStyles } = useFieldStyles();
  const t = useText();
  const label = line ? t('lineDiscountValue', { line }) : t('orderDiscount');
  return (
    <div>
      <div className={styles.discount}>
        <Select
          aria-label={
            line ? t('lineDiscountMode', { line }) : t('orderDiscountMode')
          }
          value={value.mode}
          options={(['none', 'fold', 'fixed'] as const).map((mode) => ({
            value: mode,
            label: t(mode),
          }))}
          onChange={(mode) => onChange({ mode, value: '' })}
        />
        {value.mode === 'fold' && (
          <FoldInput
            label={label}
            value={value.value}
            error={error}
            onChange={(next) => onChange({ ...value, value: next })}
          />
        )}
        {value.mode === 'fixed' && (
          <Input
            aria-label={label}
            inputMode="decimal"
            maxLength={17}
            prefix={currencySymbol(currency)}
            value={value.value}
            status={error ? 'error' : undefined}
            onChange={(event) =>
              onChange({ ...value, value: event.target.value })
            }
          />
        )}
      </div>
      {error && (
        <div role="alert" className={fieldStyles.error}>
          {error}
        </div>
      )}
    </div>
  );
}
