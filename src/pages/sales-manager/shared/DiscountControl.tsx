import { Input, Select } from 'antd';
import { useFieldStyles } from '@/components/Field/index.style';
import { useI18n } from '@/hooks/useI18n';
import quotationZh from '@/locales/zh-CN/quotation';
import type { DiscountInput } from './model';
import { useStyles } from './style';
import { currencySymbol } from './ui';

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
  const t = useI18n();
  return (
    <Input
      id={id}
      aria-label={label}
      inputMode="decimal"
      maxLength={8}
      status={error ? 'error' : undefined}
      value={value}
      suffix={t('quotation.foldUnit', '折')}
      placeholder={t('quotation.foldExample', '如 9.5')}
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
  const t = useI18n();
  const label = line
    ? t('quotation.lineDiscountValue', '第 {line} 行优惠值', { line })
    : t('quotation.orderDiscount', '整单优惠');
  return (
    <div>
      <div className={styles.discount}>
        <Select
          aria-label={
            line
              ? t('quotation.lineDiscountMode', '第 {line} 行优惠方式', {
                  line,
                })
              : t('quotation.orderDiscountMode', '整单优惠方式')
          }
          value={value.mode}
          options={(['none', 'fold', 'fixed'] as const).map((mode) => ({
            value: mode,
            label: t(
              `quotation.${mode}`,
              (quotationZh as Record<string, string>)[mode],
            ),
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
