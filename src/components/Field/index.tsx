import { type ReactNode, useId } from 'react';
import { useFieldStyles } from './index.style';

export function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  const { styles } = useFieldStyles();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children(id)}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
