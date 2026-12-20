import type { ReactNode } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';

export function Panel({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <section className={`${styles.panel} ${styles.padded}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2>{title}</h2>
          {hint && <span className={styles.muted}>{hint}</span>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
