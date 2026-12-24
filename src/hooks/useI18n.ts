import { useIntl } from '@umijs/max';
import { useCallback } from 'react';

export type TranslateValues = Parameters<
  ReturnType<typeof useIntl>['formatMessage']
>[1];

export type TranslateFn = (
  id: string,
  defaultMessage?: string,
  values?: TranslateValues,
) => string;

export function useI18n(): TranslateFn {
  const intl = useIntl();
  return useCallback<TranslateFn>(
    (id, defaultMessage, values) =>
      intl.formatMessage({ id, defaultMessage }, values),
    [intl],
  );
}
